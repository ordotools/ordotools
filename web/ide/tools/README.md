# Ordotools architecture artifact: sync runbook

Repo: github.com/ordotools/ordotools. The artifact page (index.html) embeds all data; the PDF tab previews `ordotools-architecture.pdf` and `pdf-info.json`.

1. Clone or pull the repo. Note `git rev-parse HEAD`.
2. Read the live artifact: `index.html`, `tools/*` (Artifact action:read, path:...), save them to a work dir.
3. Sync only when asked (the page's Sync with GitHub button, or a pending request in the database document `sync/request`). If `sync/state` names HEAD as its commit, record checked_at/last_result there and stop. The scheduled task "Ordotools GitHub sync" runs these steps.
   Before changing anything, copy the live page to `prev.html`.
4. `python3 tools/sync.py REPO index.html --report r.json`
   Rewrites data in place (files, symbols, call edges, imports, DB and YAML counts, version, date). Files deleted from the repo are dropped with their symbols and edges; every commit since the last sync goes into meta.commits, and the page records each one in its History tab and Appendix B.
   Excluded: graphify-out/, .antigravitycli/, both `_TEMPLATE.py`, sqlite files, performance_trend.png. Never document them.
5. Review the report: notes flagged `ch:1` (code changed) or `new:1` (new file stub): re-read the source and rewrite the note (s/e line anchors, t text). Update overview text and findings if they no longer match the code.
6. `python3 tools/sync.py REPO index.html` again: must change nothing.
   Then record what changed: `python3 -I tools/changes.py prev.html index.html --title "Synced to <short sha>" --by "Ordotools GitHub sync" --item "<one line per note or text you rewrote>"`. It appends a record (commits, files added/removed/changed, notes and descriptions with old and new text, page text, page code) to `<script id="page-changes">`; the page lists it in History and Appendix B. Run it once per publish, for hand edits too (`--kind edit`).
7. (PDFs cannot be uploaded by an invited editor, so publish it as base64 text: `base64 -w 76 ordotools-architecture.pdf > ordotools-architecture.pdf.b64.txt`, publish that file, not the PDF.)
   `python3 tools/build_pdf.py index.html ordotools-architecture.pdf --info pdf-info.json`
   Verify page count, that the title reads "Ordotools Architecture vX · DATE", and that the text contains no "_TEMPLATE".
8. Republish in place (same artifact url) with index.html, tools/*, the .b64.txt and pdf-info.json, capabilities {db:{},user:{},downloads:true}.

## Direction of sync

GitHub is the source of the code; this page is the working environment for it.
- **GitHub to the page (pull):** the scheduled task "Ordotools GitHub sync" compares GitHub's master with `sync/state.commit` every hour and syncs by itself when they differ (steps 1-6 above). The Sync with GitHub button runs the same thing at once.
- **The page to GitHub (push):** the Check tab's Push to GitHub section (and the Push button in the top bar) saves the applied drafts as one patch in `push/request`: `{at, by, by_name, status, base (full sha), base_short, patch, files, sids, message, mode: "pr"|"master", allow_drop}`. Nothing is pushed by the page itself.

## Push procedure (run by the scheduled task)

1. Get a clone that can push, in this order: (a) the repository attached to the scheduled task itself (a checkout whose origin is github.com/ordotools/ordotools); (b) Claude Code Remote `add_repo` (owner `ordotools`, repo `ordotools`, access `push`), cloned as its answer says. Confirm with `git push --dry-run`. If neither works, set `push/state` to status `needs_chat` with the reason: the page then tells people to finish the push from a chat ("Process the Ordotools IDE push request"), where any Claude conversation with push access runs these same steps.
   Pull-request branches are named `claude/ide-<UTC date-time>`, the prefix a scheduled task may push to; pushing to master needs "Allow unrestricted branch pushes" on the task's repository.
2. Save `push/request` to `request.json` (ArtifactData get with out_dir). Set `push/state` to `{at: request.at, status: "running", started_at, by_name}`.
3. `python3 -I tools/push.py /home/claude/ordotools request.json --report push.json --push`
   It applies the patch to a branch made from `base`, commits, rebases onto GitHub's master if it moved (a conflict stops it), then runs `tools/ordo_check.py` on GitHub's master and on the change: the database rebuilt from the YAML, every year 1900-2100 built, every reference year compared with `tests/test_sample_years.py`.
   Always blocked: the engine no longer loads, a drafted Python file does not compile, a year that built now crashes or hangs. Blocked unless `allow_drop`: fewer reference days match, or a complete year loses days.
   Mode `master` pushes the commit to master; mode `pr` pushes the branch `ide/<UTC date-time>` and opens a pull request with `gh api` (or reports a compare link to open it by hand).
4. Write `push/state` from push.json: `{at, status (pushed | pr_opened | branch_pushed | blocked | failed), reason, short, url, pr_url, pr_number, compare_url, branch, before, after, by_name, finished_at}`.
5. If anything reached GitHub, mark each draft in `sids` (collection `suggestions`): `pushed` with `pushed_short` and `pushed_url` for master, or `in_review` with `pr_number` and `pr_url` for a pull request. Sent drafts no longer count as applied, so the page never applies them twice.
6. After a push to master, run the sync (steps 2-6 above, then the dashboard accuracy step) so the page shows the new commit. A merged pull request comes in with the next hourly sync.
