/* Pre-push check worker: hosts Pyodide, the repository tree and checker.py. */
const BASE_URL = self.location.href.replace(/[^/]*$/, '');
const checked = new Map();   // finished checks by tree and options, for this worker's life
let py = null, ready = null, dbBytes = null, ordoKey = null;
const post = (m) => self.postMessage(m);

/* Archives ship as base64 text (the host serves no .zip/.whl); decode them in place of the network fetch. */
const PACKED = ['python_stdlib.zip', 'sqlite3-1.0.0.zip', 'PyYAML-6.0.1-cp312-cp312-pyodide_2024_0_wasm32.whl',
  'python_dateutil-2.9.0.post0-py2.py3-none-any.whl', 'six-1.16.0-py2.py3-none-any.whl', 'pyflakes-3.2.0-py2.py3-none-any.whl'];
const realFetch = self.fetch.bind(self);
function b64bytes(t) {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(t);   // several times faster where the browser has it
  const bin = atob(t.replace(/\s+/g, '')); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u;
}
/* Each archive is asked for once, all together when the worker starts, instead of one after another. */
const fetching = new Map();
const once = (key, get) => { if (!fetching.has(key)) fetching.set(key, get()); return fetching.get(key) };
const packed = (name) => once(name, () => fetchPacked(name));
async function fetchPacked(name) {
  const r = await realFetch(BASE_URL + 'pkg/' + name + '.b64.txt');
  if (!r.ok) throw new Error('Could not load ' + name + ' (' + r.status + ')');
  return b64bytes(await r.text());
}
self.fetch = async (input, init) => {
  const url = typeof input === 'string' ? input : (input && input.url) || String(input);
  const name = url.split('?')[0].split('/').pop();
  if (PACKED.includes(name)) return new Response(await packed(name), { status: 200, headers: { 'Content-Type': 'application/octet-stream' } });
  return realFetch(input, init);
};

/* Kept between visits in this browser's Cache Storage: Python's memory just after it started (a start
   from it takes about a fifth of the time), and databases already built from data/*.yaml. Both are only
   shortcuts: when one is missing, refused or unreadable, the slow way runs. Change the name when the
   files in py/ change; other versions are deleted. */
const KEEP = 'ordo-python-0.26.4-r1';
const keep = (async () => {
  try {
    for (const n of await caches.keys()) if (n.startsWith('ordo-python-') && n !== KEEP) await caches.delete(n);
    return await caches.open(KEEP);
  } catch (e) { return null }
})();
async function keptGet(name) { try { const c = await keep, r = c && await c.match(BASE_URL + '__kept/' + name); return r ? new Uint8Array(await r.arrayBuffer()) : null } catch (e) { return null } }
async function keptPut(name, bytes) { try { const c = await keep; if (c) await c.put(BASE_URL + '__kept/' + name, new Response(bytes)) } catch (e) { /* full or refused: only a shortcut is lost */ } }
async function keptDrop(name) { try { const c = await keep; if (c) await c.delete(BASE_URL + '__kept/' + name) } catch (e) {} }

async function startPython() {
  const base = { indexURL: BASE_URL, stdout: () => {}, stderr: () => {} };
  const snap = await keptGet('memory');
  if (snap) {
    try { return await self.loadPyodide(Object.assign({ _loadSnapshot: snap }, base)) }
    catch (e) { await keptDrop('memory') }
  }
  try {
    const p = await self.loadPyodide(Object.assign({ _makeSnapshot: true }, base));
    keptPut('memory', p.makeMemorySnapshot());
    return p;
  } catch (e) { return self.loadPyodide(base) }
}

/* databases built from the YAML, by the key of the data they came from; the newest three are kept */
const dbPath = (key) => '/dbcache/' + key + '.sqlite3';
const dbKnown = new Set();
async function dbFetch(key) {
  if (!key || dbKnown.has(key)) return;
  const b = await keptGet('db-' + key);
  if (b) { py.FS.mkdirTree('/dbcache'); py.FS.writeFile(dbPath(key), b); dbKnown.add(key) }
}
async function dbStore(key) {
  if (!key || dbKnown.has(key) || !py.FS.analyzePath(dbPath(key)).exists) return;
  dbKnown.add(key);
  await keptPut('db-' + key, py.FS.readFile(dbPath(key)));
  try { const c = await keep, old = (await c.keys()).filter(r => r.url.includes('/__kept/db-')); for (const r of old.slice(0, -3)) await c.delete(r) } catch (e) {}
}

