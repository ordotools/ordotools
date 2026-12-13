"""Push the Master IDE's applied drafts to GitHub, after checking they do no harm.

usage: python3 -I push.py REPO REQUEST.json --report out.json [--push] [--from 1900 --to 2100]

REPO is a clone of github.com/ordotools/ordotools with push credentials (remote "origin").
REQUEST.json is the page's push/request document:
  at (epoch ms), by_name, base (full sha the drafts were written against), patch (unified diff,
  the same text as the Check tab's "Copy patch for git apply"), files, message (commit subject,
  optional), mode ("pr" = branch + pull request, "master" = commit straight to master),
  allow_drop (true = push even if Ordo accuracy goes down).

Steps: apply the patch to a branch made from `base`; commit; if master has moved since `base`,
rebase onto it (a conflict stops everything); then build the calendar with GitHub's current
master ("before") and with the change ("after") using ordo_check.py, and compare.
Blocked, whatever the request says: the engine no longer loads, a drafted Python file does not
compile, or a year that built before now crashes or hangs. Blocked unless allow_drop: fewer
reference days match, or a year that was complete now has the wrong number of days.
Only with --push does anything leave this machine: mode "master" pushes the commit to master;
mode "pr" pushes the branch and opens a pull request with gh (or reports a link to open one).
Writes the report to --report and prints a one-line summary.
"""
import sys, os, json, subprocess, tempfile, time, shutil, datetime

args = sys.argv[1:]
repo, req_path = os.path.abspath(args[0]), args[1]
opt = lambda k, d=None: args[args.index(k) + 1] if k in args else d
report_path = opt('--report'); DO_PUSH = '--push' in args
Y0, Y1 = opt('--from', '1900'), opt('--to', '2100')
HERE = os.path.dirname(os.path.abspath(__file__))
OWNER_REPO = opt('--slug', 'ordotools/ordotools')   # GitHub owner/repo for links and the pull request
req = json.load(open(req_path, encoding='utf8'))
rep = {'request_at': req.get('at'), 'mode': req.get('mode', 'pr'), 'status': None, 'reason': '', 'files': req.get('files', [])}

def git(*a, check=True, cwd=repo):
    r = subprocess.run(['git'] + list(a), cwd=cwd, capture_output=True, text=True)
    if check and r.returncode: raise RuntimeError('git %s: %s' % (a[0], (r.stderr or r.stdout).strip()[:400]))
    return r.stdout.strip()

def finish(status, reason=''):
    rep['status'], rep['reason'] = status, reason
    for w in ('before', 'after'):
        p = os.path.join(tempfile.gettempdir(), 'ordo-push-' + w)
        if os.path.exists(p): git('worktree', 'remove', '--force', p, check=False)
    if report_path: json.dump(rep, open(report_path, 'w'), indent=1, ensure_ascii=False)
    print(json.dumps({k: rep.get(k) for k in ('status', 'reason', 'short', 'branch', 'pr_url', 'compare_url')}))
    sys.exit(0)

