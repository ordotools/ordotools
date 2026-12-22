#!/usr/bin/env python3
"""Serve the Master IDE and the Project Dashboard, with the services they used on claude.ai.

    python3 web/server/server.py                 # http://127.0.0.1:8765/
    ORDO_OWNER=Daniel python3 web/server/server.py --port 8000

Standard library only. It serves the web/ folder and answers the calls of web/shared/runtime.js:

  GET  /api/health                         {"ok": true}
  GET  /api/me                             who is asking: {id, name, owner, editor}
  GET  /api/profiles?ids=a,b               {id: {name}}
  GET  /api/db/doc?path=a/b                {exists, data}
  PUT  /api/db/doc?path=a/b                {data, merge}      (editors)
  PATCH /api/db/doc?path=a/b               {data}             (editors)
  DELETE /api/db/doc?path=a/b                                 (editors)
  GET  /api/db/col?path=a&order=f&dir=desc&limit=n            {docs: [{id, data}]}
  POST /api/db/col?path=a                  {data} -> {id}     (editors)
  GET  /api/db/events                      server-sent events, one {path, coll} per change
  POST /api/assets?name=f                  the file as the body -> {asset_id, url}  (editors)
  GET  /api/assets/<id>   DELETE /api/assets/<id>
  PUT  /api/state/dashboard                the dashboard's plan -> web/dashboard/data/state.json (editors)
  POST /api/jobs/sync                      fetch GitHub, merge master, refresh the pages (editors)
  POST /api/jobs/push {at}                 run push/request through web/ide/tools/push.py (editors)
  GET  /api/jobs/<id>                      a job's status and log tail

Who is asking:
  * ORDO_TRUST_PROXY=1: the user name in the header ORDO_PROXY_HEADER (default X-Forwarded-User),
    set by a sign-in proxy in front of this server. Use it whenever the server is reachable by others.
  * otherwise: the name the browser gives once with ?as=Your%20Name (header X-Ordo-Name). This is
    a label, not a sign-in: anyone can type any name. Fine on 127.0.0.1 or a trusted network.
  ORDO_EDITORS  comma-separated names allowed to change things; "*" (default) = everyone with a name
  ORDO_OWNER    comma-separated names shown as owners
  ORDO_TOKEN    if set, every /api call needs it (?token=... once in the browser, header X-Ordo-Token)

Jobs:
  ORDO_PUSH_REPO  a clone of ordotools with push rights, used by push jobs (default web/server/var/push-clone,
                  cloned from this checkout's "origin" on first use). The served checkout never changes branch.
  ORDO_SYNC_PUSH  1 = after a sync, push this branch's new commit to origin (default: commit locally only)
  ORDO_PUSH_SLUG  GitHub owner/repo for links and pull requests (default ordotools/ordotools)

Everything the server keeps (documents, assets, job logs, the push clone) is in web/server/var/.
"""
import argparse, gzip, io, json, os, queue, re, secrets, shutil, sqlite3, subprocess, sys, tempfile, threading, time, traceback
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, quote, unquote, urlsplit

HERE = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.dirname(HERE)
REPO = os.path.dirname(WEB)
VAR = os.environ.get('ORDO_VAR') or os.path.join(HERE, 'var')
env = os.environ.get
SPLIT = lambda v: [x.strip() for x in (v or '').split(',') if x.strip()]
EDITORS, OWNERS = SPLIT(env('ORDO_EDITORS', '*')), SPLIT(env('ORDO_OWNER'))
TOKEN, TRUST_PROXY = env('ORDO_TOKEN') or '', env('ORDO_TRUST_PROXY') == '1'
PROXY_HEADER = env('ORDO_PROXY_HEADER', 'X-Forwarded-User')
MAX_BODY, MAX_ASSET = 8 << 20, 25 << 20
STATE_FILES = {'dashboard': os.path.join(WEB, 'dashboard', 'data', 'state.json')}
COMPRESS = {'html', 'css', 'js', 'json', 'md', 'txt', 'svg', 'yaml', 'py', 'map'}
_GZ = {}
_GZ_LOCK = threading.Lock()


