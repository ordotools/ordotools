"""Why each day turned out as it did.

rank() records a Decision at the moment it picks an outcome; nothing here is
reconstructed afterwards. Records are keyed by day, not stored on the feast, so
an omitted or transferred office, which is no longer in the calendar, still
shows with its reason. A day's records are in the order decided, and a later one
about the same office supersedes an earlier one (an office commemorated at one
step can be omitted at the next). Citation forms are listed in
docs/rubrics/README.md.

State is global and reset at the start of each build, like the transfer queue.
"""
from dataclasses import dataclass
from datetime import datetime
from typing import Optional

# Paragraphs that rest on a corrected scanning error; the list in
# docs/rubrics/editorial_notes.md (docs/ is not packaged, hence the copy).
DAGGER = frozenset("""
    DA.1.4 DA.1.5 DA.4.1 DA.7.2 DA.9.4 RG.4.1 RG.5.2 RG.7.5 RG.9.11 RG.10.1
    RG.11.10 RG.14.1 RG.22.3 RG.26.10 RG.32.1 RG.33.1 RG.34.6
""".split())


@dataclass(frozen=True, slots=True)
class Decision:
    stage: str  # "occurrence" or "transfer"
    outcome: str  # celebrated, commemorated, omitted, transferred, placed, unplaced
    winner: Optional[str]
    loser: Optional[str]
    citations: tuple
    basis: str  # source, Part B only, uncertain, supplied, undecided
    moved_from: Optional[datetime] = None
    # the table cell was empty and no named rule filled it (see release() in
    # rank.py). Set where the office is ranked, never worked out from citations
    no_rule: bool = False


TRACE: dict = {}  # date -> [Decision]
PENDING: dict = {}  # id of a transferred office -> the date it was moved from


def reset() -> None:
    TRACE.clear()
    PENDING.clear()


def basis_for(citations) -> str:
    if not citations:
        return "undecided"
    # one sound citation is enough: a † paragraph beside a sound table cell
    # does not make the result doubtful
    if all(c in DAGGER for c in citations):
        return "uncertain"
    if all(c.startswith("RG.") for c in citations):
        return "Part B only"
    return "source"


def record(date, stage, outcome, winner, loser, citations=(), moved_from=None,
           basis=None, no_rule=False) -> None:
    citations = tuple(citations)
    TRACE.setdefault(date, []).append(Decision(
        stage, outcome, winner, loser, citations,
        basis or basis_for(citations), moved_from, no_rule))
