#!/usr/bin/env python3
"""Compile the Ordotools Architecture Map (the published page) into a PDF.

usage: build_pdf.py PAGE.html OUT.pdf [--diagram diagram.png] [--generated ISO8601]

Everything comes from the page itself: the embedded files-data JSON (files, notes, symbols, meta,
YAML statistics) and the overview markup. Nothing is read from the repository, so the PDF always
matches what the page shows.  Version, snapshot date and commit are stamped on the cover, in the
footer of every page, in the PDF title/metadata and (by the caller) in the file name.
"""
import argparse, datetime, html, json, os, re, shutil, subprocess, sys, tempfile
from bs4 import BeautifulSoup
from reportlab.lib.pagesizes import letter
from reportlab.lib.units import inch
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (BaseDocTemplate, PageTemplate, Frame, Paragraph, Spacer, PageBreak,
                                Table, TableStyle, Image, KeepTogether, CondPageBreak, Preformatted)
from reportlab.platypus.tableofcontents import TableOfContents

ap = argparse.ArgumentParser()
ap.add_argument('page'); ap.add_argument('out')
ap.add_argument('--diagram'); ap.add_argument('--generated'); ap.add_argument('--info', help='write pdf-info.json here')
args = ap.parse_args()

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import pagefiles
HTML = pagefiles.read(args.page)   # the split page (index.html, css, js, data) as one text
_m = re.search(r'<script id="files-data" type="application/json">(.*?)</script>', HTML, re.S)
D = json.loads(_m.group(1))
FILES = D['files']
F = {x['p']: x for x in FILES}
META = D.get('meta', {})
YS = D.get('yaml', {})
VERSION = META.get('version', '?')
SNAP = (META.get('committed') or '')[:10] or 'unknown date'
SHORT = META.get('short', '')
GEN = args.generated or datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M UTC')
DOC_TITLE = 'Ordotools Architecture v%s · %s' % (VERSION, SNAP)
STAMP = 'Ordotools Architecture · v%s · %s · %s' % (VERSION, SNAP, SHORT)

# ---------- fonts ----------
fd = next(p for p in ('/usr/share/fonts/truetype/dejavu/', '/usr/share/fonts/dejavu/', '/usr/share/fonts/TTF/') if os.path.exists(p + 'DejaVuSans.ttf'))
for n, f in [('Sans', 'DejaVuSans.ttf'), ('Sans-B', 'DejaVuSans-Bold.ttf'), ('Sans-I', 'DejaVuSans-Oblique.ttf'),
             ('Sans-BI', 'DejaVuSans-BoldOblique.ttf'), ('Mono', 'DejaVuSansMono.ttf'), ('Mono-B', 'DejaVuSansMono-Bold.ttf'),
             ('Mono-I', 'DejaVuSansMono-Oblique.ttf'), ('Mono-BI', 'DejaVuSansMono-BoldOblique.ttf'),
             ('Serif-B', 'DejaVuSerif-Bold.ttf'), ('Serif', 'DejaVuSerif.ttf')]:
    pdfmetrics.registerFont(TTFont(n, fd + f))
pdfmetrics.registerFontFamily('Sans', normal='Sans', bold='Sans-B', italic='Sans-I', boldItalic='Sans-BI')
pdfmetrics.registerFontFamily('Mono', normal='Mono', bold='Mono-B', italic='Mono-I', boldItalic='Mono-BI')

ACC = colors.HexColor('#5b3f8c'); MUT = colors.HexColor('#5d6273'); RULE = colors.HexColor('#d0d3dc')
STAT = {'run': ('Runtime', '#5b3f8c'), 'build': ('Build-time', '#b0507a'), 'legacy': ('Legacy', '#6b7080'),
        'broken': ('Broken', '#b3261e'), 'unused': ('Unused', '#6b7080'), 'tool': ('Tooling', '#2f6b4f')}

S = {}
S['body'] = ParagraphStyle('body', fontName='Sans', fontSize=9, leading=13, spaceAfter=5)
S['small'] = ParagraphStyle('small', parent=S['body'], fontSize=8, leading=11, textColor=MUT)
S['h0'] = ParagraphStyle('h0', fontName='Serif-B', fontSize=22, leading=27, textColor=ACC, spaceAfter=10)
S['h1'] = ParagraphStyle('h1', fontName='Serif-B', fontSize=16, leading=20, spaceBefore=4, spaceAfter=8, textColor=ACC)
S['h2'] = ParagraphStyle('h2', fontName='Serif-B', fontSize=12.5, leading=16, spaceBefore=10, spaceAfter=4, keepWithNext=1)
S['file'] = ParagraphStyle('file', fontName='Mono-B', fontSize=10.5, leading=14, spaceBefore=14, spaceAfter=2, keepWithNext=1)
S['role'] = ParagraphStyle('role', parent=S['body'], fontName='Sans-B', fontSize=9, spaceAfter=3, keepWithNext=1)
S['meta'] = ParagraphStyle('meta', parent=S['small'], spaceAfter=2, keepWithNext=0)
S['note'] = ParagraphStyle('note', fontName='Sans', fontSize=8.3, leading=11.2, leftIndent=52, firstLineIndent=-52, spaceAfter=2.5)
S['cell'] = ParagraphStyle('cell', fontName='Sans', fontSize=8, leading=10.5)
S['toc0'] = ParagraphStyle('toc0', fontName='Sans-B', fontSize=10, leading=15, spaceBefore=6)
S['toc1'] = ParagraphStyle('toc1', fontName='Mono', fontSize=7.6, leading=10.2, leftIndent=14)
S['stepn'] = ParagraphStyle('stepn', parent=S['body'], leftIndent=18, firstLineIndent=-18)


def esc(t):
    return html.escape(t or '', quote=False)


def M(t, size=7.6):
    return '<font name="Mono" size="%s">%s</font>' % (size, esc(t))


# ---------- file ordering ----------
YAMLFILES = [x['p'] for x in FILES if x['p'].startswith('data/') and x['p'].endswith('.yaml')]
RUNTIME = [p for p in ['ordotools/__init__.py', 'ordotools/tools/__init__.py', 'ordotools/tools/main.py',
           'ordotools/tools/repositories/__init__.py', 'ordotools/tools/repositories/feasts_repo.py',
           'ordotools/tools/db.py', 'ordotools/tools/temporal.py', 'ordotools/tools/helpers.py',
           'ordotools/tools/feast.py', 'ordotools/tools/rank.py', 'ordotools/tools/commemorations.py',
           'ordotools/tools/repositories/translations_repo.py'] if p in F]