def gz_cache(fs, key):
    """The gzipped bytes of a file, kept until the file changes (key: mtime and size). A file that
    changed while it was read (a sync rewriting web/) is served but not cached."""
    with _GZ_LOCK:
        hit = _GZ.get(fs)
        if hit and hit[0] == key:
            return hit[1]
    raw = open(fs, 'rb').read()
    data = gzip.compress(raw, compresslevel=6, mtime=0)
    st = os.stat(fs)
    if (st.st_mtime_ns, st.st_size) == key and len(raw) == key[1]:
        with _GZ_LOCK:
            _GZ[fs] = (key, data)
    return data


def accepts_gzip(header):
    """True when Accept-Encoding allows gzip (gzip;q=0 refuses it)."""
    for part in (header or '').split(','):
        bits = [b.strip() for b in part.split(';')]
        if bits[0].lower() in ('gzip', '*'):
            q = next((b[2:] for b in bits[1:] if b.lower().startswith('q=')), '1')
            try:
                return float(q) > 0
            except ValueError:
                return True
    return False


PATH_RE = re.compile(r'^[^/\x00-\x1f]{1,200}(/[^/\x00-\x1f]{1,200})*$')   # ids like 2026-12-13_name:daniel


def now_ms():
    return int(time.time() * 1000)


def slug(s):
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-') or 'editor'


# ---------------------------------------------------------------- documents
class Store:
    """Documents at slash paths (collection/doc[/collection/doc...]) as JSON, in SQLite."""

    def __init__(self, path):
        self.lock = threading.Lock()
        self.db = sqlite3.connect(path, check_same_thread=False)
        self.db.execute('pragma journal_mode=wal')
        self.db.execute('create table if not exists docs(path text primary key, coll text not null, id text not null, data text not null, updated integer not null)')
        self.db.execute('create index if not exists docs_coll on docs(coll)')
        self.db.execute('create table if not exists users(id text primary key, name text not null, seen integer not null)')
        self.db.commit()
        self.listeners = set()

    @staticmethod
    def split(path):
        if not PATH_RE.match(path or '') or path.count('/') % 2 != 1:
            raise ApiError(400, 'bad_path', 'A document path has an even number of parts: collection/doc.')
        coll, _, i = path.rpartition('/')
        return coll, i

    def get(self, path):
        self.split(path)
        r = self.db.execute('select data from docs where path=?', (path,)).fetchone()
        return json.loads(r[0]) if r else None

    def put(self, path, data, merge=False, must_exist=False):
        coll, i = self.split(path)
        if not isinstance(data, dict):
            raise ApiError(400, 'bad_data', 'A document is a JSON object.')
        with self.lock:
            cur = self.get(path)
            if must_exist and cur is None:
                raise ApiError(404, 'not_found', 'No document at ' + path)
            new = dict(cur or {}, **data) if (merge or must_exist) and cur else data
            self.db.execute('insert or replace into docs values(?,?,?,?,?)', (path, coll, i, json.dumps(new, ensure_ascii=False), now_ms()))
            self.db.commit()
        self.emit(path, coll)
        return new

    def delete(self, path):
        coll, _ = self.split(path)
        with self.lock:
            self.db.execute('delete from docs where path=?', (path,))
            self.db.commit()
        self.emit(path, coll)

    def list(self, coll, order=None, desc=False, limit=None):
        if not PATH_RE.match(coll or '') or coll.count('/') % 2:
            raise ApiError(400, 'bad_path', 'A collection path has an odd number of parts.')
        rows = [{'id': i, 'data': json.loads(d)} for i, d in self.db.execute('select id, data from docs where coll=?', (coll,))]
        if order:
            have = [r for r in rows if r['data'].get(order) is not None]
            have.sort(key=lambda r: (isinstance(r['data'][order], str), r['data'][order] if isinstance(r['data'][order], (int, float, str)) else json.dumps(r['data'][order])), reverse=desc)
            rows = have   # as Firestore: orderBy leaves out documents without the field
        return rows[:limit] if limit else rows

    def add(self, coll, data):
        i = secrets.token_hex(10)
        self.put(coll + '/' + i, data)
        return i

    def emit(self, path, coll):
        msg = json.dumps({'path': path, 'coll': coll})
        for q in list(self.listeners):
            try:
                q.put_nowait(msg)
            except queue.Full:
                pass

    def seen(self, uid, name):
        with self.lock:
            self.db.execute('insert or replace into users values(?,?,?)', (uid, name, now_ms()))
            self.db.commit()

    def names(self, ids):
        out = {}
        for i in ids:
            r = self.db.execute('select name from users where id=?', (i,)).fetchone()
            out[i] = {'name': r[0] if r else ''}
        return out


