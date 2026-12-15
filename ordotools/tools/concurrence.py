"""Concurrence: the Vespers of one day against the next (RG.11, DA.6, NOT).

concurrence(preceding, following) says whose Vespers are said on the evening
of `preceding`: II Vespers of the preceding office against I Vespers of the
following one (RG.11.1). It is a pure function of the two offices; the calendar
does not call it yet, and nothing here writes to the trace.

Order of the sources (docs/rubrics/README.md): the special rules first, then
the cell of CONCURRENCE. A special rule's paragraph is cited with the cell only
when the cell says the same.

Not done (docs/rubrics/concurrence.md): NOT.11-NOT.14 and the particular
paragraphs of RG.11.6 and RG.11.7 (octave days against Doubles), the
Triduum, and the Vespers within the octave of Christmas (DA.6.3).
"""
import re
from dataclasses import dataclass
from typing import Optional

from ordotools.tools.feast import Feast
from ordotools.tools.rank import precedence, same_person
from ordotools.tools.tables import CONC_COLUMNS, CONC_ROWS, CONCURRENCE
from ordotools.tools.trace import basis_for

# What an office is, for concurrence. The row and column labels of the table
# are CONC_ROWS and CONC_COLUMNS.
SUNDAY, DI, DII, OCT_PRIV, OCT_COMM, DMAJ, DMIN, SD = (
    "sunday", "di", "dii", "oct_priv", "oct_comm", "dmaj", "dmin", "sd")
INFRA_PRIV, INFRA_COMM, SIMPLE, LADY, FERIA, EPIPHANY_VIGIL = (
    "infra_priv", "infra_comm", "simple", "lady", "feria", "epiphany_vigil")

ROW = {
    SUNDAY: "Dominica", EPIPHANY_VIGIL: "Dominica", DI: "Duplex I classis",
    DII: "Duplex II classis", OCT_PRIV: "Dies Octava privilegiata",
    OCT_COMM: "Dies Octava communis", DMAJ: "Duplex majus",
    DMIN: "Duplex minus", SD: "Semiduplex",
    INFRA_PRIV: "Dies infra Octavam privilegiatam",
    INFRA_COMM: "Dies infra Octavam communem",
}
# Octave days have one column, "Die Octava duplici majori"
COLUMN = {
    SIMPLE: "Die Octava vel Festo simplici", LADY: "S. Maria in Sabbato",
    INFRA_COMM: "Die infra Oct. communem",
    INFRA_PRIV: "Die infra Oct. privilegiatam", SD: "Semiduplici",
    DMIN: "Duplici minori", DMAJ: "Duplici majori",
    OCT_COMM: "Die Octava duplici majori", OCT_PRIV: "Die Octava duplici majori",
    DII: "Duplici II classis", DI: "Duplici I classis",
    SUNDAY: "Dominica vel Vigilia Epiphaniae",
    EPIPHANY_VIGIL: "Dominica vel Vigilia Epiphaniae",
}
assert set(ROW.values()) == set(CONC_ROWS) and set(COLUMN.values()) == set(CONC_COLUMNS)

# NOT.9: in concurrence both have the privileges of a day within a common octave
FRIDAY_AFTER_ASCENSION_OCTAVE = "de_Easter_6_f6"
VIGIL_OF_PENTECOST = "V_Pentecost"
# NOT.15: Advent and Lent ferias are commemorated at Vespers; the Ember days
# (ids "Ember_*") and the Rogations at Lauds only
SEASONAL_FERIAS = ("de_Advent", "de_Lent", "de_Passion", "de_Palm", "de_AshWed")
LORD = 1  # digit 4 of `nobility`
# days within the octaves of Easter and Pentecost whose ids do not say so
OCTAVE_BY_ID = {"WhitSaturday": "8Easter", "Ember_Pent_4": "8Pent",
                "Ember_Pent_6": "8Pent", "Ember_Pent_s": "8Pent"}


@dataclass(frozen=True, slots=True)
class Concurrence:
    code: int  # the code of the cell, or of the rule that decided (0: none)
    of: Optional[str]  # id of the office whose Vespers are said; None: undecided
    commemoration: Optional[str]  # id of the office commemorated
    from_chapter: bool  # of the following "a Capitulo", the psalms of the preceding
    citations: tuple
    basis: str  # as for trace.Decision


def classify(f: Feast) -> str:
    """The kind of office for concurrence, from rank and id (see nobility.md)."""
    r, v = f.rank_numeric, f.rank_verbose
    if f.id in (VIGIL_OF_PENTECOST, FRIDAY_AFTER_ASCENSION_OCTAVE):
        return INFRA_COMM
    if f.id == "V_Epiphany":
        return EPIPHANY_VIGIL
    if "Vig" in v.split() or v.split()[-1:] == ["v"]:
        return FERIA  # the other vigils have no I Vespers and no concurrence
    # rank 9 also holds a Sunday within a privileged octave
    if (r in (1, 8, 12) or (r == 9 and f.id.startswith("D_"))) and v.startswith("sd"):
        return SUNDAY
    if r in (1, 2, 5, 6, 7) or (r == 3 and v.startswith("d")):
        return DI
    if r == 3:
        return INFRA_PRIV if v.startswith("sd") else FERIA
    return {4: OCT_PRIV, 9: INFRA_PRIV, 10: DII, 11: DMAJ, 13: OCT_COMM,
            14: DMAJ, 15: DMIN, 16: SD, 17: INFRA_PRIV, 18: INFRA_COMM,
            19: FERIA, 20: SIMPLE, 21: LADY, 22: SIMPLE, 23: FERIA}[r]


