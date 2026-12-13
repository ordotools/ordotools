"""Measure one checkout of ordotools, for the push tool's before/after comparison.

usage: python3 -I ordo_check.py ROOT [--from 1900 --to 2100] [--files a.py,b.py]

Run once per checkout, in its own process, so each checkout's modules are imported fresh.
The database is rebuilt from ROOT/data/**/*.yaml into a temporary file (ROOT is not written to).
Prints one line of JSON:
  compile: Python files from --files that fail to compile, with the error
  years:   every year in the range built once: how many built in full, and each year
           that crashed, hung (YEAR_TIMEOUT seconds) or came out with the wrong number of days
  sample:  tests/test_sample_years.py over every reference year: days checked and matched
"""
import sys, os, json, signal, calendar, io, contextlib, tempfile, py_compile

args = sys.argv[1:]
root = os.path.abspath(args[0])
opt = lambda k, d=None: args[args.index(k) + 1] if k in args else d
Y0, Y1 = int(opt('--from', 1900)), int(opt('--to', 2100))
files = [f for f in (opt('--files', '') or '').split(',') if f]

out = {'compile': [], 'years': {'from': Y0, 'to': Y1, 'full': 0, 'problems': []}, 'sample': None, 'error': None}
for f in files:
    if f.endswith('.py') and os.path.exists(os.path.join(root, f)):
        try: py_compile.compile(os.path.join(root, f), doraise=True)
        except py_compile.PyCompileError as e: out['compile'].append([f, str(e.msg)[:300]])

tmp = tempfile.mkdtemp(prefix='ordocheck-')
os.environ['ORDOTOOLS_DB_PATH'] = os.path.join(tmp, 'ordotools.sqlite3')
os.chdir(root); sys.path.insert(0, root)
LIMIT = 10
def alarm(*_): raise TimeoutError('no result after %ds (probably an infinite loop)' % LIMIT)
signal.signal(signal.SIGALRM, alarm)
try:
    with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
        import build_database
        build_database.build_from_yaml(os.path.join(root, 'data'))
        from ordotools import LiturgicalCalendar
        try: from ordotools.tools.rank import transferred_feasts
        except Exception: transferred_feasts = []
        try:
            from tests.test_sample_years import compare_year, load_sample, SAMPLE_DIR, YEAR_TIMEOUT
            LIMIT = YEAR_TIMEOUT
        except Exception: compare_year = None
except Exception as e:
    out['error'] = 'the engine could not be loaded: %s: %s' % (type(e).__name__, str(e)[:300])
    print(json.dumps(out)); sys.exit(0)

def guarded(fn, *a):
    try: transferred_feasts.clear()
    except Exception: pass
    signal.alarm(LIMIT)
    try:
        with contextlib.redirect_stdout(io.StringIO()): return fn(*a), None
    except TimeoutError as e: return None, 'hang'
    except Exception as e: return None, '%s: %s' % (type(e).__name__, str(e)[:160])
    finally: signal.alarm(0)

for y in range(Y0, Y1 + 1):
    r, err = guarded(lambda yy: list(LiturgicalCalendar(yy, 'Roman', 'la').build()), y)
    if err: out['years']['problems'].append([y, 'hang' if err == 'hang' else 'crash', err]); continue
    n = 366 if calendar.isleap(y) else 365
    days = len({str(f.date)[:10] for f in r})
    if days != n: out['years']['problems'].append([y, 'days', '%d days, expected %d' % (days, n)])
    else: out['years']['full'] += 1

if compare_year:
    tot = bad = 0; per = {}
    for p in sorted(SAMPLE_DIR.glob('*.txt')):
        n = len(load_sample(p)); rows, err = guarded(compare_year, p)
        b = n if err else min(len(rows), n)
        tot += n; bad += b; per[p.stem] = b
    out['sample'] = {'years': len(per), 'days': tot, 'matched': tot - bad, 'pct': round(100 * (tot - bad) / tot, 2) if tot else 0, 'bad_by_year': per}
print(json.dumps(out))