BUILD = [p for p in ['ordotools/tools/temporal_data.py', 'ordotools/tools/translations.py',
         'ordotools/sanctoral/diocese/roman.py', 'ordotools/sanctoral/country/australiae.py',
         'ordotools/sanctoral/diocese/bathurstensis.py', 'ordotools/sanctoral/diocese/lismorensis.py',
         'ordotools/sanctoral/diocese/maitlandensis.py', 'ordotools/sanctoral/diocese/melbournensis.py',
         'ordotools/sanctoral/diocese/rockhamptonensis.py', 'models.py',
         'export_temporal_to_yaml.py', 'export_to_yaml.py', 'export_tranlsations_to_yaml.py', 'migrate_temporal.py'] if p in F]
BUILD += ['YAMLREF'] + [p for p in ['ordotools/tools/migration_scripts/run_all_migrations.py', 'build_database.py'] if p in F]
ENTRY = [p for p in ['ordotools.sh', 'run.py', 'test.py', 'test_files/1950.txt', 'test_files/current.txt', 'tests/__init__.py',
         'tests/test_.py', 'tests/run.py', 'tests/performance_history.json', 'benchmark.py', 'benchmark_history.json',
         'extendedRun.py', 'liturgical_profile_test.py', 'profiledRun.py', 'profile_wrapper.py', 'pyspy_profiler.py',
         'parse_test.py', 'ordotools/tools/csv_maker.py', 'output.csv', 'transform_yaml_nobility.py'] if p in F]
CONFIG = [p for p in ['setup.cfg', 'pyproject.toml', 'requirements.txt', 'autodoc.config.json', '.gitignore', 'COPYING',
          'README.md', 'README.rst', '.github/workflows/pylint.yml', '.github/workflows/python-publish.yml',
          '.github/workflows/static.yml'] if p in F]
used = set(RUNTIME + BUILD + ENTRY + CONFIG) - {'YAMLREF'}
assert len(used) == len(set(used))
rest = [x for x in FILES if x['p'] not in used and x['p'] not in YAMLFILES]
order_st = {'legacy': 1, 'unused': 2, 'broken': 3, 'run': 0, 'build': 0, 'tool': 0}
rest.sort(key=lambda x: (order_st.get(x['st'], 4), x['p']))
LEGACY = [x['p'] for x in rest]
NYAML = len(YAMLFILES)

PARTS = [
    ('Part II', 'Runtime path, in order of operation', RUNTIME,
     'The files that execute when <b>LiturgicalCalendar(year, diocese, language).build()</b> runs, ordered by '
     'when each is first reached: the package entry and orchestrator, then the repositories and database '
     'connection opened at construction, then the six build steps (temporal cycle, hydration, sanctoral merge, '
     'occurrence ranking, octaves, commemorations) and finally the name lookup.'),
    ('Part III', 'Build-time data pipeline, in order of operation', BUILD,
     'How the SQLite database the runtime reads comes to exist. Order: the original Python data sources, the '
     'schema that validates them, the exporters that write YAML, the YAML files themselves, and '
     'build_database.py, which wipes the tables and reloads them from the YAML. This happens before any '
     'calendar is built. The YAML files are not listed one by one; the section "YAML data files: composition and keys" '
     'explains how they are composed and why every key exists.'),
    ('Part IV', 'Entry points, tests, benchmarks and scripts', ENTRY,
     'Everything that calls into the engine or the data from outside: the shell wrapper, the runnable scripts, '
     'regression and pytest suites, benchmark and profiling harnesses, and the small data utilities.'),
    ('Part V', 'Repository configuration and CI', CONFIG,
     'Packaging, dependencies, licence, readmes and GitHub workflows.'),
    ('Part VI', 'Legacy, unused and broken modules', LEGACY,
     'Modules not on the runtime path: earlier designs the database has moved past (legacy), code nothing '
     'imports (unused), and code that cannot load or targets tables that no longer exist (broken). Ordered '
     'legacy, then unused, then broken.'),
]
PARTS = [p for p in PARTS if p[2]]
assert sum(len([q for q in p[2] if q != 'YAMLREF']) for p in PARTS) == len(FILES) - NYAML, 'every non-YAML file must appear once'
anchor = {x['p']: 'f%d' % i for i, x in enumerate(FILES)}
for _y in YAMLFILES:
    anchor[_y] = 'yamlref'
seq = {}
_n = 0
for _, _, lst, _ in PARTS:
    for p in lst:
        if p != 'YAMLREF':
            _n += 1; seq[p] = _n

_base = {}
for _x in FILES:
    _base.setdefault(_x['p'].split('/')[-1], []).append(_x['p'])
_FNRE = re.compile(r'(?<![\w/.#-])((?:[\w.-]+/)*[\w.-]+\.(?:py|yaml|sh|json|md|rst|txt|cfg|toml|yml|csv|html))(?![\w-])')


def _resolve(name):
    if name in F:
        return name
    c = _base.get(name)
    return c[0] if c and len(c) == 1 else None


def autolink(t):
    parts = re.split(r'(<[^>]+>)', t)
    inlink = False
    for i, seg in enumerate(parts):
        if seg.startswith('<'):
            if seg.startswith('<a '): inlink = True
            elif seg.startswith('</a'): inlink = False
            continue
        if inlink:
            continue
        def sub(m):
            tgt = _resolve(m.group(1))
            return '<a href="#%s" color="#5b3f8c">%s</a>' % (anchor[tgt], m.group(1)) if tgt else m.group(0)
        parts[i] = _FNRE.sub(sub, seg)
    return ''.join(parts)


def rich(t):
    """Page inline HTML (code, i, b) -> reportlab markup, with file names linked."""
    t = t or ''
    t = re.sub(r'&#x27;', "'", t)
    t = re.sub(r'<code>', '<font name="Mono" size="7.6" color="#5b3f8c">', t)
    t = t.replace('</code>', '</font>')
    t = re.sub(r'<(?!/?(?:b|i|font|a|br)\b)', '&lt;', t)
    t = re.sub(r'&(?!amp;|lt;|gt;|quot;)', '&amp;', t)
    return autolink(t)


def link(p):
    return '<a href="#%s" color="#5b3f8c"><font name="Mono" size="7.4">%s</font></a>' % (anchor[p], esc(p))


