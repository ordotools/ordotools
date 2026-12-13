/* Page loader for the Master IDE and the Project Dashboard.
 *
 * Each page's script is one closure split into ordered parts (js/NN-name.js); the parts
 * share variables and call each other both ways, so they must run inside one function.
 * This loader reads js/manifest.json, puts each data file into the page as
 *   <script type="application/json" id="...">   (where the scripts have always read it),
 * joins the parts in manifest order inside one function and runs them, with a source map
 * so the browser's developer tools show errors and breakpoints in the original part files.
 *
 * manifest.json: { "strict": bool, "data": { "<element id>": "data/<file>.json" }, "parts": ["js/00-....js", ...] }
 * Pages must be served over HTTP (web/server/server.py, or any static server), not opened as files.
 */
(function () {
  'use strict';
  var me = document.currentScript;
  var manifestUrl = new URL(me.getAttribute('data-manifest') || 'js/manifest.json', document.baseURI);

  function fail(msg) {
    var p = document.createElement('p');
    p.setAttribute('role', 'alert');
    p.style.cssText = 'margin:16px;padding:12px 14px;border:1px solid #b3261e;border-radius:6px;background:#fbeaea;color:#5c1410;font:14px/1.5 system-ui,sans-serif';
    p.textContent = msg;
    document.body.insertBefore(p, document.body.firstChild);
  }
  async function get(url, as) {
    var r = await fetch(url, { cache: 'no-cache' });
    if (!r.ok) throw new Error(url + ' (' + r.status + ')');
    return as === 'json' ? r.json() : r.text();
  }

  /* source map v3: one segment per generated line -> [col 0, source, line, col 0] */
  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  function vlq(n) {
    var v = n < 0 ? ((-n) << 1) | 1 : n << 1, out = '';
    do { var d = v & 31; v >>>= 5; if (v) d |= 32; out += B64[d]; } while (v);
    return out;
  }
  function sourceMap(sources, lineMap) {
    var lines = [], ps = 0, pl = 0;
    for (var i = 0; i < lineMap.length; i++) {
      var m = lineMap[i];
      if (!m) { lines.push(''); continue; }
      lines.push(vlq(0) + vlq(m[0] - ps) + vlq(m[1] - pl) + vlq(0));
      ps = m[0]; pl = m[1];
    }
    return { version: 3, sources: sources, names: [], mappings: lines.join(';') };
  }

  (async function () {
    var M;
    try { M = await get(manifestUrl, 'json'); }
    catch (e) { fail('This page could not load its files (' + e.message + '). Serve the web/ folder over HTTP, for example: python3 web/server/server.py'); return; }
    var base = new URL('.', manifestUrl.href.replace(/js\/manifest\.json$/, ''));
    try {
      var data = await Promise.all(Object.keys(M.data || {}).map(function (id) {
        return get(new URL(M.data[id], base)).then(function (t) { return [id, t]; });
      }));
      data.forEach(function (d) {
        var s = document.createElement('script');
        s.type = 'application/json'; s.id = d[0]; s.textContent = d[1];
        document.body.appendChild(s);
      });
      var urls = M.parts.map(function (p) { return new URL(p, base).href; });
      var texts = await Promise.all(urls.map(function (u) { return get(u); }));
      var out = ['(function(){' + (M.strict ? '"use strict";' : '')], lineMap = [null];
      texts.forEach(function (t, i) {
        var ls = t.replace(/\n$/, '').split('\n');
        ls.forEach(function (l, j) { out.push(l); lineMap.push([i, j]); });
      });
      out.push('})();');
      lineMap.push(null);
      var map = sourceMap(urls, lineMap);
      out.push('//# sourceMappingURL=data:application/json;base64,' + btoa(unescape(encodeURIComponent(JSON.stringify(map)))));
      var blob = new Blob([out.join('\n')], { type: 'text/javascript' });
      var s = document.createElement('script');
      s.src = URL.createObjectURL(blob);
      s.onerror = function () { fail('The page script could not start.'); };
      document.body.appendChild(s);
    } catch (e) { fail('This page could not load its files (' + e.message + ').'); }
  })();
})();