def octave_of(f: Feast) -> Optional[str]:
    """The octave a day within an octave belongs to, from its id (the ids of the
    temporal octaves "8_Epiph_f3", of generated ones "2_in_8_SacredHeart" and
    "feast_oct_3"); None when the id does not say."""
    if f.id in OCTAVE_BY_ID:
        return OCTAVE_BY_ID[f.id]
    if "_oct_" in f.id:
        return f.id.split("_oct_")[0]
    named = re.search(r"(?:in_8|^S_8)_([A-Za-z]+)", f.id)
    if named:
        return named.group(1)
    if f.id.startswith("8") and "_f" in f.id:
        return f.id.rsplit("_f", 1)[0]
    return None


def _result(code, of, commemoration, citations, from_chapter=False):
    of_id = of.id if of else None
    return Concurrence(
        code, of_id, commemoration.id if commemoration else None,
        from_chapter, tuple(citations),
        basis_for(citations) if of_id else "undecided")


def concurrence(preceding: Feast, following: Feast) -> Concurrence:
    p, f = classify(preceding), classify(following)
    nine_lessons = p not in (SIMPLE, LADY, FERIA, INFRA_PRIV, INFRA_COMM)

    # RG.11.8, RG.11.9: a Simple, and a feria, have no II Vespers; our Lady on
    # Saturday is followed by a Sunday, which no paragraph speaks of
    if p == SIMPLE:
        return _result(1, following, None, ("RG.11.8",))
    if p == FERIA:
        # a feria followed by a feria: the preceding one's Vespers
        return (_result(2, preceding, None, ("RG.11.9",)) if f == FERIA
                else _result(1, following, None, ("RG.11.9",)))
    if p == LADY:
        return _result(1, following, None, ())

    # NOT.12: a Sunday anticipated on the Saturday has no II Vespers
    if p == SUNDAY and preceding.date.weekday() != 6:
        return _result(1, following, None, ("NOT.12",))

    # RG.11.3: a feria after an office of nine lessons is nothing, but in Advent
    # and Lent (NOT.15) it is commemorated, though not after a Sunday
    if f == FERIA:
        cited = ("RG.11.3",) if nine_lessons else ()
        if following.id.startswith(SEASONAL_FERIAS) and p != SUNDAY:
            return _result(4, preceding, following, ("RG.11.3", "NOT.15"))
        return _result(2, preceding, None, cited)

    row, column = ROW[p], COLUMN[f]
    cell = f"CONC[{row}, {column}]"
    code = CONCURRENCE[CONC_ROWS.index(row)][CONC_COLUMNS.index(column)]
    cited = [cell]
    if INFRA_COMM in (p, f) and (
            {preceding.id, following.id}
            & {VIGIL_OF_PENTECOST, FRIDAY_AFTER_ASCENSION_OCTAVE}):
        cited.append("NOT.9")

    # DA.6.2, NOT.10: a minor Sunday yields its Vespers to a feast of the Lord,
    # even a Double of the Lord's secondary kind, and to a privileged octave day
    # of the Lord, but not to an octave day that is not privileged (OCT_COMM)
    if (p == SUNDAY and preceding.rank_numeric == 12
            and f in (DI, DII, DMAJ, DMIN, SD, OCT_PRIV)
            and following.nobility[3] == LORD):
        cited = ["DA.6.2", "NOT.10"] + (cited if code == 3 else [])
        code = 3

    if code == 0:
        # the table has no concurrence of one day within an octave with the next
        # day of the same octave: the octave goes on, and the day's Vespers
        # are its own
        octave = octave_of(preceding)
        if p == f and octave and octave == octave_of(following):
            return _result(0, preceding, None, cited)
        return _result(0, None, None, cited)
    first, second = (preceding, following)
    from_chapter = False
    if code == 5:
        # DA.2.2 (e), the proper feast, does not apply in concurrence
        keys = precedence(first)[:-1], precedence(second)[:-1]
        if keys[0] != keys[1]:
            winner, loser = (first, second) if keys[0] < keys[1] else (second, first)
            cited.append("DA.2.1")
        else:
            # RG.11.2: equal, from the Chapter of the following, the preceding
            # commemorated
            winner, loser, from_chapter = second, first, True
            cited.append("RG.11.2")
    else:
        winner = second if code in (1, 3) else first
        loser = first if winner is second else second
    commemoration = loser if code in (3, 4, 5) else None
    # DA.6.4, NOT.8: of one Person, the nobler alone, or when equal the
    # preceding alone; the Lord's different mysteries keep the commemoration
    if commemoration and same_person(first, second):
        cited.append("DA.6.4")
        commemoration = None
        if from_chapter:
            winner, from_chapter = first, False
    return _result(code, winner, commemoration, cited, from_chapter)
