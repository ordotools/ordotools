#!/usr/bin/env bash
# Refresh the Master IDE and the Project Dashboard from the code in this checkout.
#
# Run from the repository root, after master has been merged into this branch:
#     bash web/update_from_master.sh
#
# The pages are split into files (index.html, css/, js/, data/); the tools read and write
# them through web/ide/tools/pagefiles.py, and only ever change data/*.json and markup.
#
# 1. web/ide/tools/sync.py rewrites the IDE's code, symbols, call edges, database counts
#    and commit list (web/ide/data/files-data.json) from the checked-out files (web/ is excluded).
#    Notes on lines that changed are flagged "ch" for a person (or Claude) to re-read.
# 2. The in-browser check gets the current ordotools.sqlite3.
# 3. web/ide/tools/accuracy.py rebuilds the database from data/*.yaml into a temporary
#    file, measures every reference year in tests/sample_years/ and every year
#    1900-3500, and writes the result into web/dashboard/data/state.json (one history point per commit).
# 4. web/builder/build_years.py rewrites the calendar builder's year files from the engine.
# 5. web/ide/tools/changes.py records the sync in the IDE's History tab.
# Running it twice on the same commit changes nothing.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
# the code is master's when nothing outside web/ (and this branch's workflow) differs from it:
# then the pages name master's commit, not this branch's merge commit
export ORDO_SOURCE_REF=HEAD
if git rev-parse -q --verify origin/master >/dev/null &&
   git diff --quiet origin/master HEAD -- . ':(exclude)web' ':(exclude).github/workflows/ide-dashboard.yml'; then
  ORDO_SOURCE_REF=origin/master
fi
short="$(git rev-parse --short=7 "$ORDO_SOURCE_REF")"

pagefiles() { python3 -I web/ide/tools/pagefiles.py cat "$1"; }
pagefiles web/ide/index.html > "$tmp/prev.html"
python3 web/ide/tools/sync.py . web/ide/index.html --report "$tmp/sync.json"

# the version in the IDE's heading and in its note on setup.cfg
version="$(sed -n 's/^version *= *//p' setup.cfg | head -1)"
python3 -I - "$version" web/ide/index.html web/ide/data/files-data.json <<'PY'
import re, sys
v = sys.argv[1]
for p, pat in ((sys.argv[2], r'(eyebrow">ordotools · v)[0-9][0-9.]*( · Python)'),
               (sys.argv[3], r'("role":"Package metadata, v)[0-9][0-9.]*(\.")')):
    h = open(p, encoding='utf8').read()
    n = re.sub(pat, lambda m: m.group(1) + v + m.group(2), h)
    if n != h: open(p, 'w', encoding='utf8').write(n)
PY

base64 -w 76 ordotools/ordotools.sqlite3 > web/ide/py/ordotools-db.b64.txt

ORDOTOOLS_DB_PATH="$tmp/ordotools.sqlite3" \
  python3 -I web/ide/tools/accuracy.py . --dashboard web/dashboard/index.html --json "$tmp/accuracy.json"

# the seminary calendar builder: the engine's days for each year it can show
python3 web/builder/build_years.py --from 2021 --to 2032

if ! pagefiles web/ide/index.html | cmp -s "$tmp/prev.html" -; then
  python3 -I web/ide/tools/changes.py "$tmp/prev.html" web/ide/index.html \
    --title "Synced to $short" --by "${ORDO_SYNC_BY:-GitHub Actions: update from master}"
fi
