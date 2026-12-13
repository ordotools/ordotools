/* Pre-push check worker: hosts Pyodide, the repository tree and checker.py. */
const BASE_URL = self.location.href.replace(/[^/]*$/, '');
let py = null, ready = null, dbBytes = null, ordoKey = null;
const post = (m) => self.postMessage(m);

/* Archives ship as base64 text (the host serves no .zip/.whl); decode them in place of the network fetch. */
const PACKED = ['python_stdlib.zip', 'sqlite3-1.0.0.zip', 'PyYAML-6.0.1-cp312-cp312-pyodide_2024_0_wasm32.whl',
  'python_dateutil-2.9.0.post0-py2.py3-none-any.whl', 'six-1.16.0-py2.py3-none-any.whl', 'pyflakes-3.2.0-py2.py3-none-any.whl'];
const realFetch = self.fetch.bind(self);
function b64bytes(t) { const bin = atob(t.replace(/\s+/g, '')); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u }
async function packed(name) {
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

async function init() {
  post({ type: 'progress', msg: 'Loading the Python runtime' });
  importScripts(BASE_URL + 'pyodide.js');
  py = await self.loadPyodide({ indexURL: BASE_URL, stdout: () => {}, stderr: () => {} });
  post({ type: 'progress', msg: 'Loading sqlite3, PyYAML and dateutil' });
  await py.loadPackage(['sqlite3', 'pyyaml', 'six', 'python-dateutil'], { messageCallback: () => {}, errorCallback: () => {} });
  post({ type: 'progress', msg: 'Loading pyflakes and the checker' });
  const [wheel, checker, db] = await Promise.all([
    packed('pyflakes-3.2.0-py2.py3-none-any.whl'),
    fetch(BASE_URL + 'checker.txt').then(r => { if (!r.ok) throw new Error('checker ' + r.status); return r.text() }),
    fetch(BASE_URL + 'ordotools-db.b64.txt').then(r => r.ok ? r.text() : null).catch(() => null),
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

self.onmessage = async (e) => {
  const m = e.data;
  try {
    if (!ready) ready = init();
    const info = await ready;
    if (m.cmd === 'init') { post({ type: 'ready', id: m.id, info }); return }
    if (m.cmd === 'ordo') {
      /* the Ordo: rebuild the database from the YAML once per tree, then run run.py */
      const dir = '/o';
      if (ordoKey !== m.key) {
        post({ type: 'progress', msg: 'Writing the code tree' });
        rmTree(dir); writeTree(dir, m.files); ordoKey = m.key;
      }
      post({ type: 'progress', msg: py.FS.analyzePath(dir + '/.ordo-db-built').exists ? 'Running run.py' : 'Rebuilding the database from data/*.yaml, then running run.py' });
      const fn = py.globals.get('checker').run_ordo_json;
      let out; try { out = JSON.parse(fn(dir, JSON.stringify(m.opts))) } finally { fn.destroy && fn.destroy() }
      post({ type: 'result', id: m.id, info, out });
      return;
    }
    if (m.cmd === 'check') {
      const out = {};
      for (const tree of m.trees) {
        post({ type: 'progress', msg: 'Checking the ' + tree.label + ' tree' });
        const dir = '/w/' + tree.name;
        rmTree(dir);
        writeTree(dir, tree.files);
        const t = performance.now();
        out[tree.name] = check(dir, Object.assign({}, m.opts, tree.dataKey ? { db_cache: '/dbcache/' + tree.dataKey + '.sqlite3' } : {}));
        out[tree.name].wall = Math.round(performance.now() - t);
      }
      post({ type: 'result', id: m.id, info, out });
    }
  } catch (err) {
    ready = ready && py ? ready : null;
    post({ type: 'error', id: m.id, msg: String(err && err.message || err).slice(0, 2000) });
  }
};