# ---------- doc ----------
class Doc(BaseDocTemplate):
    def __init__(self, fn):
        super().__init__(fn, pagesize=letter, leftMargin=0.8 * inch, rightMargin=0.8 * inch,
                         topMargin=0.75 * inch, bottomMargin=0.8 * inch,
                         title=DOC_TITLE, author='Ordotools Architecture Map',
                         subject='Architecture documentation for the ordotools repository, snapshot %s (commit %s)' % (SNAP, SHORT),
                         keywords='ordotools, architecture, v%s, %s, %s' % (VERSION, SNAP, SHORT),
                         creator='Ordotools Architecture Map PDF builder', producer='ReportLab')
        fr = Frame(self.leftMargin, self.bottomMargin, self.width, self.height, id='f')
        self.addPageTemplates([PageTemplate(id='p', frames=[fr], onPage=self.deco)])

    def deco(self, c, d):
        c.saveState()
        c.setFont('Sans', 7.5); c.setFillColor(MUT)
        c.drawString(self.leftMargin, 0.5 * inch, STAMP)
        c.drawRightString(letter[0] - self.rightMargin, 0.5 * inch, 'Page %d' % d.page)
        c.setStrokeColor(RULE); c.line(self.leftMargin, 0.63 * inch, letter[0] - self.rightMargin, 0.63 * inch)
        c.restoreState()

    def afterFlowable(self, fl):
        lvl = getattr(fl, '_toc', None)
        if lvl is not None:
            text, key = fl._toc_text, fl._toc_key
            self.canv.bookmarkPage(key)
            self.canv.addOutlineEntry(text, key, level=lvl, closed=(lvl == 1))
            self.notify('TOCEntry', (lvl, text, self.page, key))


cnt = [0]


def H(text, style, lvl, plain=None, anchor_name=None):
    cnt[0] += 1
    key = 'k%d' % cnt[0]
    inner = ('<a name="%s"/>' % anchor_name + text) if anchor_name else text
    p = Paragraph(inner, style)
    p._toc = lvl; p._toc_text = plain or re.sub('<[^>]+>', '', text); p._toc_key = key
    return p


def P(t, st='body'):
    return Paragraph(t, S[st] if isinstance(st, str) else st)


def pre(txt):
    return Preformatted(txt, ParagraphStyle('pre', fontName='Mono', fontSize=7, leading=8.6, leftIndent=8,
                                            backColor=colors.HexColor('#f3f4f6'), borderPadding=5, spaceBefore=4, spaceAfter=8))


def kt(rows, widths, head):
    data = [[Paragraph('<b>%s</b>' % h, S['cell']) for h in head]]
    for r in rows:
        data.append([Paragraph(c, S['cell']) for c in r])
    t = Table(data, colWidths=[w * inch for w in widths], repeatRows=1)
    t.setStyle(TableStyle([('LINEBELOW', (0, 0), (-1, -1), 0.3, RULE), ('VALIGN', (0, 0), (-1, -1), 'TOP'),
                           ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#ece6f6')),
                           ('LEFTPADDING', (0, 0), (-1, -1), 3), ('RIGHTPADDING', (0, 0), (-1, -1), 3)]))
    return t


def c(t):
    return '<font name="Mono" size="7.2" color="#5b3f8c">%s</font>' % esc(t)


def n(v):
    return format(v, ',')


# ---------- parse the overview out of the page ----------
visible = HTML[:_m.start()] + HTML[_m.end():]
soup = BeautifulSoup(visible, 'html.parser')
sc = visible[visible.find('<script>'):]


def inner(el):
    return ''.join(str(x) for x in el.contents)


lede = inner(soup.select_one('p.lede'))
eyebrow = soup.select_one('header .eyebrow').get_text()
facts = [(b.get_text(), b.parent.get_text().replace(b.get_text(), '', 1).strip()) for b in soup.select('.facts span b')]
layers_p = inner(soup.select_one('#layers > p'))
steps = [(inner(li.select_one('.what')), inner(li.select_one('.how'))) for li in soup.select('ol.steps li')]
STEP_FILES = ['ordotools/tools/temporal.py', 'ordotools/tools/repositories/feasts_repo.py', 'ordotools/tools/main.py',
              'ordotools/tools/rank.py', 'ordotools/tools/main.py', 'ordotools/tools/commemorations.py',
              'ordotools/tools/repositories/translations_repo.py']
occ_intro = inner(soup.select_one('#precedence > p'))
schema_rows = [[inner(td) for td in tr.find_all('td')] for tr in soup.select('#model table.kv tr')]
foots = [inner(p) for p in soup.select('#model p.foot')]
idrows = [(inner(d.find('code')), inner(d.find('span'))) for d in soup.select('#model .ids div')]
find_intro = inner(soup.select_one('#findings > p'))
rows_ = json.loads(re.search(r'const rows=(\[.*?\]);', sc).group(1))
two = json.loads(re.search(r'const two=(\[.*?\]);', sc).group(1))
T = json.loads(re.search(r'const T=(\[\[.*?\]\]);', sc).group(1))
outc = {int(k): v for k, v in re.findall(r'(\d):"([^"]*)"', re.search(r'const out=\{(.*?)\};', sc, re.S).group(1))}
FIND = json.loads('[' + re.search(r'const F=\[(.*?)\n  \];', sc, re.S).group(1) + ']')
LAB = {'break': ('BREAKS', '#b3261e'), 'logic': ('LOGIC', '#9a7316'), 'debt': ('DEBT', '#6b7080')}


# ---------- diagram ----------
def make_diagram():
    if args.diagram and os.path.exists(args.diagram):
        return args.diagram
    sec = HTML[HTML.index('<section id="layers"'):]
    svg = sec[sec.index('<svg'):sec.index('</svg>') + 6]
    root = re.search(r':root\{([^}]*--bg[^}]*)\}', HTML, re.S).group(1)
    tok = dict(re.findall(r'(--[\w-]+):\s*([^;]+);', root))
    svg = re.sub(r'var\((--[\w-]+)\)', lambda m: tok.get(m.group(1), '#000').strip(), svg)
    d = tempfile.mkdtemp()
    open(d + '/d.html', 'w', encoding='utf8').write('<html><head><meta charset="utf8"><style>body{margin:0;background:#fff}'
                                                  'svg text{font-family:"DejaVu Sans",sans-serif}</style></head><body>' +
                                                  svg.replace('<svg ', '<svg width="2160" height="1400" ', 1) + '</body></html>')
    exe = shutil.which('wkhtmltoimage')
    if not exe:
        return None
    subprocess.run([exe, '--width', '2160', '--quiet', d + '/d.html', d + '/d.png'], check=False)
    return d + '/d.png' if os.path.exists(d + '/d.png') else None


