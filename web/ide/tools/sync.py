"""Sync the page's embedded documentation data with a checkout of the ordotools repo.

usage: sync.py REPO_DIR PAGE.html [--report report.json]

Rewrites the page's files-data (PAGE = web/ide/index.html; the data lives in web/ide/data/files-data.json):
  * code, line counts, imports, symbols and call edges of changed files
  * notes re-anchored by diff; a note whose lines changed gets "ch":1 (needs a human/Claude re-read)
  * new tracked text files appear as stubs flagged "new":1; deleted files are dropped with their symbols and edges
  * every commit since the last sync is recorded in meta.commits, for the page's history
  * meta (commit, version, date), DB row counts and YAML statistics are refreshed
Idempotent: running it twice on the same commit changes nothing.
"""
import sys, json, os, re, sqlite3, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sync_lib import *
import yaml_stats
import pagefiles   # the split page (index.html + data/*.json) as one text
repo, page = sys.argv[1], sys.argv[2]
report_path = sys.argv[sys.argv.index('--report') + 1] if '--report' in sys.argv else None
page = os.path.abspath(page)
html_text = pagefiles.read(page)
_m = re.search(r'(<script id="files-data" type="application/json">)(.*?)(</script>)', html_text, re.S)
d = json.loads(_m.group(2))
os.chdir(repo)
files = d['files']
idx = {x['p']: i for i, x in enumerate(files)}
tracked = [t for t in subprocess.check_output(['git', 'ls-files']).decode().split('\n') if t]
tracked = [t for t in tracked if not t.startswith(EXCLUDE_PREFIX) and t not in EXCLUDE_EXACT]
report = {'changed': [], 'added': [], 'removed': [], 'note_review': []}
LANG = {'.py': 'python', '.yaml': 'yaml', '.yml': 'yaml', '.json': 'json', '.sh': 'bash'}
TEXT = ('.py', '.yaml', '.yml', '.json', '.sh', '.html', '.md', '.txt', '.ini', '.cfg', '.toml', '.xml', '.rst')
def read(p):
    try: return open(p, encoding='utf8').read()
    except Exception: return None
old_syms = {}
for s in d['syms']: old_syms.setdefault(s['p'], []).append(s)
newfiles = []
for p in tracked:
    if p in idx: continue
    if not p.endswith(TEXT): continue
    src = read(p)
    if src is None: continue
    ext = os.path.splitext(p)[1]
    st = 'run' if p.startswith('data/') else 'unused'
    newfiles.append({'p': p, 'lang': LANG.get(ext, 'plaintext'), 'st': st,
        'role': 'New file since the last review - not yet analysed.', 'sum': 'New since last review; notes pending.',
        'n': [], 'imp': [], 'miss': [], 'by': [], 'code': src.rstrip('\n'), 'lines': len(src.splitlines()), 'new': 1})
    report['added'].append(p)
for x in newfiles: files.append(x); idx[x['p']] = len(files) - 1
# removed
for x in list(files):
    if x['p'] not in tracked and x['p'] not in [n['p'] for n in newfiles]:
        report['removed'].append(x['p'])
# files deleted from the repository leave the page: their symbols, call edges and import links go with them
if report['removed']:
    gone = set(report['removed'])
    for x in files:
        if x['p'] in gone: continue
        x['imp'] = [t for t in x.get('imp', []) if t not in gone]
        x['by'] = [t for t in x.get('by', []) if t not in gone]
    keep_idx = [i for i, s in enumerate(d['syms']) if s['p'] not in gone]
    remap = {o: n for n, o in enumerate(keep_idx)}
    d['edges'] = [[remap[a], remap[b]] + list(rest) for a, b, *rest in d['edges'] if a in remap and b in remap]
    d['syms'] = [d['syms'][i] for i in keep_idx]
    files[:] = [x for x in files if x['p'] not in gone]
    idx = {x['p']: i for i, x in enumerate(files)}
old_imp_targets = {}
changed_py = []
OLDS = list(d['syms'])
keyed = [((OLDS[a]['p'], OLDS[a]['q']), (OLDS[b]['p'], OLDS[b]['q']), ln) for a, b, ln, _ in d['edges']]
chg_lines = {}   # path -> (linefn, changed-new-lines set)
upd_lines = {}   # path -> (lines to mark as changed by this sync, lines added, lines removed)