async function init() {
  post({ type: 'progress', msg: 'Starting Python' });
  PACKED.filter(n => n !== 'python_stdlib.zip').forEach(n => packed(n).catch(() => {}));
  const text = (name) => once(name, () => realFetch(BASE_URL + name).then(r => { if (!r.ok) throw new Error(name + ' ' + r.status); return r.text() }));
  text('checker.txt').catch(() => {}); text('ordotools-db.b64.txt').catch(() => {});
  importScripts(BASE_URL + 'pyodide.js');
  py = await startPython();
  post({ type: 'progress', msg: 'Loading sqlite3, PyYAML and dateutil' });
  await py.loadPackage(['sqlite3', 'pyyaml', 'six', 'python-dateutil'], { messageCallback: () => {}, errorCallback: () => {} });
  post({ type: 'progress', msg: 'Loading pyflakes and the checker' });
  const [wheel, checker, db] = await Promise.all([
    packed('pyflakes-3.2.0-py2.py3-none-any.whl'),
    text('checker.txt'),
    text('ordotools-db.b64.txt').catch(() => null),
  ]);
  py.unpackArchive(wheel, 'wheel', { extractDir: '/lib/python3.12/site-packages' });
  py.FS.writeFile('/checker.py', checker);
  if (db) dbBytes = b64bytes(db);
  py.runPython("import sys\nif '/' not in sys.path: sys.path.insert(0, '/')\nimport checker");
  return { python: py.runPython('import sys; sys.version.split()[0]'), pyodide: py.version, db: !!dbBytes };
}

function rmTree(dir) {
  py.runPython(`import shutil, os\nif os.path.exists(${JSON.stringify(dir)}): shutil.rmtree(${JSON.stringify(dir)})`);
}
function writeTree(dir, files) {
  for (const [rel, text] of Object.entries(files)) {
    const full = dir + '/' + rel;
    py.FS.mkdirTree(full.slice(0, full.lastIndexOf('/')));
    py.FS.writeFile(full, text);
  }
  if (dbBytes) {
    py.FS.mkdirTree(dir + '/ordotools');
    py.FS.writeFile(dir + '/ordotools/ordotools.sqlite3', dbBytes);
  }
}
function check(dir, opts) {
  const fn = py.globals.get('checker').run_json;
  try { return JSON.parse(fn(dir, JSON.stringify(opts))) } finally { fn.destroy && fn.destroy() }
}

let last = Promise.resolve();
self.onmessage = (e) => { last = last.then(() => run(e.data)) };   // one job at a time, in order
async function run(m) {
  try {
    if (!ready) ready = init();
    const info = await ready;
    post({ type: 'start', id: m.id });
    if (m.cmd === 'init') { post({ type: 'ready', id: m.id, info }); return }
    if (m.cmd === 'ordo') {
      /* the Ordo: rebuild the database from the YAML once per tree, then run run.py */
      const dir = '/o';
      if (ordoKey !== m.key) {
        post({ type: 'progress', msg: 'Writing the code tree' });
        rmTree(dir); writeTree(dir, m.files); ordoKey = m.key;
      }
      await dbFetch(m.dataKey);
      if (m.dataKey) m.opts.db_cache = dbPath(m.dataKey);
      const built = py.FS.analyzePath(dir + '/.ordo-db-built').exists || dbKnown.has(m.dataKey);
      post({ type: 'progress', msg: built ? 'Running run.py' : 'Rebuilding the database from data/*.yaml, then running run.py' });
      const fn = py.globals.get('checker').run_ordo_json;
      let out; try { out = JSON.parse(fn(dir, JSON.stringify(m.opts))) } finally { fn.destroy && fn.destroy() }
      post({ type: 'result', id: m.id, info, out });
      dbStore(m.dataKey);
      return;
    }
    if (m.cmd === 'check') {
      const out = {};
      for (const tree of m.trees) {
        post({ type: 'progress', msg: 'Checking the ' + tree.label + ' tree' });
        const dir = '/w/' + tree.name;
        /* the original code does not change while you draft: its last result for the same files and options stands */
        const memo = tree.key && tree.key + '|' + JSON.stringify(m.opts);
        if (memo && !tree.fresh && checked.has(memo)) { out[tree.name] = checked.get(memo); continue }
        await dbFetch(tree.dataKey);
        rmTree(dir);
        writeTree(dir, tree.files);
        const t = performance.now();
        out[tree.name] = check(dir, Object.assign({}, m.opts, tree.dataKey ? { db_cache: dbPath(tree.dataKey) } : {}));
        out[tree.name].wall = Math.round(performance.now() - t);
        if (memo) { checked.set(memo, out[tree.name]); if (checked.size > 6) checked.delete(checked.keys().next().value) }
      }
      post({ type: 'result', id: m.id, info, out });
      for (const tree of m.trees) dbStore(tree.dataKey);
    }
  } catch (err) {
    ready = ready && py ? ready : null;
    post({ type: 'error', id: m.id, msg: String(err && err.message || err).slice(0, 2000) });
  }
}
