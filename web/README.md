# Master IDE and Project Dashboard

This folder holds the two working pages for ordotools, moved from claude.ai into the
repository on the `ide-dashboard` branch.

| Path | What it is |
| --- | --- |
| `index.html` | Start page linking both |
| `ide/index.html` | The Master IDE (Ordotools Architecture Map): code with notes, drafts, the in-browser Ordo and pre-push check, documentation, glossary and history |
| `ide/py/` | The Python runtime (Pyodide 0.26.4), `checker.txt` and the database the in-browser check uses |
| `ide/tools/` | `sync.py`, `accuracy.py`, `changes.py`, `push.py`, `ordo_check.py`, `build_pdf.py` and the runbook (`README.md`) |
| `ide/fonts/`, `ide/brand/` | Fonts (SIL Open Font License, see `ide/fonts/OFL.txt`) and the RCI emblem for the documentation PDF |
| `dashboard/index.html` | The Project Dashboard: Ordo accuracy, to-dos by rubric, the code-set plan and the future pipeline |
| `builder/` | The Seminary Calendar Builder (`index.html`, `builder.js`, `builder.css`), its settings (`config.json`), font options (`fonts.json`, the font pairings from Tempus et Relativitas), per-day date box styles kept with the edits, the engine's days per year (`years/`, written by `build_years.py`) and its open questions with the provisional answers in use (`DUBIA.md`) |
| `update_from_master.sh` | Refreshes both pages from the checked-out code |

## Fed from master

`.github/workflows/ide-dashboard.yml` runs on every push to `master`, once a day, and by
hand. It merges `master` into `ide-dashboard`, then runs `web/update_from_master.sh`:

1. `ide/tools/sync.py` rewrites the IDE's embedded code, symbols, call edges, database counts and
   commit list from the merged files. Notes whose lines changed are flagged for a re-read.
2. The in-browser check gets the current `ordotools/ordotools.sqlite3`.
3. `ide/tools/accuracy.py` rebuilds the database from `data/*.yaml` into a temporary file, measures
   every reference year in `tests/sample_years/` and every year 1900-3500, and writes the result
   into the dashboard.
4. `ide/tools/changes.py` records the sync in the IDE's History tab.

The workflow commits the result to `ide-dashboard`. Nothing is ever written to `master`.

## Opening the pages

Serve the folder, do not open the files directly: the IDE loads its Python runtime from
files beside it.

```
cd web && python3 -m http.server 8000
# then open http://localhost:8000/
```

## What works outside claude.ai today

Works: every view of the IDE (structure map, code and notes, reference, glossary, history,
documentation), its in-browser Ordo and pre-push check, drafts kept in your own browser, and
the whole dashboard.

Not yet: the parts that used claude.ai's services. Shared drafts between people, sign-in,
the IDE's "Sync with GitHub" and "Push to GitHub" buttons (they started a claude.ai
scheduled task), and saving dashboard edits for everyone. These are phases 1-4 of the
"Master IDE Self-Hosting: Porting Plan": a small stand-in layer (`runtime.js`) gives the
pages the same calls backed by a server. Until then, sync happens through the workflow
above, and changes reach `master` through ordinary pull requests.