for x in files:
    if x['p'] in [n['p'] for n in newfiles]: continue
    src = read(x['p'])
    if src is None or x['lang'] == 'binary': continue
    new = src.rstrip('\n')
    if new == x['code']: continue
    oldl, newl = x['code'].splitlines(), new.splitlines()
    m, chg = linemap(oldl, newl)
    import difflib as _dl
    cl = set(); ul = set(); n_add = n_del = 0
    for tag, i1, i2, j1, j2 in _dl.SequenceMatcher(None, oldl, newl, autojunk=False).get_opcodes():
        if tag != 'equal': cl.update(range(j1 + 1, j2 + 1)); n_add += j2 - j1; n_del += i2 - i1
        if tag == 'delete': ul.add(max(1, min(j1, len(newl))))   # where removed lines used to be
    upd_lines[x['p']] = (ul | cl, n_add, n_del)
    chg_lines[x['p']] = (m, chg, cl)
    for n in x['n']:
        flag = chg(n['s'], n['e'])
        n['s'], n['e'] = m(n['s']), max(m(n['s']), m(n['e'], True))
        if flag: n['ch'] = 1; report['note_review'].append((x['p'], n['s'], n['e'], n['t']))
    if x['lang'] == 'python':
        known = set(idx)
        o = {t for t, _ in import_targets(x['p'], x['code'] + '\n', known) if t != x['p']}
        nw = {t for t, _ in import_targets(x['p'], new + '\n', known) if t != x['p']}
        old_imp_targets[x['p']] = (o, nw)
        changed_py.append(x['p'])
    x['code'] = new; x['lines'] = len(newl)
    report['changed'].append(x['p'])
# imports delta
for p, (o, nw) in old_imp_targets.items():
    x = files[idx[p]]
    imp = set(x['imp']) - (o - nw) | (nw - o)
    x['imp'] = sorted(imp)
# symbols
for p in changed_py:
    x = files[idx[p]]
    olds = old_syms.get(p, [])
    keep = [s for s in olds if s['k'] in ('var', 'page')]
    has_mod = any(s['k'] == 'module' for s in olds)
    d['syms'] = [s for s in d['syms'] if s['p'] != p]
    ns = syms_of(p, x['code'] + '\n') or []
    if has_mod: d['syms'].append({'p': p, 'q': '<module>', 'k': 'module', 's': 1, 'e': x['lines'] + 1})
    for q, k, s, e in ns: d['syms'].append({'p': p, 'q': q, 'k': k, 's': s, 'e': e})
    # carry vars forward if still present
    import ast
    names = {t.id: (n.lineno, n.end_lineno) for n in ast.parse(x['code']).body if isinstance(n, ast.Assign) for t in n.targets if isinstance(t, ast.Name)}
    for v in keep:
        if v['q'] in names: d['syms'].append({'p': p, 'q': v['q'], 'k': v['k'], 's': names[v['q']][0], 'e': names[v['q']][1]})
# ---- call edges (keyed by (path, qualname)) ----
import ast as _ast
symkey = {(s['p'], s['q']): s for s in d['syms']}
# order syms by file index (stable)
order = {x['p']: i for i, x in enumerate(files)}
d['syms'].sort(key=lambda s: order[s['p']])
kept = []
for fk, tk, ln in keyed:
    fp = fk[0]
    if fp in chg_lines:
        m, chg, cl = chg_lines[fp]
        if chg(ln, ln): continue
        ln = m(ln)
    if fk in symkey and tk in symkey: kept.append((fk, tk, ln))
def sym_at(p, line):
    best = None
    for s in d['syms']:
        if s['p'] == p and s['k'] not in ('module', 'page') and s['s'] <= line <= s['e']:
            if best is None or (s['e'] - s['s']) < (best['e'] - best['s']): best = s
    if best is None:
        for s in d['syms']:
            if s['p'] == p and s['k'] == 'module': return s
    return best