# ---------- YAML reference ----------
def yaml_section():
    ys = YS
    T_, R_, O_, A_, OR_ = ys['temporal'], ys['roman'], ys['other'], ys['all'], ys.get('orations', {'n': 0})
    yf = {x['p']: x for x in ys['files']}
    o = [H('YAML data files: composition and keys', S['h2'], 1, anchor_name='yamlref')]
    big = sorted(ys['files'], key=lambda x: -x['lines'])[:2]
    o.append(P('The %d YAML files under %s are the editable source the SQLite database is built from. They are not reproduced here: %s alone is '
               '%s lines and %s %s. %s globs %s and treats each file as one <i>calendar</i>: either the temporal cycle or one row of the '
               '%s table together with its feasts. This section explains how a file is put together and why each key exists. Facts are computed '
               'from the files themselves at snapshot %s (%s feast entries in all), and from %s, %s and the exporters.' %
               (len(ys['files']), M('data/'), M(os.path.basename(big[0]['p'])), n(big[0]['lines']), M(os.path.basename(big[1]['p'])), n(big[1]['lines']),
                M('build_database.py'), M('data/**/*.yaml'), M('dioceses'), SNAP, n(A_['n']), M('models.py'), M('build_database.py'))))
    o.append(P('<b>The files</b>'))
    tr = []
    for x in ys['files']:
        if x['cycle']:
            kind, marks = 'Temporal cycle', c('cycle: Temporal')
            what = 'String ids ("D_Advent_1"), date placeholder "00-00"; the last %d entries are commemoration oration rows (ids 999xx) that carry names only.' % OR_['n']
        else:
            kind = 'Roman sanctoral' if x['p'].endswith('roman.yaml') else ('Country calendar' if '/countries/' in x['p'] else 'Diocesan propers')
            marks = c('diocese_name: %s' % x['diocese_name']) + '<br/>' + c('country: %s' % x['country'])
            what = ('Ids: %s%s.' % (', '.join(x['ids']), '…' if x['feasts'] > len(x['ids']) else '')) if x['noid'] < x['feasts'] else ''
            if x['noid']: what += ' <b>No id</b>, so the loader skips it.'
            if x['oct']: what += ' %d with an octave.' % x['oct']
        tr.append(['<font name="Mono" size="6.7" color="#5b3f8c">%s</font>' % esc(x['p']), kind, marks, n(x['feasts'] - (OR_['n'] if x['cycle'] else 0)) + (' + %d' % OR_['n'] if x['cycle'] else ''), what])
    o.append(kt(tr, [2.3, 0.75, 1.6, 0.5, 1.75], ['File', 'Kind', 'Top-level markers', 'Feasts', 'What it holds']))
    o.append(Spacer(1, 8))
    o.append(P('<b>File shape.</b> Every file has the same two-part shape: a few top-level keys that say which calendar this is, then a %s list. '
               'Exporters write the id first and put a blank line between feasts so the files stay readable in an editor.' % M('feasts')))
    o.append(pre('# sanctoral file (Roman, countries, dioceses)      # temporal file\n'
                 'diocese_name: Ad Melbournensis                    cycle: Temporal\n'
                 'country: australiae                               feasts:\n'
                 'feasts:                                           - id: Circumcision\n'
                 '- id: melbournenpatricii                            ...\n'
                 '  name_translations: {la: ..., en: ...}\n'
                 '  date: 03-17\n'
                 '  ...'))
    o.append(P('<b>Top-level keys</b>'))
    o.append(kt([
        [c('cycle'), 'Temporal file only', 'The marker that makes a file temporal. %s tests %s; if present the file is the movable cycle (no diocese or country row is created, ids are used as written, dates are ignored). The only value in use is "Temporal".' % (M('build_database.py', 7.2), M('"cycle" in data', 7.2))],
        [c('diocese_name'), 'Required for sanctoral files', 'Becomes %s, the unique resolution key. It is exactly the string that must be passed as %s and that %s matches, so spelling and case matter ("Roman", "Ad Melbournensis"). Country files use the same key, which is why they load as dioceses.' % (M('dioceses.name_english', 7.2), M('LiturgicalCalendar(diocese=...)', 7.2), M('get_feasts_for_date', 7.2))],
        [c('country'), 'Required by the model; optional for the loader', 'Becomes %s and the diocese\'s %s. The loader defaults it to "Universal" when missing. Roman, the country files and Rhendonensis use "Universal"; the five Australian dioceses use "australiae". Nothing at runtime reads the country, so it only groups rows.' % (M('countries.name_english', 7.2), M('country_id', 7.2))],
        [c('feasts'), 'Required by the model; optional for the loader', 'The list of feast entries. The loader reads %s, so a missing list builds an empty calendar silently.' % M('data.get("feasts", [])', 7.2)],
    ], [1.05, 1.5, 4.35], ['Key', 'Required?', 'Why it exists and what reads it']))
    o.append(Spacer(1, 8))
    o.append(P('<b>A feast entry, verbatim.</b> Two real entries: a diocesan one (a St Patrick entry appears in Australiae and each of the five Australian diocese files, under different ids) and a temporal one.'))
    o.append(pre('- id: melbournenpatricii\n  name_translations:\n    la: S Patricii EC\n    en: St. Patrick, BpC\n  infra_oct_name:\n    la: S Patricii EC\n  date: 03-17\n'
                 '  rank_verbose: d I cl cum Oct communi\n  rank_numeric: 5\n  color: white\n  office_type: false\n  mass_properties:\n    introit: Statuit\n'
                 '    gloria: true\n    credo: false\n    preface: Communis\n  commemorations: []\n  nobility:\n  - 0\n  - 0\n  - 0\n  - 0\n  - 0\n  - 0'))
    o.append(pre('- id: Circumcision\n  name_translations:\n    la: Circumcisio DNJC et Oct. Nativitatis\n    en: Circumcision\n  date: 00-00\n'
                 '  rank_verbose: d II cl\n  rank_numeric: 3\n  color: white\n  office_type: festiva\n  mass_properties:\n    introit: Puer natus\n'
                 '    gloria: true\n    credo: true\n    preface: et Comm de Nativitate\n  commemorations: []\n  nobility: [0, 0, 0, 0, 0, 0]'))
    o.append(P('<b>Feast keys.</b> "Model" is the Pydantic %s class in %s, which the exporters validate against. "Loader" is %s, the only thing that reads '
               'the YAML at build time. Counts are from the files: %s temporal and %s Roman feasts.' % (M('Feast'), M('models.py'), M('build_database.py'), n(T_['n']), n(R_['n']))))
    lang = lambda s: ', '.join('%s %d' % (k, v) for k, v in s['langs'].items())
    colr = lambda s: ', '.join('%s %d' % (k, v) for k, v in s['color'].items())
    off = lambda s: ', '.join('%s %s' % (('false' if k == 'False' else '"%s"' % k), v) for k, v in s['office'].items())
    rk = lambda s: ', '.join(str(x) for x in s['rank_numeric'])
    multi_t = ', '.join(T_['multi_mass']); multi_r = ', '.join(R_['multi_mass'])
    com_note = ('%d feast(s) in the data carry a non-empty list (%s); every other feast has an empty list.' %
                (A_['com_nonempty'], 'ids ' + ', '.join(A_['com_ids']))) if A_['com_nonempty'] else 'An empty list on every feast.'
    rows = [
        [c('id'), 'Model: optional. Loader: required for every calendar (a missing id is skipped with a warning).',
         'Temporal: string ("D_Advent_1", "de_Pent_4_f2", "8_Stephen"), %d of %d, plus %d integer 999xx oration ids. Roman: %d slugs ("hilarii"). Rhendonensis uses plain numbers (100 to 2100); the Australian entries use slugs, one still the number 4500. %d entry (Hispaniae) has none.' % (T_['id_str'], T_['n'], OR_['n'], R_['id_str'], A_['id_none']),
         'The primary key of the feast and the join key for its names. Temporal ids are the strings %s emits for each date, so they must match exactly or the day is silently dropped. Sanctoral ids are used as written, with no diocese prefix, so every id must be unique across <b>all</b> files; %s prints "Duplicate key found" for repeats, and the second feast would be ignored while its names were still inserted. 999xx is the commemoration-oration range (names only). The model types the id %s because the temporal exporters set the string id after validation.' % (M('temporal.py', 7.2), M('check_duplicates()', 7.2), M('Optional[int]', 7.2))],
        [c('name_translations'), 'Model: optional (default {}). Loader: optional.',
         'Mapping of ISO 639-1 code to name. Temporal: %s. Roman: %s. Others: %s.' % (lang(T_), lang(R_), lang(O_)),
         'Becomes one %s row per language (%s temporal or sanctoral). At the last step of %s the requested language is looked up by feast id (and again for each commemoration id); a day with no row keeps an empty name. Empty values are filtered out by the exporters, so a language is simply absent when not translated. Hispaniae\'s empty mapping is why its feast has no name.' % (M('translations', 7.2), M('feast_type', 7.2), M('build()', 7.2))],
        [c('infra_oct_name'), 'Model: not declared (the model has %s). Loader: optional.' % M('infra_octave_name', 7.2),
         'Mapping of language to base name. Present on %d Roman feasts and %d other entries (St Patrick in Australiae and each Australian diocese, plus one Rhendonensis feast).' % (R_['oct'], O_['oct']),
         'Marks a feast that has an octave and supplies the name for its seven following days. The loader generates translations for ids %s to %s ("De II die infra Oct ...", day 7 "Oct ..."), matching the ids %s creates at runtime. The prefix is always Latin whatever the language.' % (M('{id}_oct_1', 7.2), M('_oct_7', 7.2), M('main.expand_octaves', 7.2))],
        [c('date'), 'Model: required. Loader: only sanctoral (a missing date leaves the feast in the table but never placed on a day).',
         '"MM-DD" string. Sanctoral files: real dates ("01-05", "03-17"). Temporal: "00-00" on %d of %d entries.' % (T_['date00'], T_['n']),
         'For sanctoral feasts it is split on "-" into month and day and stored as a %s row for that diocese: the fixed-date placement the engine queries by month and day. The year is not stored, so leap years are not handled. For temporal feasts the date is computed from Easter at runtime, so the loader ignores the key and "00-00" is just a placeholder that satisfies the model.' % M('feast_date_assignments', 7.2)],
        [c('rank_verbose'), 'Model: required. Loader: hard-required (a missing key raises, is caught per feast, and the feast is skipped with an error message).',
         'Latin abbreviation such as "d II cl", "s", "d I cl cum Oct communi". %d distinct values in the temporal file, %d in Roman.' % (T_['rank_verbose'], R_['rank_verbose']),
         'The human-readable rank as printed in the Ordo. The engine also reads it: a feast whose rank contains "Oct" is treated as an octave (%s), and "communi" in it makes all seven octave days rank 18, otherwise day 7 drops to 13. Generated octave days get "sd".' % M('is_octave', 7.2)],
        [c('rank_numeric'), 'Model: required. Loader: hard-required (same as rank_verbose).',
         'Integer 1 to 23. Temporal values in use: %s (%d of %d are 23, plain ferias). Roman: %s.' % (rk(T_), T_['rank23'], T_['n'], rk(R_)),
         'The precedence class: 1 is a Sunday of the first class, 23 a plain feria. %s sorts the two competing feasts into precedence groups from this number and looks up the occurrence table (Part I). It also orders same-day feasts in %s and decides which days get seasonal commemorations (ranks 9, 12 and above 15).' % (M('rank.py', 7.2), M('get_feasts_for_date', 7.2))],
        [c('color'), 'Model: required. Loader: hard-required.',
         'Roman: %s. Temporal: %s.' % (colr(R_), colr(T_)),
         'The liturgical colour of the day\'s vestments. The engine only carries it: it is copied onto the Feast, onto every generated octave day and into commemoration summaries, and is read by whatever renders the Ordo. It never decides precedence. (The 999xx oration rows have it blanked by the loader.)'],
        [c('office_type'), 'Model: optional. Loader: optional; stored as text with "False" as the default.',
         '%s for all Roman feasts. Temporal: %s.' % (off(R_), off(T_)),
         'The kind of office: Sunday, feria, feast. The database column is text, so false is stored as the string "False" and %s turns it back into false. Like colour it is carried through rather than branched on by the precedence rules. "ut in pr loco" is the single temporal entry for Our Lady\'s Saturday (lady_saturday).' % M('FeastsRepository', 7.2)],
        [c('mass_properties'), 'Model: optional. Loader: optional; stored as JSON text.',
         'A mapping. Common keys: introit (string), gloria (true/false), credo (true/false), preface (string), sequence (%d temporal; %d Roman entry still uses the legacy "seq"). Entries holding several named Masses instead of flat keys: %s (temporal), %s (Roman).' % (T_['seq'], R_['seq_legacy'], multi_t or 'none', multi_r or 'none'),
         'The proper texts of the Mass for the day: which introit, whether the Gloria and Credo are said, which preface, and a sequence where there is one. Where a day has several Masses the value is a mapping of Mass name to such a mapping ("Ad Primam Missam", "Ad Secundam Missam", "Ad Tertiam Missam"); the model type %s allows both shapes. The engine copies it onto the Feast and every octave day and does not interpret it. The temporal exporters rename the original short keys (int, glo, cre, pre, ora, seq) to these readable names through %s.' % (M('MassData', 7.2), M('MASS_KEY_MAP', 7.2))],
        [c('alt_mass_properties'), 'Model: optional. %s in any YAML file. Loader: ignored.' % ('Not' if not A_['alt_mass'] else 'Present'),
         ('Absent from all %d files.' % len(ys['files'])) if not A_['alt_mass'] else '%d entries.' % A_['alt_mass'],
         'Reserved for a seasonal or alternative Mass. The database column exists, the repository reads it and the Feast carries it, but the loader never inserts it, so it is always empty at runtime.'],
        [c('commemorations'), 'Model: optional list (default []). Loader: <b>stored</b> as JSON (%s).' % M('feasts.commemorations', 7.2),
         com_note,
         'A list of %s entries naming commemorations that always accompany the feast. The loader stores it as JSON, %s parses it, and %s turns each entry into a %s object on the Feast. More are added at runtime by %s and %s. The 999xx oration rows have it set to null by the loader.' % (M('{id: ...}', 7.2), M('FeastsRepository', 7.2), M('main._hydrate_feast', 7.2), M('Commemoration', 7.2), M('rank.commemorate', 7.2), M('commemorations.py', 7.2))],
        [c('nobility'), 'Model: optional list of integers (default []). Loader: optional (default []); stored as JSON.',
         'Six integers on %d of %d temporal and %d of %d Roman feasts; %d Roman feast(s) have none. Values run from %d to %d.' % (T_['nob6'], T_['n'], R_['nob6'], R_['n'], R_['nob_none'], min(T_['nob_range'][0], R_['nob_range'][0]), max(T_['nob_range'][1], R_['nob_range'][1])),
         'The tie-breaker for occurrence outcomes 7 and 8 (Part I). %s compares the two lists position by position; at the first difference the lower value wins and the loser is commemorated (7) or transferred (8). If the lists are equal, or one is empty, the loser is commemorated. The exporters coerce booleans and odd values to integers. The repository\'s notes do not document what each of the six positions stands for; the code treats them only as ordered values.' % M('rank.nobility()', 7.2)],
    ]
    o.append(kt(rows, [1.15, 1.25, 1.4, 3.1], ['Key', 'Required by', 'Values in the data', 'Why it exists and what reads it']))
    o.append(Spacer(1, 8))
    o.append(P('<b>What "required" means here.</b> Three layers each enforce something different, and they do not agree:'))
    li = ParagraphStyle('li', parent=S['body'], leftIndent=14, firstLineIndent=-10, bulletIndent=0)
    for t in ['<b>The model</b> (%s) requires %s, %s, %s and %s on a feast, and %s, %s and %s on a file. It only runs inside the exporters, when Python data is turned into YAML. Hand edits to the YAML are never validated against it.' % (M('models.py', 7.2), M('date', 7.2), M('rank_verbose', 7.2), M('rank_numeric', 7.2), M('color', 7.2), M('diocese_name', 7.2), M('country', 7.2), M('feasts', 7.2)),
              '<b>The loader</b> (%s) is what actually breaks a build. A missing %s, %s or %s raises inside a per-feast %s; the feast is skipped with a printed error and the rest of the file still loads. A missing %s is skipped with a warning. Everything else falls back to a default.' % (M('build_database.py', 7.2), M('rank_verbose', 7.2), M('rank_numeric', 7.2), M('color', 7.2), M('try', 7.2), M('id', 7.2)),
              '<b>The engine</b> reads only what the database stores: id, rank_numeric, rank_verbose, color, office_type, mass_properties, alt_mass_properties, nobility and commemorations, plus the names and date assignments. Anything in the YAML that the loader does not insert (alt_mass_properties) cannot affect a calendar.']:
        o.append(Paragraph(t, li, bulletText='•'))
    o.append(P('<b>Inconsistencies to know about when editing.</b>'))
    for t in ['The model declares %s, the Feast object uses the same name, but the YAML files and the loader use %s. The loader\'s key is the one that works; a file written with the model\'s name would build with no octave-day names.' % (M('infra_octave_name', 7.2), M('infra_oct_name', 7.2)),
              'The Mass key for a sequence is "sequence" in the temporal file and "seq" in one Roman entry, because only the temporal exporters rename it.',
              '"Universal" is used both for the Roman calendar and for country files, while the five Australian dioceses say "australiae". Country files load as ordinary dioceses and are never applied to the dioceses of that country.',
              'Hispaniae has no id (the loader skips it with a warning) and no names.',
              'Ids must now be unique across every file, because the diocese prefix was dropped. Adding a feast under an id that already exists elsewhere makes the loader print a duplicate warning and ignore the new row.',
              'Nothing validates the YAML at load time. Typing a rank, colour or Mass key that nothing recognises produces a feast the engine carries without complaint.']:
        o.append(Paragraph(t, ParagraphStyle('li2', parent=S['body'], leftIndent=14, firstLineIndent=-10), bulletText='•'))
    return o


