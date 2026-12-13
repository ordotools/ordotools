"""Write the engine's calendar for each year as JSON, for the seminary calendar builder.

usage: python3 web/builder/build_years.py [--from 2021] [--to 2032] [--calendar roman] [--lang la]

Run from the repository root. For each civil year it calls
LiturgicalCalendar(year, calendar, lang).build() and writes web/builder/years/<calendar>-<year>.json:

    {"year": 2026, "calendar": "roman", "lang": "la", "commit": "ea118c2",
     "days": {"2026-12-08": {"name": ..., "rank": "d I cl cum Oct communi", "rank_num": 2,
                              "color": "white", "office": "festiva" | null, "octave_day": 0,
                              "comms": ["De ea"], "mass": {"gloria": true, "credo": true,
                              "preface": "de B Maria Virg", "introit": "Gaudens gaudebo"},
                              "fast": false, "abstinence": false}, ...}}

The builder draws these days and keeps every edit in its own layer on top, so a new
build from master never loses an edit. The database is rebuilt from data/*.yaml into a
temporary file first, so the JSON always matches the YAML at the checked-out commit.
"""
import sys, os, json, io, contextlib, tempfile, subprocess

args = sys.argv[1:]
opt = lambda k, d=None: args[args.index(k) + 1] if k in args else d
Y0, Y1 = int(opt('--from', 2021)), int(opt('--to', 2032))
CAL, LANG = opt('--calendar', 'roman'), opt('--lang', 'la')
root = os.path.abspath(os.getcwd())
out_dir = os.path.join(root, 'web', 'builder', 'years')
os.makedirs(out_dir, exist_ok=True)

tmp = tempfile.mkdtemp(prefix='builder-')
os.environ['ORDOTOOLS_DB_PATH'] = os.path.join(tmp, 'ordotools.sqlite3')
sys.path.insert(0, root)
with contextlib.redirect_stdout(io.StringIO()):
    import build_database
    build_database.build_from_yaml(os.path.join(root, 'data'))
    from ordotools import LiturgicalCalendar
# the last commit that touched the engine or its data, so a commit to web/ alone does not rewrite every year
commit = subprocess.check_output(['git', 'log', '-1', '--format=%h', '--abbrev=7', '--', 'ordotools', 'data', 'build_database.py'], cwd=root).decode().strip()


def name_of(c):
    return c.get('name') if isinstance(c, dict) else getattr(c, 'name', str(c))


def mass_of(m):
    keep = ('introit', 'gloria', 'credo', 'preface')
    if not isinstance(m, dict):
        return {}
    if any(k in m for k in keep):
        return {k: m[k] for k in keep if k in m}
    first = next((v for v in m.values() if isinstance(v, dict)), {})   # Christmas: three Masses
    return {k: first[k] for k in keep if k in first}


written = []
for y in range(Y0, Y1 + 1):
    with contextlib.redirect_stdout(io.StringIO()):
        feasts = list(LiturgicalCalendar(y, CAL, LANG).build())
    days = {}
    for f in feasts:
        d = str(f.date)[:10]
        days[d] = {
            'name': f.name, 'rank': f.rank_verbose, 'rank_num': f.rank_numeric, 'color': f.color,
            'office': f.office_type or None, 'octave_day': f.day_in_octave or 0,
            'comms': [name_of(c) for c in (f.commemorations or [])],
            'mass': mass_of(f.mass_properties),
            'fast': bool(f.fasting), 'abstinence': bool(f.abstinence),
        }
    path = os.path.join(out_dir, '%s-%d.json' % (CAL, y))
    new = {'year': y, 'calendar': CAL, 'lang': LANG, 'commit': commit, 'days': dict(sorted(days.items()))}
    text = json.dumps(new, ensure_ascii=False, separators=(',', ':'))
    if not os.path.exists(path) or open(path, encoding='utf8').read() != text:
        open(path, 'w', encoding='utf8').write(text)
    written.append((y, len(days)))
json.dump({'calendar': CAL, 'lang': LANG, 'commit': commit, 'years': [y for y, _ in written]},
          open(os.path.join(out_dir, 'index.json'), 'w'), separators=(',', ':'))
print(json.dumps({'commit': commit, 'years': written}))
