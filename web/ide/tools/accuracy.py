"""Measure how accurate the Ordo generator is, using the repository's own checker.

usage: python3 -I accuracy.py REPO_DIR [--json out.json] [--dashboard DASHBOARD.html] [--from 1900 --to 3500]

The reference is tests/test_sample_years.py in the ordotools repository: it compares the
feast of each day that LiturgicalCalendar(year, "roman", "la").build() gives with the
reference calendars in tests/sample_years/*.txt, one file per "unique" year: each sample
year stands for one combination of Easter date and leap year, the two things that decide
how a year's calendar falls.

Reports:
  * sample years: days that agree / days checked, over every sample year (a year that
    crashes or hangs counts all its days as wrong); per-year counts and each mismatch
  * other years: every year in the range is built once (a failure counts as 0%), and is
    credited with the accuracy of the sample year that shares its Easter date and leap
    year; years whose combination has no sample are listed separately
With --dashboard, the result is written into the Ordotools Project Dashboard's state
(state.accuracy) and a point is added to its history, one per commit.
"""
import sys, os, json, re, signal, subprocess, calendar, time, datetime, io, contextlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import pagefiles   # the split page as one text

args = sys.argv[1:]
repo = os.path.abspath(args[0])
opt = lambda k, d=None: args[args.index(k) + 1] if k in args else d
OUT_JSON, DASH = [os.path.abspath(opt(k)) if opt(k) else None for k in ('--json', '--dashboard')]   # before chdir
Y0, Y1 = int(opt('--from', 1900)), int(opt('--to', 3500))
os.chdir(repo); sys.path.insert(0, repo)

with contextlib.redirect_stdout(io.StringIO()):
    import build_database
    build_database.build_from_yaml(os.path.join(repo, 'data'))   # the database the code reads, from the YAML at this commit
    from tests.test_sample_years import compare_year, load_sample, SAMPLE_DIR, YEAR_TIMEOUT
    from ordotools import LiturgicalCalendar
    from ordotools.tools.rank import transferred_feasts
from dateutil.easter import easter

def alarm(*_): raise TimeoutError('no result after %ds (probably an infinite loop)' % YEAR_TIMEOUT)
signal.signal(signal.SIGALRM, alarm)
def guarded(fn, *a):
    transferred_feasts.clear(); signal.alarm(YEAR_TIMEOUT)
    try:
        with contextlib.redirect_stdout(io.StringIO()): return fn(*a), None
    except Exception as e:
        transferred_feasts.clear(); return None, '%s: %s' % (type(e).__name__, str(e)[:200])
    finally: signal.alarm(0)
perm = lambda y: (easter(y).strftime('%m-%d'), calendar.isleap(y))
clip = lambda s: None if s is None else (s if len(s) <= 90 else s[:89] + '…')

git = lambda *a: subprocess.check_output(['git'] + list(a), cwd=repo).decode().strip()
t0 = time.time()
years = []
for p in sorted(SAMPLE_DIR.glob('*.txt')):
    y = int(p.stem); n = len(load_sample(p))
    rows, err = guarded(compare_year, p)
    e, leap = perm(y)
    rec = {'y': y, 'easter': e, 'leap': leap, 'days': n}
    if err: rec.update(bad=n, crash=err, rows=[])
    else: rec.update(bad=min(len(rows), n), rows=[[d, clip(o), clip(x)] for d, o, x in rows])
    years.append(rec)
days = sum(r['days'] for r in years); bad = sum(r['bad'] for r in years)
acc = {(r['easter'], r['leap']): (r['days'] - r['bad']) / r['days'] for r in years}

built, fails, credited, uncovered = 0, [], [], []
for y in range(Y0, Y1 + 1):
    _, err = guarded(lambda yy: LiturgicalCalendar(yy, 'roman', 'la').build(), y)
    if err: fails.append([y, err]); credited.append(0.0); continue
    built += 1
    k = perm(y)
    if k in acc: credited.append(acc[k])
    else: uncovered.append(y)
allp = {perm(y) for y in range(1583, 5000)}
SRC = os.environ.get('ORDO_SOURCE_REF') or 'HEAD'   # see sync.py
out = {
    'test': 'tests/test_sample_years.py', 'diocese': 'roman', 'lang': 'la',
    'commit': git('rev-parse', '--short=7', SRC), 'subject': git('log', '-1', '--format=%s', SRC),
    'committed': git('log', '-1', '--format=%cs', SRC),
    'measured': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'),
    'sample': {'years': len(years), 'clean': sum(1 for r in years if r['bad'] == 0), 'crashed': sum(1 for r in years if 'crash' in r),
               'days': days, 'matched': days - bad, 'pct': round(100 * (days - bad) / days, 2) if days else 0},
    'perms': {'covered': len(acc), 'total': len(allp), 'missing': sorted('%s%s' % (e, ' leap' if l else '') for e, l in allp - set(acc))},
    'other': {'from': Y0, 'to': Y1, 'total': Y1 - Y0 + 1, 'built': built, 'fails': fails[:50], 'credited': len(credited),
              'uncovered': len(uncovered), 'uncovered_years': uncovered[:60],
              'pct': round(100 * sum(credited) / len(credited), 2) if credited else 0},
    'years': years, 'secs': round(time.time() - t0),
}
summary = {k: out[k] for k in ('commit', 'sample', 'perms', 'secs')}; summary['other'] = {k: v for k, v in out['other'].items() if k not in ('fails', 'uncovered_years')}
print(json.dumps(summary))
if OUT_JSON: json.dump(out, open(OUT_JSON, 'w'), ensure_ascii=False)
dash = DASH
if dash:
    h = pagefiles.read(dash)
    m = re.search(r'(<script type="application/json" id="state">)(.*?)(</script>)', h, re.S)
    S = json.loads(m.group(2))
    prev = S.get('accuracy') or {}
    hist = [x for x in prev.get('history', []) if x.get('commit') != out['commit']]
    hist.append({'commit': out['commit'], 'at': out['committed'], 'measured': out['measured'][:10], 'sample': out['sample']['pct'], 'other': out['other']['pct']})
    out['history'] = hist[-60:]
    S['accuracy'] = out
    js = json.dumps(S, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')
    h = h[:m.start(2)] + js + h[m.end(2):]
    pagefiles.write(dash, h)