# ---------- file blocks ----------
def file_block(p):
    x = F[p]
    stl, col = STAT.get(x['st'], (x['st'], '#6b7080'))
    out = []
    head = '<font color="#5d6273" size="8">%d.</font> %s' % (seq[p], esc(p))
    out.append(H(head, S['file'], 1, plain='%d. %s' % (seq[p], p), anchor_name=anchor[p]))
    out.append(Paragraph('<font name="Sans-B" size="7" color="%s">%s</font> &nbsp;·&nbsp; %s &nbsp;·&nbsp; %s lines' %
                         (col, stl.upper(), esc(x['lang']), format(x['lines'], ',')), S['meta']))
    out.append(Paragraph(rich(x['role']), S['role']))
    out.append(Paragraph(rich(x['sum']), S['body']))
    if x['imp']:
        out.append(Paragraph('<b>Imports:</b> ' + ' &nbsp; '.join(link(q) for q in x['imp'] if q in anchor), S['meta']))
    if x['by']:
        out.append(Paragraph('<b>Imported by:</b> ' + ' &nbsp; '.join(link(q) for q in x['by'] if q in anchor), S['meta']))
    if x['miss']:
        out.append(Paragraph('<b>Unresolved:</b> ' + ', '.join(esc(str(m)) for m in x['miss']), S['meta']))
    if x['n']:
        out.append(Paragraph('Notes (%d)' % len(x['n']), ParagraphStyle('nh', parent=S['meta'], fontName='Sans-B', spaceBefore=3, keepWithNext=1)))
    for nn in x['n']:
        ln = 'L%d' % nn['s'] if nn['s'] == nn['e'] else 'L%d–%d' % (nn['s'], nn['e'])
        body = '<b>%s</b>' % rich(nn['t']) if nn['t'] else ''
        if nn['x']:
            body += (' — ' if body else '') + rich(nn['x'])
        out.append(Paragraph('<font name="Mono" size="7" color="#8a8fa0">%s</font>&nbsp;&nbsp;%s' % (ln.ljust(10).replace(' ', '&nbsp;'), body), S['note']))
    return out


