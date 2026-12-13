/* window.ordo: the services the Master IDE and the Project Dashboard use, in place of the
 * ones claude.ai gave them. `await ordo.use(name)` returns one of:
 *
 *   db         shared documents and collections (Firestore-like: doc/collection, get, set,
 *              update, delete, add, onSnapshot, orderBy/limit), live across everyone's pages
 *   user       who is signed in: id(), me(), isOwner(), canEdit(), profiles(ids)
 *   downloads  save({filename, data}) hands the viewer a file
 *   assets     upload(file) / delete(id) for files kept with the page (the documentation watermark)
 *   jobs       run('sync' | 'push', body): GitHub sync and push, run by the server
 *   state      save(name, object): writes a page's data file (the dashboard's data/state.json)
 *
 * With the server (web/server/server.py) everything is shared and kept on the server. On a
 * static host (or without the server) the page still works: the database lives in this browser
 * (shared between its tabs), and jobs / state report {code: 'unavailable'}.
 *
 * Identity: the server reads it from a trusted sign-in proxy when one is configured; otherwise
 * each browser gives a name once with ?as=Your%20Name (kept in this browser). A server started
 * with ORDO_TOKEN needs ?token=... once, kept the same way.
 */
(function () {
  'use strict';
  var LS = { name: 'ordo.name', token: 'ordo.token', db: 'ordo.db.v1' };
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  (function fromQuery() {
    try {
      var q = new URLSearchParams(location.search), changed = false;
      if (q.get('as')) { lsSet(LS.name, q.get('as').slice(0, 80)); q.delete('as'); changed = true; }
      if (q.get('token')) { lsSet(LS.token, q.get('token')); q.delete('token'); changed = true; }
      if (changed) history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash);
    } catch (e) {}
  })();
  var apiRoot = new URL('../api/', document.currentScript ? document.currentScript.src : location.href).href;
  var clone = function (x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); };
  var err = function (code, message) { var e = new Error(message || code); e.code = code; return e; };
  var slug = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'editor'; };

  function headers(extra) {
    var h = Object.assign({ 'Content-Type': 'application/json' }, extra || {});
    var n = lsGet(LS.name), t = lsGet(LS.token);
    if (n) h['X-Ordo-Name'] = encodeURIComponent(n);
    if (t) h['X-Ordo-Token'] = t;
    return h;
  }
  async function api(method, path, body, raw) {
    var r = await fetch(apiRoot + path, { method: method, headers: raw ? headers({ 'Content-Type': raw.type || 'application/octet-stream' }) : headers(), body: raw ? raw : body === undefined ? undefined : JSON.stringify(body), cache: 'no-store' });
    var j = null; try { j = await r.json(); } catch (e) {}
    if (!r.ok) throw err((j && j.code) || (r.status === 403 ? 'not_writer' : r.status === 401 ? 'not_signed_in' : 'server_error'), j && j.message);
    return j;
  }

  /* ---------- backends: the server, or this browser ---------- */
  function serverBackend() {
    var listeners = new Set(), es = null;
    function connect() {
      if (es) return;
      var t = lsGet(LS.token);
      es = new EventSource(apiRoot + 'db/events' + (t ? '?token=' + encodeURIComponent(t) : ''));
      es.onmessage = function (ev) { var c; try { c = JSON.parse(ev.data); } catch (e) { return; } listeners.forEach(function (f) { f(c); }); };
      es.onerror = function () { /* the browser reconnects by itself; refresh everything when it does */ };
      es.onopen = function () { listeners.forEach(function (f) { f({ path: '*', coll: '*' }); }); };
    }
    var q = function (o) { return Object.keys(o).filter(function (k) { return o[k] !== undefined; }).map(function (k) { return k + '=' + encodeURIComponent(o[k]); }).join('&'); };
    return {
      getDoc: function (p) { return api('GET', 'db/doc?' + q({ path: p })).then(function (j) { return j.exists ? j.data : null; }); },
      setDoc: function (p, d, merge) { return api('PUT', 'db/doc?' + q({ path: p }), { data: d, merge: !!merge }); },
      updateDoc: function (p, d) { return api('PATCH', 'db/doc?' + q({ path: p }), { data: d }); },
      deleteDoc: function (p) { return api('DELETE', 'db/doc?' + q({ path: p })); },
      list: function (c, o) { return api('GET', 'db/col?' + q({ path: c, order: o.order, dir: o.dir, limit: o.limit })).then(function (j) { return j.docs; }); },
      addDoc: function (c, d) { return api('POST', 'db/col?' + q({ path: c }), { data: d }).then(function (j) { return j.id; }); },
      subscribe: function (f) { listeners.add(f); connect(); return function () { listeners.delete(f); }; },
    };
  }
  function localBackend() {
    var listeners = new Set(), bc = null;
    try { bc = new BroadcastChannel('ordo-db'); bc.onmessage = function (ev) { listeners.forEach(function (f) { f(ev.data); }); }; } catch (e) {}
    function load() { try { return JSON.parse(lsGet(LS.db) || '{}'); } catch (e) { return {}; } }
    function store(all) { if (!lsSet(LS.db, JSON.stringify(all))) throw err('storage_full', 'This browser could not save the change.'); }
    function changed(p) { var c = { path: p, coll: p.split('/').slice(0, -1).join('/') }; Promise.resolve().then(function () { listeners.forEach(function (f) { f(c); }); }); if (bc) bc.postMessage(c); }
    return {
      getDoc: async function (p) { var a = load(); return a[p] ? clone(a[p].data) : null; },
      setDoc: async function (p, d, merge) { var a = load(); a[p] = { data: merge && a[p] ? Object.assign({}, a[p].data, clone(d)) : clone(d), at: Date.now() }; store(a); changed(p); },
      updateDoc: async function (p, d) { var a = load(); if (!a[p]) throw err('not_found', 'No document at ' + p); a[p] = { data: Object.assign({}, a[p].data, clone(d)), at: Date.now() }; store(a); changed(p); },
      deleteDoc: async function (p) { var a = load(); delete a[p]; store(a); changed(p); },
      list: async function (c, o) {
        var a = load(), pre = c + '/', out = [];
        Object.keys(a).forEach(function (p) { if (p.indexOf(pre) === 0 && p.slice(pre.length).indexOf('/') < 0) out.push({ id: p.slice(pre.length), data: clone(a[p].data) }); });
        if (o.order) out.sort(function (x, y) { var u = (x.data || {})[o.order], v = (y.data || {})[o.order]; return (u > v ? 1 : u < v ? -1 : 0) * (o.dir === 'desc' ? -1 : 1); });
        return o.limit ? out.slice(0, o.limit) : out;
      },
      addDoc: async function (c, d) { var id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8); await this.setDoc(c + '/' + id, d); return id; },
      subscribe: function (f) { listeners.add(f); return function () { listeners.delete(f); }; },
    };
  }

  /* ---------- the Firestore-like surface the pages use ---------- */
  function DocSnap(id, data) { this.id = id; this.exists = data !== null && data !== undefined; this._d = data; }
  DocSnap.prototype.data = function () { return this.exists ? clone(this._d) : undefined; };
  function QuerySnap(docs) { this.docs = docs; this.size = docs.length; this.empty = !docs.length; }
  QuerySnap.prototype.forEach = function (f) { this.docs.forEach(f); };
  function makeDb(B) {
    function docRef(path) {
      var id = path.split('/').pop(), coll = path.split('/').slice(0, -1).join('/');
      return {
        id: id, path: path,
        get: function () { return B.getDoc(path).then(function (d) { return new DocSnap(id, d); }); },
        set: function (d, o) { return B.setDoc(path, d, o && o.merge); },
        update: function (d) { return B.updateDoc(path, d); },
        delete: function () { return B.deleteDoc(path); },
        onSnapshot: function (next, error) {
          var live = true, run = function () { B.getDoc(path).then(function (d) { if (live) next(new DocSnap(id, d)); }, function (e) { if (live && error) error(e); }); };
          var off = B.subscribe(function (c) { if (c.path === '*' || c.path === path) run(); });
          run(); return function () { live = false; off(); };
        },
        _coll: coll,
      };
    }
    function query(path, o) {
      return {
        orderBy: function (f, dir) { return query(path, Object.assign({}, o, { order: f, dir: dir || 'asc' })); },
        limit: function (n) { return query(path, Object.assign({}, o, { limit: n })); },
        doc: function (id) { return docRef(path + '/' + (id || (Date.now().toString(36) + Math.random().toString(36).slice(2, 8)))); },
        add: function (d) { return B.addDoc(path, d).then(function (id) { return docRef(path + '/' + id); }); },
        get: function () { return B.list(path, o).then(function (ds) { return new QuerySnap(ds.map(function (x) { return new DocSnap(x.id, x.data); })); }); },
        onSnapshot: function (next, error) {
          var live = true, timer = null, run = function () { B.list(path, o).then(function (ds) { if (live) next(new QuerySnap(ds.map(function (x) { return new DocSnap(x.id, x.data); }))); }, function (e) { if (live && error) error(e); }); };
          var off = B.subscribe(function (c) { if (c.coll === '*' || c.coll === path) { clearTimeout(timer); timer = setTimeout(run, 30); } });
          run(); return function () { live = false; off(); };
        },
      };
    }
    return { doc: docRef, collection: function (p) { return query(p, {}); } };
  }

  /* ---------- the rest ---------- */
  function downloads() {
    return { save: async function (o) {
      var blob = o.data instanceof Blob ? o.data : new Blob([o.data == null ? '' : o.data], { type: o.type || 'application/octet-stream' });
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = o.filename || 'download';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
      return { ok: true };
    } };
  }
  function localUser() {
    var name = lsGet(LS.name) || 'Editor', id = 'local:' + slug(name);
    return { id: async function () { return id; }, me: async function () { return { id: id, name: name }; }, isOwner: async function () { return true; }, canEdit: async function () { return true; },
      profiles: async function (ids) { var o = {}; ids.forEach(function (i) { o[i] = { name: i === id ? name : i.replace(/^[a-z]+:/, ''), isMe: i === id }; }); return o; } };
  }
  function serverUser() {
    var meP = null; var me = function () { return meP || (meP = api('GET', 'me')); };
    return { id: async function () { return (await me()).id; }, me: async function () { var m = await me(); return { id: m.id, name: m.name }; },
      isOwner: async function () { return !!(await me()).owner; }, canEdit: async function () { return !!(await me()).editor; },
      profiles: async function (ids) { var j = await api('GET', 'profiles?ids=' + encodeURIComponent(ids.join(','))), m = await me(), o = {}; ids.forEach(function (i) { o[i] = { name: (j[i] && j[i].name) || '', isMe: i === m.id }; }); return o; } };
  }
  function assets(server) {
    return {
      upload: async function (file) {
        if (server) { var j = await api('POST', 'assets?name=' + encodeURIComponent(file.name || 'file'), undefined, file); return { asset_id: j.asset_id, url: new URL(j.url, apiRoot).href }; }
        var url = await new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = rej; r.readAsDataURL(file); });
        return { asset_id: 'local-' + Date.now().toString(36), url: url };
      },
      delete: async function (id) { if (server && !/^local-/.test(id)) await api('DELETE', 'assets/' + encodeURIComponent(id)); },
    };
  }

  var modeP = (async function () {
    try {
      var ctl = new AbortController(), t = setTimeout(function () { ctl.abort(); }, 2500);
      var r = await fetch(apiRoot + 'health', { headers: headers(), signal: ctl.signal, cache: 'no-store' }); clearTimeout(t);
      if (!r.ok) return 'local';
      var j = await r.json(); return j && j.ok ? 'server' : 'local';
    } catch (e) { return 'local'; }
  })();
  var caps = {};
  window.ordo = {
    ready: modeP,
    mode: function () { return modeP; },
    use: function (name) {
      /* one instance per capability per page (cache the promise: a page asks for db from many
         places at once, and each server db holds an event stream, which browsers limit) */
      return caps[name] || (caps[name] = make(name));
    },
  };
  async function make(name) {
      var server = (await modeP) === 'server';
      var c = null;
      if (name === 'db') c = makeDb(server ? serverBackend() : localBackend());
      else if (name === 'user') c = server ? serverUser() : localUser();
      else if (name === 'downloads') c = downloads();
      else if (name === 'assets') c = assets(server);
      else if (name === 'jobs') c = { run: async function (kind, body) { if (!server) throw err('unavailable', 'GitHub sync and push need the server (web/server/server.py).'); return api('POST', 'jobs/' + kind, body || {}); },
        get: function (id) { return api('GET', 'jobs/' + encodeURIComponent(id)); } };
      else if (name === 'state') c = { save: async function (n, obj) { if (!server) throw err('unavailable', 'Saving for everyone needs the server (web/server/server.py).'); return api('PUT', 'state/' + encodeURIComponent(n), obj); } };
      return c;
  }
})();