class ApiError(Exception):
    def __init__(self, status, code, message=''):
        super().__init__(message or code)
        self.status, self.code, self.message = status, code, message or code


# ---------------------------------------------------------------- jobs
class Jobs:
    """At most one sync and one push at a time, each in its own thread, logged to var/jobs/."""

    def __init__(self, store):
        self.store, self.lock, self.running, self.info = store, threading.Lock(), {}, {}
        os.makedirs(os.path.join(VAR, 'jobs'), exist_ok=True)

    def start(self, kind, who, body):
        with self.lock:
            if kind in self.running:
                raise ApiError(409, 'busy', 'A %s is already running.' % kind)
            jid = '%s-%s' % (kind, time.strftime('%Y%m%d-%H%M%S'))
            log = os.path.join(VAR, 'jobs', jid + '.log')
            self.running[kind] = jid
            self.info[jid] = {'id': jid, 'kind': kind, 'status': 'running', 'started': now_ms(), 'log': log}
        at = now_ms()
        if kind == 'sync':
            self.store.put('sync/request', {'at': at, 'by': who['id'], 'by_name': who['name'], 'status': 'started', 'started_at': at})
            target = lambda: self.sync(jid, log, who)
        else:
            req = self.store.get('push/request')
            if not req or req.get('at') != body.get('at'):
                self.finish(kind, jid, 'failed')
                raise ApiError(409, 'stale', 'The push request changed; press Push again.')
            if not (req.get('patch') or '').strip():
                self.finish(kind, jid, 'failed')
                raise ApiError(400, 'empty', 'The push request holds no changes.')
            self.store.put('push/request', {'status': 'started', 'started_at': at, 'job': jid}, merge=True)
            target = lambda: self.push(jid, log, req)
        threading.Thread(target=self.guard, args=(kind, jid, log, target), daemon=True).start()
        return {'id': jid, 'at': at}

    def guard(self, kind, jid, log, target):
        try:
            target()
            self.finish(kind, jid, 'done')
        except Exception as e:
            with open(log, 'a', encoding='utf8') as f:
                f.write('\n' + traceback.format_exc())
            msg = str(e)[:400] or e.__class__.__name__
            if kind == 'sync':
                self.store.put('sync/request', {'status': 'failed', 'error': msg, 'finished_at': now_ms()}, merge=True)
                self.store.put('sync/state', {'checked_at': now_ms(), 'last_result': 'failed: ' + msg}, merge=True)
            else:
                self.store.put('push/request', {'status': 'failed', 'error': msg}, merge=True)
                req = self.store.get('push/request') or {}
                self.store.put('push/state', {'at': req.get('at'), 'status': 'failed', 'reason': msg, 'finished_at': now_ms(), 'by_name': req.get('by_name', '')})
            self.finish(kind, jid, 'failed')

    def finish(self, kind, jid, status):
        with self.lock:
            self.running.pop(kind, None)
            self.info[jid].update(status=status, finished=now_ms())

    def get(self, jid):
        i = self.info.get(jid)
        if not i:
            raise ApiError(404, 'not_found', 'No such job.')
        tail = ''
        try:
            tail = open(i['log'], encoding='utf8').read()[-4000:]
        except OSError:
            pass
        return dict({k: v for k, v in i.items() if k != 'log'}, log=tail)

    @staticmethod
    def run(log, args, cwd=REPO, check=True, env_extra=None):
        with open(log, 'a', encoding='utf8') as f:
            f.write('$ %s\n' % ' '.join(args))
            f.flush()
            r = subprocess.run(args, cwd=cwd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True,
                               env=dict(os.environ, **(env_extra or {})), timeout=3600)
            f.write(r.stdout)
        if check and r.returncode:
            raise RuntimeError('%s failed: %s' % (' '.join(args[:3]), (r.stdout.strip().splitlines() or ['exit %d' % r.returncode])[-1]))
        return r.stdout.strip()

    # ---- sync: fetch, merge master, refresh the pages
    def steps(self, doc, done, now):
        """L2: the real phases of a job, written to its request document as they happen."""
        self.store.put(doc, {'steps': done, 'step': now}, merge=True)

    def sync(self, jid, log, who=None):
        git = lambda *a, **k: self.run(log, ['git'] + list(a), **k)
        done = []
        def step(now):
            if getattr(step, 'cur', None): done.append(step.cur)
            step.cur = now; self.steps('sync/request', done, now)
        step('Fetching GitHub')
        branch = git('rev-parse', '--abbrev-ref', 'HEAD')
        git('fetch', 'origin')
        step('Merging master')
        if git('rev-parse', '--verify', '--quiet', 'origin/' + branch, check=False):
            git('merge', '--no-edit', 'origin/' + branch)      # what the workflow or others committed to this branch
        master = git('rev-parse', 'origin/master')
        before = git('rev-parse', 'HEAD')
        git('merge', '--no-edit', 'origin/master', '-m', 'Merge master into ' + branch)
        merged = git('rev-parse', 'HEAD') != before
        st = self.store.get('sync/state') or {}
        fresh = merged or st.get('commit') != master
        result = 'no new commits'
        if fresh:
            step('Refreshing the pages: code, notes, accuracy (a few minutes)')
            self.run(log, ['bash', 'web/update_from_master.sh'], env_extra={'ORDO_SYNC_BY': 'Sync with GitHub' + (', asked for by ' + who['name'] if who and who.get('name') else '')})
            git('add', 'web')
            if subprocess.run(['git', 'diff', '--cached', '--quiet'], cwd=REPO).returncode:
                git('-c', 'user.name=Ordotools server', '-c', 'user.email=ordotools@localhost', 'commit', '-m',
                    'Update the Master IDE and dashboard to ' + master[:7])
            if env('ORDO_SYNC_PUSH') == '1':
                step('Pushing the refreshed pages')
                git('push', 'origin', 'HEAD:' + branch)
            result = 'synced to ' + master[:7]
        subject = git('log', '-1', '--format=%s', master)
        t = now_ms()
        state = {'commit': master, 'short': master[:7], 'subject': subject, 'checked_at': t, 'last_result': result}
        state['synced_at'] = t if fresh else st.get('synced_at', t)
        self.store.put('sync/state', state)
        if getattr(step, 'cur', None): done.append(step.cur)
        self.store.put('sync/request', {'status': 'done', 'finished_at': t, 'steps': done, 'step': None}, merge=True)

    # ---- push: run the request through push.py in a separate clone
    def push_clone(self, log):
        repo = env('ORDO_PUSH_REPO') or os.path.join(VAR, 'push-clone')
        if not os.path.isdir(os.path.join(repo, '.git')):
            url = self.run(log, ['git', 'remote', 'get-url', 'origin'])
            self.run(log, ['git', 'clone', '--no-tags', url, repo], cwd=VAR)
        return repo

    def push(self, jid, log, req):
        self.store.put('push/state', {'at': req['at'], 'status': 'running', 'by_name': req.get('by_name', ''), 'started_at': now_ms(), 'files': req.get('files', [])})
        self.steps('push/request', [], 'Preparing a clean copy of the repository')
        repo = self.push_clone(log)
        self.steps('push/request', ['Preparing a clean copy of the repository'], 'Applying the drafts, rebuilding every year 1900-2100 and comparing the reference years (several minutes)')
        d = tempfile.mkdtemp(prefix='ordo-push-')
        try:
            rq, rp = os.path.join(d, 'request.json'), os.path.join(d, 'report.json')
            json.dump(req, open(rq, 'w', encoding='utf8'))
            self.run(log, [sys.executable, '-I', os.path.join(WEB, 'ide', 'tools', 'push.py'), repo, rq, '--report', rp, '--push',
                           '--slug', env('ORDO_PUSH_SLUG', 'ordotools/ordotools')], check=False)
            if not os.path.exists(rp):
                raise RuntimeError('push.py wrote no report; see the job log ' + jid)
            rep = json.load(open(rp, encoding='utf8'))
        finally:
            shutil.rmtree(d, ignore_errors=True)
        rep.update(at=req['at'], by_name=req.get('by_name', ''), finished_at=now_ms())
        self.store.put('push/state', rep)
        self.store.put('push/request', {'status': rep.get('status')}, merge=True)
        sent = rep.get('status') in ('pushed', 'pr_opened', 'branch_pushed')
        if sent:
            mark = {'status': 'pushed', 'pushed_at': now_ms(), 'pushed_short': rep.get('short', ''), 'pushed_url': rep.get('url', '')} if rep['status'] == 'pushed' else \
                   {'status': 'in_review', 'pr_number': rep.get('pr_number'), 'pr_url': rep.get('pr_url') or rep.get('compare_url', '')}
            for sid in req.get('sids', []):
                try:
                    self.store.put('suggestions/' + sid, mark, must_exist=True)
                except ApiError:
                    pass
        if rep.get('status') == 'pushed' and 'sync' not in self.running:
            try:
                self.start('sync', {'id': req.get('by', ''), 'name': req.get('by_name', '')}, {})
            except ApiError:
                pass


