"""Every rubric ID cited by the code must exist in docs/rubrics/.

The docs also carry the only other copy of the two tables, so they are checked
against ordotools/tools/tables.py here.
"""
import re
from pathlib import Path

from ordotools.tools.tables import (
    CONC_COLUMNS, CONC_ROWS, CONCURRENCE, OCC_COLUMNS, OCC_ROWS, OCCURRENCE,
)

ROOT = Path(__file__).parent.parent
DOCS = ROOT / "docs" / "rubrics"
CITATION = re.compile(
    r"\b(?:DA|RG)\.\d+\.\d+\b|\bNOT\.\d+\b|\bTAB\.[a-z0-9]+(?:-[a-z0-9]+)*"
    r"|\b(?:OCC|CONC)\[[^\]{}]+\]"  # no braces: skips f-string templates
)


def citation_exists(cid: str) -> bool:
    for prefix, rows, columns in (("OCC", OCC_ROWS, OCC_COLUMNS),
                                  ("CONC", CONC_ROWS, CONC_COLUMNS)):
        if cid.startswith(prefix + "["):
            return any(cid == f"{prefix}[{r}, {c}]" for r in rows for c in columns)
    return any(f"**{cid}**" in p.read_text(encoding="utf-8")
               for p in DOCS.glob("*.md"))


def cited_in(directory: str) -> set:
    return {c for p in (ROOT / directory).rglob("*.py")
            for c in CITATION.findall(p.read_text(encoding="utf-8"))}


def parse_table(heading: str):
    """The table under '## heading' in tables.md, without labels."""
    section = (DOCS / "tables.md").read_text(encoding="utf-8")
    section = section.split(f"\n## {heading}\n")[1].split("\n## ")[0]
    lines = [ln for ln in section.splitlines() if ln.startswith("|")]
    rows = [[c.strip() for c in ln.strip("|").split("|")] for ln in lines[2:]]
    return tuple(tuple(int(v) for v in row[1:]) for row in rows)


def test_tables_match_the_docs():
    assert parse_table("Occurrence") == OCCURRENCE
    assert parse_table("Concurrence") == CONCURRENCE


def test_tables_are_labelled():
    assert [len(r) for r in OCCURRENCE] == [len(OCC_COLUMNS)] * len(OCC_ROWS)
    assert [len(r) for r in CONCURRENCE] == [len(CONC_COLUMNS)] * len(CONC_ROWS)


def test_every_cited_id_exists():
    missing = [c for c in cited_in("ordotools") if not citation_exists(c)]
    assert missing == []


def test_unknown_ids_are_rejected():
    assert citation_exists("DA.4.1")
    assert citation_exists("NOT.13")
    assert citation_exists("TAB.dominicae-ii-classis")
    assert not citation_exists("DA.4.99")
    assert not citation_exists("OCC[Simplex, Nemo]")
