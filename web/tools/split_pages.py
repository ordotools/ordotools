"""Split the Master IDE and the Project Dashboard (single-file pages published on claude.ai)
into ordinary source files: markup, one stylesheet per component, one script per component,
and the page data as JSON.

usage: python3 web/tools/split_pages.py SOURCE_IDE.html SOURCE_DASHBOARD.html

Writes (relative to web/):
  ide/index.html                      markup only, linking everything below
  ide/css/NN-<component>.css          the styles, in their original order
  ide/js/NN-<component>.js            the script, cut between top-level statements at its own
                                      section banners; js/manifest.json lists the order
  ide/data/files-data.json            the embedded documentation data (code, notes, symbols...)
  ide/data/page-changes.json          the change records shown in History
  dashboard/...                       the same for the dashboard (data/state.json)

The scripts of each page were one closure: its parts share variables and call each other in
both directions. They stay one closure: web/shared/boot.js joins the parts in manifest order
inside one function, with a source map, so each part can be edited and reviewed on its own
while the page runs exactly as before. This script was used once for the move; it is kept so
the split can be checked and repeated.
"""
import sys, os, re, json, html

WEB = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

IDE_PARTS = [  # (first line of the part in the original script, file name)
    (3, '00-data-and-indexes'), (139, '01-tabs'), (252, '02-code-viewer'), (412, '03-drafts-store'),
    (478, '04-drafts-apply'), (613, '05-sync-changes'), (715, '06-prompt-composer'), (875, '07-check-panel'),
    (981, '08-note-editor'), (1258, '09-structure-map'), (1348, '10-reference'), (1477, '11-pdf-tab'),
    (1601, '12-glossary'), (1809, '13-document'), (2289, '14-document-typesetting'), (2696, '15-watermark'),
    (2778, '16-history'), (3080, '17-github-sync-push'), (3275, '18-ordo'), (3438, '19-autocheck'),
]


def blocks(h):
    h = re.sub(r'(<script type="text/plain"[^>]*>)(.*?)(</script>)', lambda m: m.group(1) + m.group(2).replace('<style', '<sty_le').replace('</style', '</sty_le') + m.group(3), h, flags=re.S)
    return [(m.start(), m.end(), m.group(1), m.group(2), m.group(3)) for m in re.finditer(r'<(script|style)\b([^>]*)>(.*?)</\1>', h, re.S)]


def attr(a, name):
    m = re.search(name + r'="([^"]*)"', a)
    return m.group(1) if m else None


def links(h):
    seen, out = set(), []
    for l in re.findall(r'<link\b[^>]*>', h):
        if l not in seen:
            seen.add(l); out.append(l)
    return out


def split_css(text, prefix, start_no, name):
    """Cut one stylesheet before each section comment that stands alone on its own line
    ('/* ---- tabs + code viewer ---- */', '/* gantt */'); the file is named after that comment."""
    parts, cur, cur_name = [], [], name
    for line in text.split('\n'):
        m = re.match(r'/\*\s*(?:-{3,}\s*)?([A-Za-z][^*]{1,70}?)(?:\s*-{3,})?\s*\*/\s*$', line)
        if m:
            if cur and any(x.strip() and not x.strip().startswith('/*') for x in cur):
                parts.append((cur_name, '\n'.join(cur).strip('\n') + '\n')); cur = []
            if not cur or not any(x.strip() and not x.strip().startswith('/*') for x in cur):
                cur_name = slug(m.group(1))
        cur.append(line)
    if any(x.strip() for x in cur):
        parts.append((cur_name, '\n'.join(cur).strip('\n') + '\n'))
    return parts


RENAME = {'css': 'layout', 'how-a-fix-gets-here-steps-that-go-somewh': 'fix-steps',
          'two-views-editable-document-and-publishe': 'document-views', 'map-overrides-the-page-s-own-tokens-now': 'missal-tokens',
          'every-status-and-designation-label-is-a': 'glossary-labels', 'check-sub-tabs-and-the-ordo-after-ordoto': 'check-subtabs-and-ordo',
          'ordo-css': 'ordo', 'reference-tab-sub-tabs-and-module-tree': 'reference-tab', 'history-tab-and-the-live-sync-indicator': 'history-tab',
          'steps-numbered-in-rubric-roman-numerals': 'roman-numeral-steps', 'free-text-that-is-not-tied-to-code': 'free-text',
          'edit-buttons-and-plain-text-editor': 'edit-buttons', 'appendix-b-in-the-document': 'appendix-b', 'appendix-in-the-document': 'appendix',
          'every-status-and-designation-label-is': 'glossary-labels'}


def slug(s):
    s = re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')
    s = s[:40].rstrip('-')
    return RENAME.get(s, s)


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, 'w', encoding='utf8').write(text)