# ---------- story ----------
story = []
nfiles = len(FILES) - NYAML
story += [Spacer(1, 1.0 * inch),
          Paragraph(esc(eyebrow), ParagraphStyle('e', fontName='Sans-B', fontSize=9, textColor=MUT)),
          Paragraph('Ordotools Architecture Documentation', S['h0']),
          Paragraph('<font name="Sans-B" color="#5b3f8c">Version %s</font> &nbsp;·&nbsp; repository snapshot <b>%s</b> &nbsp;·&nbsp; commit <font name="Mono">%s</font>' %
                    (esc(VERSION), esc(SNAP), esc(SHORT)), ParagraphStyle('ver', parent=S['body'], fontSize=11, leading=15, spaceAfter=3)),
          Paragraph('PDF generated %s from %s' % (esc(GEN), esc(META.get('repo', 'the ordotools repository'))), S['small']),
          Spacer(1, 10),
          Paragraph(rich(lede) + ' Compiled from the Ordotools Architecture Map, with every file\'s documentation arranged in the order the files operate.',
                    ParagraphStyle('lede', parent=S['body'], fontSize=11, leading=16, textColor=MUT)),
          Spacer(1, 14)]
t = Table([[Paragraph('<b>%s</b>' % esc(a), S['cell']), Paragraph(esc(b), S['cell'])] for a, b in facts], colWidths=[0.8 * inch, 4.5 * inch])
t.setStyle(TableStyle([('LINEBELOW', (0, 0), (-1, -1), 0.4, RULE), ('VALIGN', (0, 0), (-1, -1), 'MIDDLE')]))
story += [t, Spacer(1, 18), Paragraph('How this document is ordered', S['h2']),
          Paragraph('Part I is the architecture overview. Parts II to VI then document every file in the repository '
                    'exactly once, except the %d YAML data files, which are covered by one reference section in Part III (their composition and every key, not their %s lines of content): first the runtime path in the order <b>build()</b> reaches each file, then the '
                    'build-time pipeline that produces the database, then entry points and tests, configuration, and '
                    'finally legacy, unused and broken code. Each file entry gives its role, summary, what it imports '
                    'and what imports it, and its line-anchored notes (L = line range in the source file). Names in '
                    'purple are links to that file\'s entry.' % (NYAML, n(sum(F[q]['lines'] for q in YAMLFILES))), S['body']),
          Paragraph('Source file contents are not reproduced; the notes cite the line ranges they describe. This document is rebuilt from the published page whenever the repository changes; the version and date above identify the snapshot it describes.', S['small']),
          PageBreak()]

