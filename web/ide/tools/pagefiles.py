"""Read and write a split page (the Master IDE or the Project Dashboard) as one HTML text.

The pages are kept as index.html (markup), css/*.css, js/NN-*.js parts and data/*.json,
listed in js/manifest.json (see web/shared/boot.js). The tools that update or read a page
(sync.py, changes.py, accuracy.py, build_pdf.py) were written for the old single-file page,
so this module gives them that view:

  read(path)        -> the page as one HTML text: index.html with, before </body>, a block
                       holding every data file as <script type="application/json" id=...>,
                       the CSS as one <style> and the parts as one <script>.
  write(path, html) -> splits such a text back: the data blocks go to their data/*.json files
                       and the rest (the markup) to index.html. CSS and JS files are never
                       written: tools change data and markup only.

A path that is not a split page's index.html (for example a copy made with `cat`) is read
and written as an ordinary file.

  python3 -I pagefiles.py cat web/ide/index.html > page.html    # the joined view, for comparing
"""
import json, os, re, sys

BEGIN, END = '<!--pagefiles: joined view, written back by pagefiles.write-->', '<!--/pagefiles-->'
# the attribute order each page's scripts (and the tools' regular expressions) use
ATTRS = {'state': 'type="application/json" id="state"'}


def _manifest(path):
    d = os.path.dirname(os.path.abspath(path))
    m = os.path.join(d, 'js', 'manifest.json')
    if os.path.basename(path) != 'index.html' or not os.path.exists(m):
        return None, d
    return json.load(open(m, encoding='utf8')), d


# data files keep '<' as is; inside the joined HTML it is written \u003c (as the tools write it),
# so no '</script>' in a note can end the block early
_UNESC = re.compile(r'(?<!\\)((?:\\\\)*)\\u003c', re.I)


def _tag(i):
    return '<script %s>' % ATTRS.get(i, 'id="%s" type="application/json"' % i)


def read(path):
    M, d = _manifest(path)
    html = open(path, encoding='utf8').read()
    if M is None:
        return html
    data = ''.join('%s%s</script>\n' % (_tag(i), open(os.path.join(d, f), encoding='utf8').read().rstrip('\n').replace('<', '\\u003c'))
                   for i, f in M.get('data', {}).items())
    css = ''.join(open(os.path.join(d, h), encoding='utf8').read()
                  for h in re.findall(r'<link rel="stylesheet" href="(css/[^"]+)">', html))
    js = ''.join(open(os.path.join(d, p), encoding='utf8').read() for p in M['parts'])
    block = '%s\n%s<style>%s</style>\n<script>%s</script>\n%s\n' % (BEGIN, data, css, js, END)
    i = html.rindex('</body>')
    return html[:i] + block + html[i:]


def write(path, text):
    M, d = _manifest(path)
    if M is None:
        open(path, 'w', encoding='utf8').write(text)
        return
    a, b = text.index(BEGIN), text.index(END) + len(END) + 1
    block = text[a:b]
    for i, f in M.get('data', {}).items():
        m = re.search(r'<script (?:id="%s" type="application/json"|type="application/json" id="%s")>(.*?)</script>' % (re.escape(i), re.escape(i)), block, re.S)
        if not m:
            raise SystemExit('pagefiles: the data block %r is missing from the text written for %s' % (i, path))
        out = os.path.join(d, f)
        new = _UNESC.sub(lambda x: x.group(1) + '<', m.group(1)) + '\n'
        if not os.path.exists(out) or open(out, encoding='utf8').read() != new:
            open(out, 'w', encoding='utf8').write(new)
    # a data block a tool added outside the joined view (changes.py inserts page-changes
    # before files-data, which is inside it) would be lost here, so refuse instead
    rest = text[:a] + text[b:]
    for i in M.get('data', {}):
        if re.search(r'<script [^>]*id="%s"' % re.escape(i), rest):
            raise SystemExit('pagefiles: %r was written outside the data block of %s' % (i, path))
    if open(path, encoding='utf8').read() != rest:
        open(path, 'w', encoding='utf8').write(rest)


if __name__ == '__main__':
    if len(sys.argv) == 3 and sys.argv[1] == 'cat':
        sys.stdout.write(read(sys.argv[2]))
    else:
        raise SystemExit(__doc__)
