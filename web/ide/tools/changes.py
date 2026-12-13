"""Record what changed between two versions of the page, inside the new one.

usage: changes.py OLD.html NEW.html --title "Synced to abc1234" [--by "Ordotools GitHub sync"]
                  [--kind sync|edit] [--at EPOCH_MS] [--item "one line a person wrote"] ...

Compares the previous published page with the new one and appends a record to
<script id="page-changes" type="application/json"> in NEW.html (created if
missing). The page lists every record in its History tab and Appendix B the
first time someone opens it. A record holds:
  * the commit before and after, and the new commits in between
  * code files added, removed and changed (lines added / removed)
  * file descriptions (role, summary, status) and code notes that changed, with old and new text
  * visible page text (overview, findings, glossary...) that changed, as before/after lines
  * how much of the page's own styles and scripts changed
  * any --item lines given on the command line
Run it once per publish, after all edits, on the file you are about to publish.
"""
import sys, re, json, html as H, difflib, time, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import pagefiles   # the split page as one text

args = sys.argv[1:]
def opt(name, many=False, default=None):
    vals = [args[i + 1] for i, a in enumerate(args) if a == name and i + 1 < len(args)]
    return vals if many else (vals[-1] if vals else default)
old_p, new_p = args[0], args[1]
title = opt('--title', default='Page updated')
by = opt('--by', default='Claude')
kind = opt('--kind', default='sync' if title.lower().startswith('synced') else 'edit')
items = opt('--item', many=True)

old, new = pagefiles.read(old_p), pagefiles.read(new_p)
DATA_RE = re.compile(r'(<script id="files-data" type="application/json">)(.*?)(</script>)', re.S)
CH_RE = re.compile(r'\n?<script id="page-changes" type="application/json">(.*?)</script>', re.S)
def data(h):
    m = DATA_RE.search(h); return json.loads(m.group(2)) if m else {'files': [], 'meta': {}}
D0, D1 = data(old), data(new)
clip = lambda s, n=320: (s if len(s) <= n else s[:n - 1] + '…')
def plain(x): return re.sub(r'\s+', ' ', H.unescape(re.sub(r'<[^>]+>', '', x or ''))).strip()

AT = int(opt('--at', default=str(int(time.time() * 1000))))
rec = {'id': 'c%x' % AT, 'at': AT, 'by': by, 'kind': kind, 'title': title, 'items': items}
m0, m1 = D0.get('meta', {}), D1.get('meta', {})
rec['from'], rec['to'] = m0.get('short', ''), m1.get('short', '')
if m0.get('commit') != m1.get('commit'):
    seen = {c['sha'] for c in m0.get('commits', [])}
    rec['commits'] = [c['short'] + ' ' + c['subject'] for c in m1.get('commits', []) if c['sha'] not in seen][:40]

F0, F1 = {f['p']: f for f in D0['files']}, {f['p']: f for f in D1['files']}
rec['added'] = sorted(set(F1) - set(F0))
rec['removed'] = sorted(set(F0) - set(F1))
changed, notes, desc = [], [], []
for p in sorted(set(F0) & set(F1)):
    a, b = F0[p], F1[p]
    if a.get('code') != b.get('code'):
        ad = de = 0
        for l in difflib.unified_diff((a.get('code') or '').split('\n'), (b.get('code') or '').split('\n'), n=0, lineterm=''):
            if l.startswith('+') and not l.startswith('+++'): ad += 1
            elif l.startswith('-') and not l.startswith('---'): de += 1
        changed.append({'p': p, 'add': ad, 'del': de})
    for k, lbl in (('role', 'role'), ('sum', 'summary'), ('st', 'status')):
        if a.get(k) != b.get(k):
            desc.append({'p': p, 'what': lbl, 'before': clip(plain(str(a.get(k) or ''))), 'after': clip(plain(str(b.get(k) or '')))})
    na = {(n.get('t'), plain(n.get('x'))): n for n in a.get('n', [])}
    nb = {(n.get('t'), plain(n.get('x'))): n for n in b.get('n', [])}
    gone, come = [na[k] for k in na if k not in nb], [nb[k] for k in nb if k not in na]
    # pair rewritten notes by position in the file, the rest are added or dropped
    for n in come:
        best = min(gone, key=lambda o: abs(o.get('s', 0) - n.get('s', 0)), default=None)
        if best is not None and abs(best.get('s', 0) - n.get('s', 0)) <= 15:
            gone.remove(best); notes.append({'p': p, 'line': n.get('s'), 'act': 'rewritten', 'before': clip(best.get('t', '') + ': ' + plain(best.get('x'))), 'after': clip(n.get('t', '') + ': ' + plain(n.get('x')))})
        else:
            notes.append({'p': p, 'line': n.get('s'), 'act': 'added', 'before': '', 'after': clip(n.get('t', '') + ': ' + plain(n.get('x')))})
    for o in gone:
        notes.append({'p': p, 'line': o.get('s'), 'act': 'dropped', 'before': clip(o.get('t', '') + ': ' + plain(o.get('x'))), 'after': ''})
rec['changed'], rec['notes'], rec['desc'] = changed, notes[:80], desc[:40]

# the page outside its data: visible text, and its own styles and scripts
def strip_data(h): return CH_RE.sub('', DATA_RE.sub('', h))
def visible(h):
    h = re.sub(r'<(script|style)\b.*?</\1>', '', strip_data(h), flags=re.S)
    h = re.sub(r'<(br|/p|/li|/h\d|/div|/td|/tr|/text|/dt|/dd|/section|/header)\b[^>]*>', '\n', h)
    return [l for l in (re.sub(r'\s+', ' ', H.unescape(re.sub(r'<[^>]+>', ' ', x))).strip() for x in h.split('\n')) if l]
def code(h): return '\n'.join(re.findall(r'<(?:script|style)\b[^>]*>(.*?)</(?:script|style)>', strip_data(h), re.S)).split('\n')
text = []
for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, visible(old), visible(new), autojunk=False).get_opcodes():
    if tag != 'equal':
        text.append({'before': clip(' / '.join(visible(old)[i1:i2])), 'after': clip(' / '.join(visible(new)[j1:j2]))})
rec['text'] = text[:40]
from collections import Counter   # count lines, not their order, so a moved block is not counted as changed
c0, c1 = Counter(l.strip() for l in code(old) if l.strip()), Counter(l.strip() for l in code(new) if l.strip())
rec['page_code'] = {'add': sum((c1 - c0).values()), 'del': sum((c0 - c1).values())}

# append to the record list kept in the new page (newest last, 60 kept)
m = CH_RE.search(new)
recs = json.loads(m.group(1)) if m else []
recs = (recs + [rec])[-60:]
blob = '\n<script id="page-changes" type="application/json">' + json.dumps(recs, separators=(',', ':'), ensure_ascii=False).replace('<', '\\u003c') + '</script>'
if m: new = new[:m.start()] + blob + new[m.end():]
else:
    i = new.index('<script id="files-data"'); new = new[:i] + blob.lstrip('\n') + '\n' + new[i:]
pagefiles.write(new_p, new)
print(json.dumps({'id': rec['id'], 'added': len(rec['added']), 'removed': len(rec['removed']), 'changed': len(changed), 'notes': len(rec['notes']),
                  'desc': len(desc), 'text': len(text), 'page_code': rec['page_code'], 'records': len(recs)}))