def resolve_calls(p):
    src = files[idx[p]]['code'] + '\n'
    tree = _ast.parse(src)
    cl = chg_lines[p][2]
    local = {s['q']: s for s in d['syms'] if s['p'] == p}
    imported = {}
    pkgdir = os.path.dirname(p)
    for n in _ast.walk(tree):
        if isinstance(n, _ast.ImportFrom):
            if n.level:
                base = pkgdir.split('/') if pkgdir else []
                base = base[:len(base) - (n.level - 1)] if n.level > 1 else base
                parts = base + (n.module.split('.') if n.module else [])
            else: parts = n.module.split('.') if n.module else []
            for c in ('/'.join(parts) + '.py', '/'.join(parts) + '/__init__.py'):
                if c in idx:
                    for a in n.names: imported[a.asname or a.name] = (c, a.name)
    out = []
    for n in _ast.walk(tree):
        if not isinstance(n, _ast.Call) or n.lineno not in cl: continue
        f = n.func; caller = sym_at(p, n.lineno)
        if caller is None: continue
        tgt = None
        if isinstance(f, _ast.Name):
            if f.id in local: tgt = local[f.id]
            elif f.id in imported:
                tp, nm = imported[f.id]; tgt = symkey.get((tp, nm)) or symkey.get((tp, nm + '.__init__'))
        elif isinstance(f, _ast.Attribute):
            if isinstance(f.value, _ast.Name) and f.value.id in ('self', 'cls') and '.' in caller['q']:
                tgt = local.get(caller['q'].split('.')[0] + '.' + f.attr)
            elif isinstance(f.value, _ast.Name) and f.value.id in imported:
                tp, nm = imported[f.value.id]; tgt = symkey.get((tp, nm + '.' + f.attr))
        if tgt is not None and tgt is not caller:
            out.append(((p, caller['q']), (tgt['p'], tgt['q']), n.lineno))
    return out
added = []
for p in changed_py: added += resolve_calls(p)
allk = []
seen = set()
for e in kept + added:
    if e in seen: continue
    seen.add(e); allk.append(e)
pos = {(s['p'], s['q']): i for i, s in enumerate(d['syms'])}
d['edges'] = [[pos[a], pos[b], ln, 0] for a, b, ln in allk]
report['edges'] = {'kept': len(kept), 'added': len(added), 'dropped': len(keyed) - len(kept)}
# by (reverse of imp) for python files
by = {x['p']: set() for x in files}
for x in files:
    for t in x['imp']:
        if t in by: by[t].add(x['p'])
for x in files:
    if x['p'] in changed_py or any(x['p'] in (o | nw) for o, nw in old_imp_targets.values()):
        x['by'] = sorted(set(x['by']) | by[x['p']])
# meta
# the commit the code comes from: ORDO_SOURCE_REF (update_from_master.sh sets it to origin/master
# when this branch's code is master's), else the checkout
REF = os.environ.get('ORDO_SOURCE_REF') or 'HEAD'
head = subprocess.check_output(['git', 'rev-parse', REF]).decode().strip()
when = subprocess.check_output(['git', 'log', '-1', '--format=%cI', head]).decode().strip()
subj = subprocess.check_output(['git', 'log', '-1', '--format=%s', head]).decode().strip()
ver = ''
for cfg in ('setup.cfg', 'pyproject.toml'):
    if os.path.exists(cfg):
        mm = re.search(r'^version\s*=\s*["\']?([\w.\-+]+)', open(cfg).read(), re.M)
        if mm: ver = mm.group(1); break
prev = d.get('meta', {})
db = {}
dbp = 'ordotools/ordotools.sqlite3'
if os.path.exists(dbp):
    c = sqlite3.connect(dbp)
    q = lambda sql: c.execute(sql).fetchone()[0]
    db = {t: q('select count(*) from %s' % t) for t in ('feasts', 'translations', 'feast_date_assignments', 'dioceses', 'countries')}
    db['oration'] = q("select count(*) from feasts where id glob '999[0-9][0-9]'")
    db['sanctoral'] = q('select count(distinct feast_id) from feast_date_assignments')
    db['temporal'] = db['feasts'] - db['oration'] - db['sanctoral']
    db['by_diocese'] = dict(c.execute('select d.name_english, count(*) from feast_date_assignments a join dioceses d on d.id = a.diocese_id group by 1 order by 2 desc').fetchall())
# every commit since the last sync, with the files it touched, so the page can record each version in its history
def commits_since(old_sha):
    rng = (old_sha + '..' + head) if old_sha and old_sha != head else None
    if not rng: return []
    try:
        log = subprocess.check_output(['git', 'log', '--reverse', '--format=%x1e%H%x1f%cI%x1f%an%x1f%s', '--numstat', rng]).decode('utf8', 'replace')
    except subprocess.CalledProcessError:
        return []
    out = []
    for rec in log.split('\x1e')[1:]:
        lines = rec.strip('\n').split('\n')
        sha, at, who, sub = lines[0].split('\x1f')
        fl = []
        for l in lines[1:]:
            parts = l.split('\t')
            if len(parts) == 3:
                a, r, f = parts
                fl.append({'p': f, 'add': int(a) if a.isdigit() else 0, 'del': int(r) if r.isdigit() else 0})
        out.append({'sha': sha, 'short': sha[:7], 'at': at, 'author': who, 'subject': sub, 'files': fl[:60], 'nfiles': len(fl)})
    return out
