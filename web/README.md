# Master IDE and Project Dashboard

The two working pages for ordotools, moved from claude.ai into the repository on the
`ide-dashboard` branch, split into ordinary files and served by a small server of their own.

## Running them

```
python3 web/server/server.py            # then open http://127.0.0.1:8765/?as=Your%20Name
```

`?as=` is needed once per browser; the name is kept and shown in the History tab. The server
uses only the Python standard library. Without it (any static server, such as
`python3 -m http.server` in `web/`, or GitHub Pages) both pages still work for one person:
drafts, notes and glossary edits are kept in that browser, Sync and Push are disabled, and the
dashboard's Save downloads `state.json` to commit. Opened as files (`file://`) they do not load.

## Layout

| Path | What it is |
| --- | --- |
| `index.html` | Start page |
| `shared/boot.js` | Loads a page: reads `js/manifest.json`, puts each `data/*.json` into the page, joins the `js/` parts into one function (they share one scope, as before the split) with a source map, so errors and breakpoints point at the part files |
| `shared/runtime.js` | `window.ordo.use(name)`: the services the pages used on claude.ai (`db`, `user`, `downloads`, `assets`, plus `jobs` and `state`), backed by the server or, without one, by the browser |
| `server/server.py` | The server: static files, the shared database (SQLite), live updates (server-sent events), uploaded files, the dashboard's saves, and the Sync and Push jobs. Its settings are in its docstring |
| `ide/index.html` | The Master IDE's markup |
| `ide/css/NN-*.css` | Its styles, one file per section, in cascade order |
| `ide/js/NN-*.js` | Its script in parts, in run order (below) |
| `ide/hl-worker.js` | Colours files of 1,200 lines or more away from the page, in blocks; only blocks near the view are drawn in colour |
| `shared/feedback.css`, `feedback.js` | Press, tick and tab-mark feedback for both tools |
| `ide/data/files-data.json` | Code, notes, symbols, call edges and commit list, written by `ide/tools/sync.py` |
| `ide/data/page-changes.json` | The page's own change log, written by `ide/tools/changes.py` |
| `ide/py/`, `ide/fonts/`, `ide/brand/` | Pyodide runtime files and the in-browser check, fonts (OFL), the RCI emblem |
| `ide/tools/` | `sync.py`, `accuracy.py`, `changes.py`, `push.py`, `ordo_check.py`, `build_pdf.py`, `pagefiles.py` and the runbook |
| `dashboard/index.html`, `css/`, `js/` | The Project Dashboard, split the same way (10 parts) |
| `dashboard/data/state.json` | The plan: accuracy, to-dos, tasks, milestones and history. Saved here by the dashboard |
| `builder/` | The Seminary Calendar Builder (`index.html`, `builder.js`, `builder.css`), its settings (`config.json`), font options (`fonts.json`, the font pairings from Tempus et Relativitas), per-day date box styles kept with the edits, the engine's days per year (`years/`, written by `build_years.py`) the calendar designs (`designs.js`, `hours-border.js`, `designs.css`), and its open questions with the provisional answers in use (`DUBIA.md`) |
| `update_from_master.sh` | Refreshes the pages (and the builder's year files) from the checked-out code |
| `tools/split_pages.py` | The one-off script that split the single-file pages, kept for reference |

### The IDE's parts

| Part | |
| --- | --- |
| `00-data-and-indexes` | Reads `files-data` and builds the indexes everything else uses |
| `01-tabs`, `02-code-viewer` | Tab bar, file tabs, the code view with notes |
| `03-drafts-store` to `07-check-panel` | Suggestions (yours and Claude's), applying them, the sync-changes view, the prompt composer, the pre-push check |
| `08-note-editor` | Editing notes on code |
| `09-structure-map`, `10-reference`, `11-pdf-tab` | The clickable architecture map, the Reference tab, the PDF tab |
| `12-glossary` to `15-watermark` | Glossary, the documentation document and its typesetting, the watermark |
| `16-history` | History of changes |
| `17-github-sync-push` | Sync with GitHub and Push to GitHub |
| `18-ordo`, `19-autocheck` | The in-browser Ordo and the automatic check. They share one Python worker (`07-check-panel`), which keeps Python's start-up memory and the built databases in the browser's Cache Storage; change `KEEP` in `py/worker.js` when the files in `py/` change |
| `20-command-palette` to `22-files` | The Go to palette, polish and deep links, the file list |

A part may use what earlier parts declare, and functions from any part (function declarations
are hoisted across the joined script). A new part goes into `js/manifest.json`; a new
stylesheet is a `<link>` in `index.html`.

## What replaced the claude.ai services

| On claude.ai | Here |
| --- | --- |
| The artifact database (shared drafts, notes, glossary, document text, history, Ordo builds, checks) | The same collections in `server/var/ordo.sqlite3`, live in every open page |
| Signed-in user, owner, editor | The name given with `?as=` (or a sign-in proxy's header with `ORDO_TRUST_PROXY=1`); `ORDO_EDITORS`, `ORDO_OWNER` |
| Uploaded files (the watermark image) | `server/var/assets/` |
| Downloads | The browser's ordinary download |
| Sync with GitHub: a claude.ai scheduled task started through Claude Code Remote, relayed by the owner's open page | A server job: fetch, merge `origin/master`, run `update_from_master.sh`, commit (and push with `ORDO_SYNC_PUSH=1`) |
| Push to GitHub: the same scheduled task | A server job running `ide/tools/push.py` in a separate clone (`ORDO_PUSH_REPO`); it marks the drafts it sent and syncs after a push to master |
| The dashboard republishing itself | `PUT /api/state/dashboard` writes `dashboard/data/state.json` |
| (new) The calendar builder's edits | One document per edited day (`builder-days/<date>`) and per list (`builder-parts/<key>`) in the same database, live in every open page; without the server, in that browser |

Dropped: the scheduled-task trigger and its hourly fallback, the owner's page relaying other
editors' requests, claude.ai permission checks, the prompt composer's "new chat" and "drafting
chat" links, and the line asking Claude to write into the artifact's database. The prompt
composer still builds a prompt to copy into any chat, and a pasted reply still becomes
suggestions.

Drafts, notes, glossary and history entries saved on claude.ai after the pages were last
published are not in the repository.

## Fed from master

`.github/workflows/ide-dashboard.yml` (it has to be on `master` as well to run) and the server's
Sync both merge `master` and run `web/update_from_master.sh`:

1. `ide/tools/sync.py` rewrites `ide/data/files-data.json` from the merged files. Notes whose
   lines changed are flagged for a re-read.
2. The in-browser check gets the current `ordotools/ordotools.sqlite3`.
3. `ide/tools/accuracy.py` rebuilds the database from `data/*.yaml` into a temporary file,
   measures every reference year and every year 1900-3500, and writes the result into
   `dashboard/data/state.json`.
4. `builder/build_years.py` rewrites the calendar builder's year files from the engine.
5. `ide/tools/changes.py` records the sync in `ide/data/page-changes.json`.

The tools were written for the single-file pages; `ide/tools/pagefiles.py` gives them the joined
view and splits what they write back into `data/*.json` and `index.html`. They never write CSS
or JS. Nothing is written to `master` except by Push, and only after its checks.

## Notes

- Browsers keep about six connections open per server, and each open IDE tab holds one for live
  updates, so keep fewer than six IDE tabs open on one server.
- The server listens on 127.0.0.1. To share it, put it behind a sign-in proxy
  (`ORDO_TRUST_PROXY=1`) or at least set `ORDO_TOKEN`, then use `--host 0.0.0.0`.