# ---------------------------------------------------------------- HTTP
class Handler(SimpleHTTPRequestHandler):
    server_version = 'ordotools-web/1'
    protocol_version = 'HTTP/1.1'

    def __init__(self, *a, **k):
        super().__init__(*a, directory=WEB, **k)

    def log_message(self, fmt, *args):
        if not self.path.startswith('/api/db/events'):
            sys.stderr.write('%s %s\n' % (self.log_date_time_string(), fmt % args))

    def end_headers(self):
        if not self.path.startswith('/api/'):
            self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    # static files: never the server's own data
    def send_head(self):
        p = urlsplit(self.path).path
        if p.startswith('/server/') or '/.' in p:
            self.send_error(404)
            return None
        fs = self.translate_path(self.path)
        if os.path.isdir(fs):
            fs = os.path.join(fs, 'index.html') if p.endswith('/') else fs
        if os.path.isfile(fs) and fs.rsplit('.', 1)[-1].lower() in COMPRESS:
            return self.send_text_file(fs)
        return super().send_head()

    def send_text_file(self, fs):
        """Text files go out gzipped (when the browser accepts it) with an ETag, and a 304 when unchanged.
        The IDE's data alone is 2.7 MB of JSON; gzip makes every first load several times lighter."""
        st = os.stat(fs)
        gz = accepts_gzip(self.headers.get('Accept-Encoding'))
        etag = '"%x-%x%s"' % (st.st_mtime_ns, st.st_size, '-gz' if gz else '')   # two bodies, two tags
        if etag in (self.headers.get('If-None-Match') or ''):
            self.send_response(304)
            self.send_header('ETag', etag)
            self.end_headers()
            return None
        body = gz_cache(fs, (st.st_mtime_ns, st.st_size)) if gz else open(fs, 'rb').read()
        self.send_response(200)
        self.send_header('Content-Type', self.guess_type(fs))
        self.send_header('Content-Length', str(len(body)))
        self.send_header('ETag', etag)
        self.send_header('Vary', 'Accept-Encoding')
        if gz:
            self.send_header('Content-Encoding', 'gzip')
        self.end_headers()
        return io.BytesIO(body)

    def do_GET(self):
        self.route('GET') if self.path.startswith('/api/') else super().do_GET()

    def do_HEAD(self):
        self.route('HEAD') if self.path.startswith('/api/') else super().do_HEAD()

    def do_PUT(self): self.route('PUT')
    def do_POST(self): self.route('POST')
    def do_PATCH(self): self.route('PATCH')
    def do_DELETE(self): self.route('DELETE')

    # ---- helpers
    def reply(self, status, obj=None, body=None, ctype='application/json'):
        data = body if body is not None else json.dumps(obj if obj is not None else {}, ensure_ascii=False).encode('utf8')
        self.send_response(status)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(data)

    def body(self, limit=MAX_BODY):
        self._body_read = True
        n = int(self.headers.get('Content-Length') or 0)
        if n > limit:
            raise ApiError(413, 'too_large', 'The request is too large.')
        return self.rfile.read(n) if n else b''

    def jbody(self):
        try:
            return json.loads(self.body() or b'{}')
        except ValueError:
            raise ApiError(400, 'bad_json', 'The request body is not JSON.')

    def who(self):
        if TRUST_PROXY:
            name = (self.headers.get(PROXY_HEADER) or '').strip()
            uid = 'proxy:' + slug(name) if name else ''
        else:
            name = unquote(self.headers.get('X-Ordo-Name') or '').strip()[:80]
            uid = 'name:' + slug(name) if name else ''
        editor = bool(name) and ('*' in EDITORS or name in EDITORS)
        if not name and '*' in EDITORS and not TRUST_PROXY and self.client_address[0] in ('127.0.0.1', '::1'):
            name, uid, editor = 'Editor', 'name:editor', True   # on this machine, unnamed is fine
        return {'id': uid or 'anonymous', 'name': name, 'owner': name in OWNERS, 'editor': editor}

    def need_editor(self, who):
        if not who['editor']:
            raise ApiError(403, 'not_writer' if who['name'] else 'not_signed_in',
                           'Only editors can change this.' if who['name'] else 'Give your name first: open the page with ?as=Your%20Name.')

    # ---- routes
    def route(self, method):
        self._body_read = False   # one handler serves every request of a kept-alive connection
        u = urlsplit(self.path)
        q = {k: v[-1] for k, v in parse_qs(u.query).items()}
        p = u.path[len('/api/'):]
        try:
            public = method in ('GET', 'HEAD') and re.match(r'^assets/[a-f0-9]{20}$', p)   # unguessable ids, loaded by <img> and fetch
            if TOKEN and not public and (self.headers.get('X-Ordo-Token') or q.get('token')) != TOKEN:
                raise ApiError(401, 'bad_token', 'This server needs its token: open the page once with ?token=...')
            who = self.who()
            if who['name']:
                STORE.seen(who['id'], who['name'])
            if p == 'health':
                return self.reply(200, {'ok': True})
            if p == 'me':
                return self.reply(200, who)
            if p == 'profiles':
                return self.reply(200, STORE.names(SPLIT(q.get('ids'))))
            if p == 'db/events':
                return self.events()
            if p == 'db/doc':
                path = q.get('path', '')
                if method in ('GET', 'HEAD'):
                    d = STORE.get(path)
                    return self.reply(200, {'exists': d is not None, 'data': d})
                self.need_editor(who)
                if method == 'PUT':
                    b = self.jbody(); STORE.put(path, b.get('data'), merge=bool(b.get('merge')))
                elif method == 'PATCH':
                    STORE.put(path, self.jbody().get('data'), must_exist=True)
                elif method == 'DELETE':
                    STORE.delete(path)
                else:
                    raise ApiError(405, 'method', 'Not allowed.')
                return self.reply(200, {'ok': True})
            if p == 'db/col':
                path = q.get('path', '')
                if method in ('GET', 'HEAD'):
                    lim = int(q['limit']) if q.get('limit', '').isdigit() else None
                    return self.reply(200, {'docs': STORE.list(path, q.get('order') or None, q.get('dir') == 'desc', lim)})
                if method == 'POST':
                    self.need_editor(who)
                    return self.reply(200, {'id': STORE.add(path, self.jbody().get('data'))})
            if p == 'assets' and method == 'POST':
                return self.asset_upload(who, q)
            m = re.match(r'^assets/([a-f0-9]{20})$', p)
            if m:
                return self.asset(m.group(1), method, who)
            m = re.match(r'^state/([a-z]+)$', p)
            if m and method == 'PUT':
                self.need_editor(who)
                f = STATE_FILES.get(m.group(1))
                if not f:
                    raise ApiError(404, 'not_found', 'No such page state.')
                data = self.jbody()
                if not isinstance(data, dict):
                    raise ApiError(400, 'bad_data', 'The state is a JSON object.')
                tmp = f + '.tmp'
                with open(tmp, 'w', encoding='utf8') as fh:
                    fh.write(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n')
                os.replace(tmp, f)
                return self.reply(200, {'ok': True})
            m = re.match(r'^jobs/(sync|push)$', p)
            if m and method == 'POST':
                self.need_editor(who)
                return self.reply(202, JOBS.start(m.group(1), who, self.jbody()))
            m = re.match(r'^jobs/([a-z]+-[0-9-]+)$', p)
            if m and method in ('GET', 'HEAD'):
                return self.reply(200, JOBS.get(m.group(1)))
            raise ApiError(404, 'not_found', 'No such call.')
        except ApiError as e:
            # a refused request may leave its body unread; it would be taken for the next request on
            # this kept-alive connection, so close the connection after the reply
            if not getattr(self, '_body_read', False) and int(self.headers.get('Content-Length') or 0):
                self.close_connection = True
            self.reply(e.status, {'code': e.code, 'message': e.message})
        except (BrokenPipeError, ConnectionResetError):
            pass
        except Exception as e:
            traceback.print_exc()
            self.reply(500, {'code': 'server_error', 'message': str(e)[:300]})

    def events(self):
        q = queue.Queue(maxsize=500)
        STORE.listeners.add(q)
        self.send_response(200)
        self.send_header('Content-Type', 'text/event-stream')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Connection', 'keep-alive')
        self.end_headers()
        self.close_connection = True
        try:
            self.wfile.write(b'retry: 3000\n\n'); self.wfile.flush()
            while True:
                try:
                    msg = q.get(timeout=20)
                    self.wfile.write(('data: %s\n\n' % msg).encode('utf8'))
                except queue.Empty:
                    self.wfile.write(b': keep-alive\n\n')
                self.wfile.flush()
        except (BrokenPipeError, ConnectionResetError, OSError):
            pass
        finally:
            STORE.listeners.discard(q)

    def asset_upload(self, who, q):
        self.need_editor(who)
        data = self.body(MAX_ASSET)
        name = re.sub(r'[^A-Za-z0-9_.\-]', '_', q.get('name') or 'file')[-80:]
        aid = secrets.token_hex(10)
        d = os.path.join(VAR, 'assets')
        os.makedirs(d, exist_ok=True)
        open(os.path.join(d, aid), 'wb').write(data)
        json.dump({'name': name, 'type': self.headers.get('Content-Type') or 'application/octet-stream', 'by': who['id'], 'at': now_ms()},
                  open(os.path.join(d, aid + '.json'), 'w'))
        return self.reply(200, {'asset_id': aid, 'url': 'assets/' + aid})

    def asset(self, aid, method, who):
        f = os.path.join(VAR, 'assets', aid)
        if not os.path.exists(f):
            raise ApiError(404, 'not_found', 'No such file.')
        if method == 'DELETE':
            self.need_editor(who)
            os.remove(f)
            try: os.remove(f + '.json')
            except OSError: pass
            return self.reply(200, {'ok': True})
        meta = json.load(open(f + '.json'))
        return self.reply(200, body=open(f, 'rb').read(), ctype=meta.get('type') or 'application/octet-stream')


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--host', default=env('ORDO_HOST', '127.0.0.1'))
    ap.add_argument('--port', type=int, default=int(env('ORDO_PORT', '8765')))
    a = ap.parse_args()
    global STORE, JOBS
    os.makedirs(VAR, exist_ok=True)
    STORE = Store(os.path.join(VAR, 'ordo.sqlite3'))
    JOBS = Jobs(STORE)
    if a.host not in ('127.0.0.1', 'localhost', '::1') and not (TRUST_PROXY or TOKEN):
        print('warning: listening on %s without ORDO_TRUST_PROXY or ORDO_TOKEN: anyone who can reach it can edit.' % a.host, file=sys.stderr)
    srv = ThreadingHTTPServer((a.host, a.port), Handler)
    srv.daemon_threads = True
    print('Ordotools pages on http://%s:%d/  (data in %s)' % (a.host, a.port, VAR))
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == '__main__':
    main()