toc = TableOfContents()
toc.levelStyles = [S['toc0'], S['toc1']]
toc.dotsMinLevel = 0
story += [Paragraph('Contents', S['h1']), toc, PageBreak()]

story.append(H('Part I · Architecture overview', S['h1'], 0))
story.append(H('Layered architecture', S['h2'], 1))
story.append(Paragraph(rich(layers_p), S['body']))
dg = make_diagram()
if dg:
    W = letter[0] - 1.6 * inch
    story.append(Image(dg, width=W, height=W * 1400 / 2160))
    story.append(Paragraph('Solid arrows are runtime calls; dashed arrows are build-time data flow; red dashed arrows are broken links. '
                           'Colours: violet engine, green rubric logic, gold data access/storage, rose build-time, grey legacy/unused, red broken.', S['small']))
else:
    story.append(Paragraph('<i>(The layer diagram could not be rendered in this environment; see the Overview tab of the page.)</i>', S['small']))

story.append(H('What build() does, in order', S['h2'], 1))
story.append(Paragraph('One call produces a whole year. Each step reshapes the same date-keyed map of Feast objects.', S['body']))
for i, (a, b) in enumerate(steps, 1):
    sf = STEP_FILES[i - 1] if i - 1 < len(STEP_FILES) and STEP_FILES[i - 1] in F else None
    story.append(Paragraph('<font name="Serif-B" size="12" color="#5b3f8c">%d</font>&nbsp;&nbsp;<b>%s</b> %s<br/>%s' %
                           (i, rich(a), ('<font size="7.6" color="#5d6273">[%s]</font>' % esc(sf)) if sf else '', rich(b)), S['stepn']))

story.append(CondPageBreak(7.2 * inch))
story.append(H('The occurrence table in rank.py', S['h2'], 1))
story.append(Paragraph(rich(occ_intro).replace('below', 'in this section'), S['body']))
OC = {0: '#eceef2', 1: '#e3efe8', 5: '#e3efe8', 2: '#f5edd8', 6: '#f5edd8', 3: '#ece6f6', 4: '#f6e6ee', 7: '#f9e3e1', 8: '#f9e3e1'}
hdr = [Paragraph('', S['cell'])] + [Paragraph('<b>%s</b>' % esc(r), ParagraphStyle('ch', parent=S['cell'], fontSize=6.3, leading=7.6)) for r in rows_]
data = [hdr]
ts = [('GRID', (0, 0), (-1, -1), 0.4, colors.white), ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'), ('ALIGN', (1, 1), (-1, -1), 'CENTER'),
      ('FONTNAME', (0, 0), (-1, -1), 'Mono'), ('FONTSIZE', (1, 1), (-1, -1), 8), ('LEFTPADDING', (0, 0), (-1, -1), 2), ('RIGHTPADDING', (0, 0), (-1, -1), 2)]
for cc in range(17):
    row = [Paragraph('<b>%s</b>' % esc(two[16 - cc]), ParagraphStyle('rh', parent=S['cell'], fontSize=6.6, leading=8))]
    for r in range(10):
        v = T[r][cc]
        row.append(str(v))
        ts.append(('BACKGROUND', (r + 1, cc + 1), (r + 1, cc + 1), colors.HexColor(OC[v])))
    data.append(row)
tb = Table(data, colWidths=[1.75 * inch] + [0.5 * inch] * 10, repeatRows=1)
tb.setStyle(TableStyle(ts))
story += [KeepTogether([Paragraph('<i>Layout note: the page shows the 10 first-placed feasts as rows and the 17 met feasts as columns; '
                    'here the table is turned so the 10 first-placed feasts run across the top and the 17 met feasts down the side. '
                    'Read each cell as: <b>top-heading feast</b> meets <b>left-heading feast</b>.</i>', S['small']), Spacer(1, 4), tb])]
story.append(Paragraph('<b>Outcome codes</b>', S['body']))
ot = Table([[str(k), Paragraph(esc(v), S['cell'])] for k, v in sorted(outc.items())], colWidths=[0.35 * inch, 4.5 * inch])
ots = [('FONTNAME', (0, 0), (0, -1), 'Mono'), ('ALIGN', (0, 0), (0, -1), 'CENTER'), ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
       ('LINEBELOW', (0, 0), (-1, -1), 0.3, colors.white)]
for k in sorted(outc):
    ots.append(('BACKGROUND', (0, k), (0, k), colors.HexColor(OC[k])))
ot.setStyle(TableStyle(ots)); story.append(ot)

story.append(H('Data model', S['h2'], 1))
story.append(Paragraph('<b>Live SQLite schema (db.py).</b> ' + rich(foots[0]), S['body']))
st = Table([[Paragraph(rich(a) if a.startswith('<') else M(a), S['cell']), Paragraph(rich(b), S['cell']), Paragraph(rich(cn), S['cell'])] for a, b, cn in schema_rows],
           colWidths=[1.5 * inch, 4.3 * inch, 0.6 * inch])