new_commits = commits_since(prev.get('commit'))
# what this sync changed, so the page can mark it: files[].upd = [[first, last], ...] new-line ranges,
# meta.last_sync = the list. Kept until the next sync that changes something.
def _ranges(ls):
    out = []
    for n in sorted(ls):
        if out and n == out[-1][1] + 1: out[-1][1] = n
        else: out.append([n, n])
    return out
last_sync = prev.get('last_sync')
if report['changed'] or report['added'] or report['removed']:
    for x in files: x.pop('upd', None)
    lf = []
    for pth, (ul, a, r) in upd_lines.items():
        if pth in idx and ul: files[idx[pth]]['upd'] = _ranges(ul); lf.append({'p': pth, 'add': a, 'del': r})
    for pth in report['added']:
        if pth in idx:
            x = files[idx[pth]]; x['upd'] = [[1, max(1, x['lines'])]]; lf.append({'p': pth, 'add': x['lines'], 'del': 0, 'new': 1})
    last_sync = {'from': (prev.get('short') or '')[:7], 'to': head[:7], 'at': __import__('datetime').datetime.now(__import__('datetime').timezone.utc).isoformat(timespec='seconds'),
                 'files': sorted(lf, key=lambda f: f['p']), 'removed': sorted(report['removed'])}
hist = list(prev.get('commits', []))
seen_sha = {c['sha'] for c in hist}
hist += [c for c in new_commits if c['sha'] not in seen_sha]
d['meta'] = {'repo': 'github.com/ordotools/ordotools', 'commit': head, 'short': head[:7], 'committed': when, 'subject': subj,
             'version': ver, 'db': db, 'synced': prev.get('synced', '') if not new_commits else __import__('datetime').datetime.now(__import__('datetime').timezone.utc).isoformat(timespec='seconds'),
             'previous': prev.get('commit') if new_commits else prev.get('previous'), 'commits': hist[-40:], 'last_sync': last_sync}
report['commits'] = [c['short'] + ' ' + c['subject'] for c in new_commits]
d['yaml'] = yaml_stats.compute('.')
def fill_static(h):
    """Refresh the hand-placed counts in the page markup from the synced data."""
    fmt = lambda v: format(v, ',')
    nfiles = len(d['files'])
    vals = {'files': fmt(nfiles), 'feasts': fmt(db.get('feasts', 0)), 'translations': fmt(db.get('translations', 0)),
            'feast_date_assignments': fmt(db.get('feast_date_assignments', 0)), 'dioceses': str(db.get('dioceses', 0)), 'countries': str(db.get('countries', 0)),
            'feastsplit': '%s temporal · %s oration rows · %s sanctoral' % (fmt(db.get('temporal', 0)), fmt(db.get('oration', 0)), fmt(db.get('sanctoral', 0))),
            'svgdb': 'feasts %d · translations %d · feast_date_assignments %d · dioceses %d · countries %d' % tuple(db.get(k, 0) for k in ('feasts', 'translations', 'feast_date_assignments', 'dioceses', 'countries'))}
    yf = d['yaml']['files']
    vals['svgyaml'] = 'temporal cycle · %d dioceses · %d countries' % (sum('/dioceses/' in x['p'] for x in yf), sum('/countries/' in x['p'] for x in yf))
    if db:
        byd = ', '.join('%s %d' % (k, v) for k, v in db['by_diocese'].items())
        vals['dbfoot'] = ('Row counts are from the tracked <code>ordotools.sqlite3</code> at commit <code>%s</code>. Date assignments per calendar: %s. '
                          'The feasts table also holds %d oration rows (<code>999xx</code>) with every field but the name blank.' % (head[:7], byd, db['oration']))
    for k, v in vals.items():
        h = re.sub(r'(data-stat="%s">)(.*?)(</(?:b|span|td|text|p)>)' % k, lambda m: m.group(1) + v.replace('\\', '\\\\') + m.group(3), h, count=1, flags=re.S)
    return h
html_text = fill_static(html_text)
_m = re.search(r'(<script id="files-data" type="application/json">)(.*?)(</script>)', html_text, re.S)
out = json.dumps(d, separators=(',', ':'), ensure_ascii=False).replace('<', '\\u003c')
html_text = html_text[:_m.start(2)] + out + html_text[_m.end(2):]
pagefiles.write(page, html_text)
if report_path:
    json.dump(report, open(report_path, 'w'), indent=1, ensure_ascii=False)
print(json.dumps({k: (v if k != 'note_review' else len(v)) for k, v in report.items()}, indent=1))
