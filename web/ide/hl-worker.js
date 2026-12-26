/* Colours a large file away from the page, and cuts the result into blocks of whole lines.
   A colour that runs over a cut (a long string or comment) is closed and opened again, so every block stands alone. */
let ready = false;
self.onmessage = (e) => {
  const m = e.data;
  if (m.lib !== undefined) { try { importScripts(m.lib); ready = !!self.hljs } catch (err) { ready = false } return }
  let blocks = null;
  if (ready) {
    try {
      const html = hljs.highlight(m.code, { language: hljs.getLanguage(m.lang) ? m.lang : 'plaintext', ignoreIllegals: true }).value;
      const lines = html.split('\n'), open = [], re = /<span[^>]*>|<\/span>/g;
      blocks = [];
      for (let i = 0; i < lines.length; i += m.size) {
        const part = lines.slice(i, i + m.size).join('\n') + (i + m.size < lines.length ? '\n' : ''), before = open.join('');
        for (const t of part.match(re) || []) t === '</span>' ? open.pop() : open.push(t);
        blocks.push(before + part + '</span>'.repeat(open.length));
      }
    } catch (err) { blocks = null }
  }
  self.postMessage({ id: m.id, blocks });
};