st.setStyle(TableStyle([('LINEABOVE', (0, 0), (-1, -1), 0.4, RULE), ('VALIGN', (0, 0), (-1, -1), 'TOP'), ('ALIGN', (2, 0), (2, -1), 'RIGHT')]))
story += [st, Spacer(1, 8), Paragraph('<b>Identifier conventions</b>', S['body'])]
it = Table([[Paragraph('<font name="Mono" size="7.6" color="#5b3f8c">%s</font>' % esc(re.sub('<[^>]+>', '', html.unescape(a))), S['cell']), Paragraph(rich(b), S['cell'])] for a, b in idrows],
           colWidths=[1.7 * inch, 4.7 * inch])
it.setStyle(TableStyle([('LINEABOVE', (0, 0), (-1, -1), 0.4, RULE), ('VALIGN', (0, 0), (-1, -1), 'TOP')]))
story += [it, Spacer(1, 8), Paragraph('<b>Feast object.</b> ' + rich(foots[1]), S['body'])]

story.append(H('Where the code and the data disagree', S['h2'], 1))
story.append(Paragraph(rich(find_intro), S['body']))
for k, ttl, desc in FIND:
    lab, col = LAB[k]
    story.append(KeepTogether([Paragraph('<font name="Sans-B" size="7" color="%s">%s</font>&nbsp;&nbsp;<b>%s</b>' % (col, lab, rich(ttl)), ParagraphStyle('ft', parent=S['body'], spaceAfter=1, keepWithNext=1)),
                               Paragraph(rich(desc), ParagraphStyle('fd', parent=S['small'], leftIndent=0, spaceAfter=7))]))

for tag, ttl, lst, intro in PARTS:
    story.append(PageBreak())
    story.append(H('%s · %s' % (tag, ttl), S['h1'], 0))
    story.append(Paragraph(intro, S['body']))
    if tag == 'Part II':
        why = {
            'ordotools/__init__.py': 'Package entry; re-exports LiturgicalCalendar.',
            'ordotools/tools/__init__.py': 'Package marker.',
            'ordotools/tools/main.py': 'Constructs the calendar; build() orchestrates steps 2–7 below.',
            'ordotools/tools/repositories/__init__.py': 'Package marker for the repositories.',
            'ordotools/tools/repositories/feasts_repo.py': 'Opened at construction; read path for steps 2 and 3.',
            'ordotools/tools/db.py': 'Connection and init_db opened by each repository.',
            'ordotools/tools/temporal.py': 'Step 1: the movable cycle.',
            'ordotools/tools/helpers.py': 'Step 1 helper: Easter and season boundaries.',
            'ordotools/tools/feast.py': 'Step 2: the Feast and Commemoration objects each row is hydrated into.',
            'ordotools/tools/rank.py': 'Step 4: occurrence resolution (also used for octaves in step 5).',
            'ordotools/tools/commemorations.py': 'Step 6: seasonal orations and Fidelium.',
            'ordotools/tools/repositories/translations_repo.py': 'Step 7: feast and commemoration names.'}
        seqrows = [['Order', 'File', 'When it is reached']]
        for p in lst:
            seqrows.append([str(seq[p]), Paragraph('<font name="Mono" size="7.2">%s</font>' % esc(p), S['cell']), Paragraph(esc(why.get(p, F[p]['role'])), S['cell'])])
        tt = Table(seqrows, colWidths=[0.5 * inch, 2.9 * inch, 3.0 * inch], repeatRows=1)
        tt.setStyle(TableStyle([('FONTNAME', (0, 0), (-1, 0), 'Sans-B'), ('FONTSIZE', (0, 0), (-1, -1), 8), ('LINEBELOW', (0, 0), (-1, -1), 0.3, RULE),
                                ('VALIGN', (0, 0), (-1, -1), 'TOP'), ('TEXTCOLOR', (0, 0), (-1, 0), MUT)]))
        story += [tt, Spacer(1, 6)]
    if tag == 'Part VI':
        story.append(Paragraph('Sub-order: %s' % ' → '.join('%s (%d)' % (s_, sum(1 for q in lst if F[q]['st'] == s_)) for s_ in ('legacy', 'unused', 'broken') if any(F[q]['st'] == s_ for q in lst)), S['small']))
    for p in lst:
        story += yaml_section() if p == 'YAMLREF' else file_block(p)

story.append(PageBreak())
story.append(H('Appendix · Module index in order of operation', S['h1'], 0))
story.append(Paragraph('The %d files documented individually, numbered by their position in this document, with status and role. The %d YAML data files (data/**/*.yaml) are covered by the YAML reference section in Part III.' % (nfiles, NYAML), S['body']))
mi = [['#', 'File', 'Status', 'Role']]
for _, _, lst, _ in PARTS:
    for p in lst:
        if p == 'YAMLREF':
            continue
        stl, col = STAT.get(F[p]['st'], (F[p]['st'], '#6b7080'))
        mi.append([str(seq[p]), Paragraph('<a href="#%s" color="#5b3f8c"><font name="Mono" size="6.8">%s</font></a>' % (anchor[p], esc(p)), S['cell']),
                   Paragraph('<font color="%s">%s</font>' % (col, stl), S['cell']), Paragraph(rich(F[p]['role']), S['cell'])])
mt = Table(mi, colWidths=[0.35 * inch, 2.55 * inch, 0.7 * inch, 2.8 * inch], repeatRows=1)
mt.setStyle(TableStyle([('FONTNAME', (0, 0), (-1, 0), 'Sans-B'), ('FONTSIZE', (0, 0), (-1, -1), 7.5), ('LINEBELOW', (0, 0), (-1, -1), 0.3, RULE),
                        ('VALIGN', (0, 0), (-1, -1), 'TOP'), ('TEXTCOLOR', (0, 0), (-1, 0), MUT)]))
story.append(mt)

_doc = Doc(args.out)
_doc.multiBuild(story)
FILENAME = 'ordotools-architecture-v%s-%s.pdf' % (VERSION, SNAP)
if args.info:
    json.dump({'title': DOC_TITLE, 'filename': FILENAME, 'version': VERSION, 'snapshot': SNAP, 'commit': META.get('commit', ''),
               'short': SHORT, 'generated': GEN, 'pages': _doc.page, 'bytes': os.path.getsize(args.out),
               'repo': META.get('repo', ''), 'subject': META.get('subject', '')}, open(args.info, 'w'), indent=1, ensure_ascii=False)
print('built %s  (%s)  %d pages' % (args.out, DOC_TITLE, _doc.page))