try:
    if not req.get('patch', '').strip(): finish('blocked', 'The request holds no changes.')
    base = req.get('base') or ''
    git('fetch', '--depth', '200', 'origin', 'master')
    if git('cat-file', '-t', base + '^{commit}', check=False) != 'commit':
        git('fetch', '--depth', '50', 'origin', base, check=False)
    if git('cat-file', '-t', base + '^{commit}', check=False) != 'commit':
        finish('blocked', 'The drafts were written against commit %s, which GitHub no longer has.' % base[:7])
    master = git('rev-parse', 'origin/master')
    rep['base'], rep['master_before'] = base[:7], master[:7]
    stamp = datetime.datetime.fromtimestamp((req.get("at") or time.time() * 1000) / 1000, datetime.timezone.utc).strftime('%Y%m%d-%H%M')
    branch = 'claude/ide-' + stamp
    rep['branch'] = branch
    git('checkout', '-q', '-B', branch, base)
    pf = os.path.join(tempfile.gettempdir(), 'ordo-push.patch')
    open(pf, 'w', encoding='utf8').write(req['patch'] if req['patch'].endswith('\n') else req['patch'] + '\n')
    if subprocess.run(['git', 'apply', '--check', pf], cwd=repo, capture_output=True).returncode == 0:
        git('apply', '--index', pf)
    elif subprocess.run(['git', 'apply', '--3way', '--index', pf], cwd=repo, capture_output=True).returncode != 0:
        finish('blocked', 'The drafts do not apply to commit %s. Re-check them in the IDE after the next sync.' % base[:7])
    files = git('diff', '--cached', '--name-only').split('\n')
    files = [f for f in files if f]
    if not files: finish('blocked', 'The drafts make no change to the code at %s.' % base[:7])
    rep['files'] = files
    if not git('config', 'user.name', check=False): git('config', 'user.name', 'Claude')
    if not git('config', 'user.email', check=False): git('config', 'user.email', 'noreply@anthropic.com')
    subject = (req.get('message') or '').strip().split('\n')[0][:120] or ('Update ' + ', '.join(os.path.basename(f) for f in files[:3]) + (' and %d more' % (len(files) - 3) if len(files) > 3 else ''))
    body = 'Pushed from the Ordotools Master IDE' + (' at the request of ' + req['by_name'] if req.get('by_name') else '') + '.\nDrafted against %s; files: %s.\n\nCo-Authored-By: Claude <noreply@anthropic.com>' % (base[:7], ', '.join(files))
    git('commit', '-q', '-m', subject, '-m', body)
    if master != base:
        r = subprocess.run(['git', 'rebase', 'origin/master'], cwd=repo, capture_output=True, text=True)
        if r.returncode:
            clash = [f for f in git('diff', '--name-only', '--diff-filter=U', check=False).split('\n') if f]
            git('rebase', '--abort', check=False)
            finish('blocked', 'GitHub has newer commits than the drafts (%s, drafted on %s) that change the same lines in %s. Sync the IDE, check the drafts, and push again.' % (master[:7], base[:7], ', '.join(clash) or 'the drafted files'))
    commit = git('rev-parse', 'HEAD'); rep['commit'], rep['short'], rep['subject'] = commit, commit[:7], subject

    # before / after
    res = {}
    for name, ref in (('before', 'origin/master'), ('after', 'HEAD')):
        wt = os.path.join(tempfile.gettempdir(), 'ordo-push-' + name)
        if os.path.exists(wt): git('worktree', 'remove', '--force', wt, check=False); shutil.rmtree(wt, ignore_errors=True)
        git('worktree', 'add', '-q', '--detach', wt, ref)
        r = subprocess.run([sys.executable, '-I', os.path.join(HERE, 'ordo_check.py'), wt, '--from', Y0, '--to', Y1, '--files', ','.join(files)],
                           capture_output=True, text=True, timeout=3000)
        try: res[name] = json.loads(r.stdout.strip().split('\n')[-1])
        except Exception: res[name] = {'error': 'the check did not finish: ' + (r.stderr or r.stdout).strip()[-300:]}
    b, a = res['before'], res['after']
    def summary(x):
        if x.get('error'): return {'error': x['error']}
        s = x.get('sample') or {}
        return {'sample_pct': s.get('pct'), 'sample_matched': s.get('matched'), 'sample_days': s.get('days'),
                'years_full': x['years']['full'], 'years_total': int(Y1) - int(Y0) + 1,
                'problems': x['years']['problems'][:40], 'compile': x.get('compile', [])}
    rep['before'], rep['after'] = summary(b), summary(a)
    if a.get('error'): finish('blocked', 'With the drafts the engine no longer loads: ' + a['error'])
    if a.get('compile'): finish('blocked', 'A drafted file does not compile: ' + '; '.join('%s: %s' % (f, m) for f, m in a['compile']))
    bp = {y: k for y, k, _ in b.get('years', {}).get('problems', [])} if not b.get('error') else {}
    ap = {y: (k, m) for y, k, m in a['years']['problems']}
    broke = [y for y, (k, m) in ap.items() if k in ('crash', 'hang') and bp.get(y) not in ('crash', 'hang')]
    if broke: finish('blocked', 'With the drafts these years no longer build (crash or endless loop): %s, e.g. %d: %s' % (', '.join(map(str, broke[:12])), broke[0], ap[broke[0]][1]))
    worse = []
    sb, sa = (b.get('sample') or {}), (a.get('sample') or {})
    if sb and sa and sa.get('matched', 0) < sb.get('matched', 0):
        worse.append('reference days matched fall from %s to %s (%s%% to %s%%)' % (sb['matched'], sa['matched'], sb['pct'], sa['pct']))
        per_b, per_a = sb.get('bad_by_year', {}), sa.get('bad_by_year', {})
        rep['years_worse'] = sorted(y for y in per_a if per_a[y] > per_b.get(y, 0))[:30]
    short_days = [y for y, (k, m) in ap.items() if k == 'days' and y not in bp]
    if short_days: worse.append('years that were complete now have the wrong number of days: ' + ', '.join(map(str, short_days[:12])))
    if worse and not req.get('allow_drop'):
        finish('blocked', 'Not pushed because ' + '; and '.join(worse) + '. Tick "Push even if the Ordo gets less accurate" to push anyway.')
    rep['warnings'] = worse
    if not DO_PUSH: finish('ready', 'Checks passed; nothing pushed (run with --push).')

    if rep['mode'] == 'master':
        r = subprocess.run(['git', 'push', 'origin', 'HEAD:refs/heads/master'], cwd=repo, capture_output=True, text=True)
        if r.returncode: finish('failed', 'GitHub refused the push to master: ' + (r.stderr or r.stdout).strip()[-300:])
        rep['url'] = 'https://github.com/%s/commit/%s' % (OWNER_REPO, commit)
        finish('pushed', 'Committed to master as %s.' % commit[:7])
    r = subprocess.run(['git', 'push', 'origin', 'HEAD:refs/heads/' + branch], cwd=repo, capture_output=True, text=True)
    if r.returncode: finish('failed', 'GitHub refused the branch %s: %s' % (branch, (r.stderr or r.stdout).strip()[-300:]))
    rep['compare_url'] = 'https://github.com/%s/compare/master...%s?expand=1' % (OWNER_REPO, branch)
    def fmt(s): return 'n/a' if not s or s.get('error') else '%s%% of reference days, %s of %s years complete' % (s['sample_pct'], s['years_full'], s['years_total'])
    pr_body = ('Pushed from the Ordotools Master IDE' + (' at the request of ' + req['by_name'] if req.get('by_name') else '') + '.\n\n'
               '| | master | with this change |\n|---|---|---|\n| Ordo accuracy | %s | %s |\n\nFiles: %s\n' % (fmt(rep['before']), fmt(rep['after']), ', '.join('`%s`' % f for f in files))
               + ('\n**Pushed despite:** ' + '; '.join(worse) + '\n' if worse else ''))
    g = subprocess.run(['gh', 'api', 'repos/%s/pulls' % OWNER_REPO, '-X', 'POST', '-f', 'title=' + subject, '-f', 'head=' + branch, '-f', 'base=master', '-f', 'body=' + pr_body],
                       capture_output=True, text=True)
    try:
        pr = json.loads(g.stdout); rep['pr_url'], rep['pr_number'] = pr['html_url'], pr['number']
        finish('pr_opened', 'Pull request #%d opened from %s.' % (pr['number'], branch))
    except Exception:
        finish('branch_pushed', 'The branch %s is on GitHub, but the pull request could not be opened automatically (%s). Open it from the link.' % (branch, (g.stderr or g.stdout).strip()[-200:]))
except SystemExit: raise
except Exception as e:
    finish('failed', '%s: %s' % (type(e).__name__, str(e)[:400]))
