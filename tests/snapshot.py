"""Full calendar snapshot: proves a change did not alter any day's result.

    python -m tests.snapshot write      rewrite snapshot_hashes.json
    python -m tests.snapshot dump 2026  print one year (diff two commits)
"""
import hashlib
import json
import sys
from pathlib import Path

from ordotools import LiturgicalCalendar

YEARS = range(1900, 2101)
HASHES = Path(__file__).parent / "snapshot_hashes.json"


def snapshot(year: int) -> str:
    return "".join(
        f"{f.date:%Y-%m-%d}|{f.id}|{f.rank_numeric}|"
        f"{','.join(str(c.id) for c in f.commemorations)}\n"
        for f in LiturgicalCalendar(year, "Roman", "la").build()
    )


def digest(year: int) -> str:
    return hashlib.sha256(snapshot(year).encode()).hexdigest()


if __name__ == "__main__":
    if sys.argv[1:] == ["write"]:
        HASHES.write_text(json.dumps({y: digest(y) for y in YEARS}, indent=1) + "\n")
    elif len(sys.argv) == 3 and sys.argv[1] == "dump":
        print(snapshot(int(sys.argv[2])), end="")
    else:
        sys.exit(__doc__)