def js_parts(js, cuts, strict):
    lines = js.split('\n')
    open_i = next(i for i, l in enumerate(lines) if l.strip() == '(function(){')
    close_i = max(i for i, l in enumerate(lines) if l.strip() == '})();')
    body = lines[open_i + 1:close_i]
    first = open_i + 2   # 1-based line number of body[0]
    out = []
    for k, (ln, name) in enumerate(cuts):
        a = ln - first
        b = (cuts[k + 1][0] - first) if k + 1 < len(cuts) else len(body)
        if k == 0: a = 0
        chunk = body[a:b]
        if strict and k == 0 and chunk and chunk[0].strip() == '"use strict";':
            chunk = chunk[1:]
        # the parts were indented as the body of one function; keep their text as it was
        out.append((name, '\n'.join(chunk).rstrip() + '\n'))
    return out


def page(src, dest, cuts, title, data_ids, keep_markup_ids=()):
    h = open(src, encoding='utf8').read()
    B = blocks(h)
    styles, scripts_ext, data, app = [], [], {}, None
    for s, e, tag, a, body in B:
        if tag == 'style':
            styles.append((attr(a, 'id'), body))
        elif 'src=' in a:
            scripts_ext.append(attr(a, 'src'))
        elif attr(a, 'type') in ('application/json', 'text/plain'):
            data[attr(a, 'id')] = body
        else:
            app = body
    # markup: everything in <body> that is not a block, a <title>, <meta> or <link>
    body = h[h.index('<body>') + 6:h.rindex('</body>')]
    markup = re.sub(r'<(script|style)\b[^>]*>.*?</\1>', '', body, flags=re.S)
    markup = re.sub(r'<title>.*?</title>|<meta\b[^>]*>|<link\b[^>]*>', '', markup, flags=re.S)
    markup = re.sub(r'\n{3,}', '\n\n', markup).strip('\n')

    css_files = []
    n = 0
    for sid, text in styles:
        if text.strip().startswith(':root{color-scheme:light;box-sizing:border-box;padding-top:env'):
            name = 'base'
            text = ('/* Base reset (the frame claude.ai served the page in): safe areas, margins, [hidden]. */\n'
                    + text.replace('}', '}\n').strip() + '\n')
            css_files.append(('%02d-%s.css' % (n, name), text)); n += 1
            continue
        for name, part in split_css(text, '', n, slug(sid) if sid else 'layout'):
            css_files.append(('%02d-%s.css' % (n, name), part)); n += 1
    for f, t in css_files:
        write(os.path.join(dest, 'css', f), t)

    strict = app.lstrip().startswith('(function(){\n"use strict";')
    parts = js_parts(app, cuts, strict)
    for name, text in parts:
        write(os.path.join(dest, 'js', name + '.js'), text)
    data_files = {}
    for did, path in data_ids.items():
        txt = data[did]
        try:
            obj = json.loads(txt)
            txt = json.dumps(obj, ensure_ascii=False, separators=(',', ':'))
        except ValueError:
            pass
        write(os.path.join(dest, path), txt + '\n')
        data_files[did] = path
    manifest = {'strict': strict, 'data': data_files, 'parts': ['js/%s.js' % n for n, _ in parts]}
    write(os.path.join(dest, 'js', 'manifest.json'), json.dumps(manifest, indent=1) + '\n')

    head_links = '\n'.join(links(h))
    css_links = '\n'.join('<link rel="stylesheet" href="css/%s">' % f for f, _ in css_files)
    ext = '\n'.join('<script src="%s"></script>' % u for u in scripts_ext)
    doc = ('<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n'
           '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'
           '<title>%s</title>\n%s\n%s\n</head>\n<body>\n%s\n%s\n'
           '<script src="../shared/runtime.js"></script>\n'
           '<script src="../shared/boot.js" data-manifest="js/manifest.json"></script>\n</body>\n</html>\n'
           % (html.escape(title), head_links, css_links, markup, ext))
    write(os.path.join(dest, 'index.html'), doc)
    return {'css': len(css_files), 'js': len(parts), 'data': list(data_files.values())}


if __name__ == '__main__':
    ide_src, dash_src = sys.argv[1], sys.argv[2]
    print('ide', page(ide_src, os.path.join(WEB, 'ide'), IDE_PARTS, 'Ordotools Architecture Map',
                      {'files-data': 'data/files-data.json', 'page-changes': 'data/page-changes.json'}))
    cuts = [(2, '00-state'), (26, '01-measurement'), (95, '02-accuracy'), (221, '03-render-and-tabs'), (320, '04-gantt'),
            (400, '05-architecture'), (435, '06-backlog'), (474, '07-task-sheet'), (518, '08-events'), (572, '09-saving')]
    print('dashboard', page(dash_src, os.path.join(WEB, 'dashboard'), cuts, 'Ordotools Project Dashboard',
                            {'state': 'data/state.json'}))
