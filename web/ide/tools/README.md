# Master IDE tools: runbook

Repo: github.com/ordotools/ordotools, branch `ide-dashboard`. The IDE is split into
`web/ide/index.html`, `css/`, `js/` and `data/`; every tool here takes `web/ide/index.html`
and reads and writes it through `pagefiles.py`, which joins those files into the single page
the tools were written for and splits their output back (`data/*.json` and the markup only).
`python3 -I pagefiles.py cat web/ide/index.html > page.html` prints the joined page.

## Sync (GitHub to the page)

Run by the server's Sync with GitHub job (`web/server/server.py`) and by the workflow
`.github/workflows/ide-dashboard.yml`; by hand it is the same:

1. Merge `origin/master` into `ide-dashboard`.
2. `bash web/update_from_master.sh` from the repository root. It runs, in order:
   - `sync.py . web/ide/index.html --report r.json`: rewrites `data/files-data.json` (files, symbols,
     call edges, imports, DB and YAML counts, version, date, every commit since the last sync)
     and the counts in the markup. The commit named is master's when the branch's code is
     master's (`ORDO_SOURCE_REF`). Excluded: `web/`, this branch's workflow, graphify-out/,
     .antigravitycli/, both `_TEMPLATE.py`, sqlite files, performance_trend.png.
   - the version in the heading and in the note on setup.cfg;
   - `py/ordotools-db.b64.txt` from the tracked database;
   - `accuracy.py . --dashboard web/dashboard/index.html`: measures the reference years and every
     year 1900-3500 and writes `web/dashboard/data/state.json`;
   - `changes.py prev.html web/ide/index.html --title "Synced to <sha>" --by "$ORDO_SYNC_BY"` if
     anything changed: a record in `data/page-changes.json` for History and Appendix B.
   Running it twice on the same commit changes nothing but the accuracy's measured time.
3. Review notes flagged `ch:1` (code changed) or `new:1` (new file stub) in the IDE, and rewrite
   them there (re-anchor `s`/`e`, rewrite `t`). Update overview text and findings if they no
   longer match the code: those are in `web/ide/index.html` and the `js/` parts.
4. Commit `web/`.

For hand edits to the page, record them too:
`python3 -I changes.py prev.html web/ide/index.html --kind edit --title "..." --by "..." --item "..."`
(with `prev.html` made by `pagefiles.py cat` before the edit).

The documentation PDF: `python3 build_pdf.py web/ide/index.html ordotools-architecture.pdf --info pdf-info.json`,
then `base64 -w 76 ordotools-architecture.pdf > web/ide/ordotools-architecture.pdf.b64.txt`.
Check the page count, that the title reads "Ordotools Architecture vX · DATE", and that the
text contains no "_TEMPLATE".

## Push (the page to GitHub)

The Check tab's Push to GitHub saves the applied drafts as one patch in the database document
`push/request`: `{at, by, by_name, status, base (full sha), base_short, patch, files, sids,
message, mode: "pr"|"master", allow_drop}`, then asks the server to run the push job:

1. The job uses a separate clone with push rights (`ORDO_PUSH_REPO`, default
   `web/server/var/push-clone`, cloned from this checkout's origin), so the served checkout
   never changes branch. Pushing to master needs those rights on master.
2. It sets `push/state` to `{at, status: "running", started_at, by_name}` and runs
   `python3 -I push.py <clone> request.json --report push.json --push`.
   push.py applies the patch to a branch made from `base`, commits, rebases onto GitHub's master
   if it moved (a conflict stops it), then runs `ordo_check.py` on master and on the change: the
   database rebuilt from the YAML, every year 1900-2100 built, every reference year compared with
   `tests/test_sample_years.py`.
   Always blocked: the engine no longer loads, a drafted Python file does not compile, a year that
   built now crashes or hangs. Blocked unless `allow_drop`: fewer reference days match, or a
   complete year loses days.
   Mode `master` pushes the commit to master; mode `pr` pushes the branch `claude/ide-<UTC date-time>`
   and opens a pull request with `gh` (or reports a compare link to open it by hand).
3. `push/state` gets push.json: `{at, status (pushed | pr_opened | branch_pushed | ready | blocked | failed),
   reason, short, url, pr_url, pr_number, compare_url, branch, before, after, by_name, finished_at}`.
4. If anything reached GitHub, each draft in `sids` (collection `suggestions`) is marked `pushed`
   (`pushed_short`, `pushed_url`) or `in_review` (`pr_number`, `pr_url`). Sent drafts no longer
   count as applied, so the page never applies them twice.
5. After a push to master, the job starts a sync so the page shows the new commit.
