#!/usr/bin/env bash
# Refresh the Master IDE and the Project Dashboard from the code in this checkout.
#
# Run from the repository root, after master has been merged into this branch:
#     bash web/update_from_master.sh
#
# 1. web/ide/tools/sync.py rewrites the IDE's embedded code, symbols, call edges,
#    database counts and commit list from the checked-out files (web/ is excluded).
#    Notes on lines that changed are flagged "ch" for a person (or Claude) to re-read.
# 2. The in-browser check gets the current ordotools.sqlite3.
# 3. web/ide/tools/accuracy.py rebuilds the database from data/*.yaml into a temporary
#    file, measures every reference year in tests/sample_years/ and every year
#    1900-3500, and writes the result into the dashboard (one history point per commit).
# 4. web/builder/build_years.py rewrites the calendar builder's year files from the engine.
# 5. web/ide/tools/changes.py records the sync in the IDE's History tab.
# Running it twice on the same commit changes nothing.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
short="$(git rev-parse --short=7 HEAD)"

cp web/ide/index.html "$tmp/prev.html"
python3 web/ide/tools/sync.py . web/ide/index.html --report "$tmp/sync.json"

# the version in the IDE's heading and in its note on setup.cfg
version="$(sed -n 's/^version *= *//p' setup.cfg | head -1)"
python3 -I - "$version" web/ide/index.html <<'PY'
import re, sys
v, p = sys.argv[1], sys.argv[2]
h = open(p, encoding='utf8').read()
h = re.sub(r'(eyebrow">ordotools · v)[0-9][0-9.]*( · Python)', r'\g<1>' + v + r'\2', h)
h = re.sub(r'("role":"Package metadata, v)[0-9][0-9.]*(\.")', r'\g<1>' + v + r'\2', h)
open(p, 'w', encoding='utf8').write(h)
PY

base64 -w 76 ordotools/ordotools.sqlite3 > web/ide/py/ordotools-db.b64.txt

ORDOTOOLS_DB_PATH="$tmp/ordotools.sqlite3" \
  python3 -I web/ide/tools/accuracy.py . --dashboard web/dashboard/index.html --json "$tmp/accuracy.json"

# the seminary calendar builder: the engine's days for each year it can show
python3 web/builder/build_years.py --from 2021 --to 2032

if ! cmp -s "$tmp/prev.html" web/ide/index.html; then
  python3 -I web/ide/tools/changes.py "$tmp/prev.html" web/ide/index.html \
    --title "Synced to $short" --by "GitHub Actions: update from master"
fi
