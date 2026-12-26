"""Commemorations: their order (DA.7.5) and the Hours they are made at
(DA.7.1, DA.7.2, RG.9.7).

Two pure functions, like concurrence(); the calendar does not call them yet and
nothing is written to the trace (docs/rubrics/commemorations.md).

    order_number(office)           the number of DA.7.5 (1-13), None if the
                                   list does not name it
    order(items)                   sort commemorations, DA.7.5
    hours(day, other, relation)    at which Hours `other` is commemorated
                                   on `day`, DA.7.1 / DA.7.2 / RG.9.7
"""
import re
from dataclasses import dataclass
from typing import Optional

from ordotools.tools.concurrence import (
    DI, DII, DMAJ, DMIN, EPIPHANY_VIGIL, FERIA, FRIDAY_AFTER_ASCENSION_OCTAVE,
    INFRA_COMM, INFRA_PRIV, LADY, LORD, OCT_COMM, OCT_PRIV, SD, SEASONAL_FERIAS,
    SIMPLE, SUNDAY, classify)
from ordotools.tools.feast import Feast
from ordotools.tools.rank import is_primary_double_i_universal, precedence
from ordotools.tools.trace import basis_for

VESPERS_I, LAUDS, VESPERS_II = "vespers_i", "lauds", "vespers_ii"
ALL_HOURS = (VESPERS_I, LAUDS, VESPERS_II)
PRECEDING, FOLLOWING, OCCURRING = "preceding", "following", "occurring"

# The "days within the octave of Epiphany or Corpus Christi" of DA.7.5 no. 2
# (ids "8_Epiph_f2", "8_Epiphany", "3_in_8_CorpusChristi", "8_CorpusChristi")
_NUMBER_2 = re.compile(r"^8_Epiph|8_CorpusChristi$")
# feasts of the Lord that beat a minor Sunday (DA.4.5): the Doubles, by rank
LORDS_FEAST_RANKS = (2, 5, 6, 7, 10, 11, 14, 15)


@dataclass(frozen=True, slots=True)
class Hours:
    hours: tuple  # the Hours, from ALL_HOURS; () when none (or undecided)
    citations: tuple
    basis: str  # as for trace.basis_for; "undecided" when no paragraph says


def is_vigil(f: Feast) -> bool:
    return "Vig" in f.rank_verbose.split() or f.rank_verbose.split()[-1:] == ["v"]


def order_number(f: Feast) -> Optional[int]:
    """The number of DA.7.5 the office comes under; None where the list does
    not name it (Our Lady on Saturday, an ordinary feria, the octave days of
    Easter and Pentecost, which are never commemorated)."""
    r = f.rank_numeric
    if f.id == FRIDAY_AFTER_ASCENSION_OCTAVE:
        return 9
    if is_vigil(f):
        return 1 if f.id == "V_Epiphany" else (11 if r == 19 else None)
    kind = classify(f)
    if kind in (SUNDAY, EPIPHANY_VIGIL) or _lord_before_sunday(f) == 1:
        return 1
    if _NUMBER_2.search(f.id) and r in (4, 9):
        return 2
    return {DI: 4, DII: 4, DMAJ: 4, DMIN: 5, SD: 6, OCT_COMM: 3}.get(kind) or {
        17: 7, 18: 8, 20: 12, 22: 13}.get(r) or (
        10 if r == 19 else None)  # a major feria (the vigils are above)


def _lord_before_sunday(f: Feast) -> int:
    """0 a major Sunday, 1 a feast of the Lord that beats a minor Sunday, 2 the
    minor Sunday and the Vigil of Epiphany (DA.7.5 no. 1, DA.4.5)."""
    if f.rank_numeric in (1, 8):
        return 0
    if (len(f.nobility) > 3 and f.nobility[3] == LORD
            and f.rank_numeric in LORDS_FEAST_RANKS):
        return 1
    return 2


@dataclass(frozen=True, slots=True)
class Item:
    office: Feast
    # "I" or "II" Vespers for the commemoration of a concurring office,
    # None for an office of the day itself
    vespers: Optional[str] = None


def order(items) -> list:
    """Sort commemorations, first to last, as DA.7.5 says:

    1. at Vespers, the concurring office first, whatever its rite and dignity;
    2. by the numbers 1-13 (`order_number`); a Lord's feast stands before a
       minor Sunday and the Vigil of Epiphany within no. 1;
    3. within a number, the nobler by Title II (`precedence`, DA.2.1);
    4. if equal, I Vespers before II Vespers (the "simplificatis Officiis" of
       the paragraph, applied to every equal pair), then the order given.

    Offices the list does not name go last, in the order given."""
    def key(item):
        f = item.office
        n = order_number(f)
        return (0 if item.vespers == "concurring" else 1,
                n is None, n or 0,
                _lord_before_sunday(f) if n == 1 else 0,
                precedence(f),
                0 if item.vespers == "I" else 1)
    return sorted(items, key=key)  # sorted() is stable


def _result(hours, *citations) -> Hours:
    return Hours(tuple(hours), citations, basis_for(citations))


def _undecided() -> Hours:
    return Hours((), (), "undecided")


def _anticipated_sunday(f: Feast) -> bool:
    # a Sunday office kept on a Saturday (NOT.12)
    return classify(f) == SUNDAY and f.date.weekday() != 6


def _seasonal_feria(f: Feast) -> bool:
    return classify(f) == FERIA and f.id.startswith(SEASONAL_FERIAS)


def _feria_hours(f: Feast) -> Optional[tuple]:
    """RG.9.7: Advent and Lent ferias at both Vespers and Lauds; the Ember
    days, the Rogation Monday and vigils at Lauds only."""
    if _seasonal_feria(f):
        return ALL_HOURS
    if f.id.startswith(("Ember_", "Rogation_")) and not is_vigil(f):
        return (LAUDS,)
    return None


def hours(day: Feast, other: Feast, relation: str) -> Hours:
    """At which Hours of `day`, a Double of the I class (DA.7.1) or the II class
    (DA.7.2), `other` is commemorated.

    relation `preceding`: `other` is the day before, commemorated at I Vespers
    of `day`; `following`: the day after, at II Vespers; `occurring`: `other`
    is kept from `day` (impeded by it) and is commemorated at the Hours
    returned. Whether the preceding or following office is commemorated at all
    is this paragraph's question; whose Vespers it is, concurrence()'s.

    The other days are left undecided for `preceding` and `following`, and for
    `occurring` outside the kinds RG.9.7 names (docs/rubrics/commemorations.md).
    An empty `hours` with citations is an office the paragraph does not
    commemorate; with none, undecided."""
    kd, ko = classify(day), classify(other)
    cite = "DA.7.1" if kd == DI else "DA.7.2" if kd == DII else None
    if cite is None:
        return _occurring_by_rg(other, ko) if relation == OCCURRING else _undecided()

    if relation == FOLLOWING:
        # always, except a day within a non-privileged octave and a Simple
        if ko in (INFRA_COMM, SIMPLE, LADY):
            return _result((), cite)
        if ko == FERIA and not _seasonal_feria(other):
            return _result((), "RG.11.3")  # nothing, as in concurrence()
        return _result((VESPERS_II,), cite)

    if relation == PRECEDING:
        if ko in (SIMPLE, LADY):
            return _result((), "RG.11.8")  # no II Vespers to concur with
        if kd == DI:
            sunday = (ko == SUNDAY and not _anticipated_sunday(other)
                      and not day.id.endswith(("Christmas", "Epiphany")))
            ok = (sunday or ko in (OCT_PRIV, INFRA_PRIV, DI, DII)
                  or _seasonal_feria(other))
            return _result((VESPERS_I,) if ok else (), cite)
        # DII
        if day.id == "Circumcision" and ko in (SUNDAY, DMAJ, DMIN):
            return _undecided()  # DA.7.2 "et ... etiam", see the document
        if (ko == SUNDAY and _anticipated_sunday(other)
                and other.id.startswith(("D_Pent", "D_UltPent"))):
            return _result((), cite)  # the XXIII Sunday after Pentecost †
        if ko in (SD, INFRA_COMM) or (ko == FERIA and not _seasonal_feria(other)):
            return _result((), cite)
        return _result((VESPERS_I,), cite)

    # occurring: the office kept from `day`
    lord_on_sunday = ko in (DI, DII, DMAJ, DMIN, SD) and (
        other.nobility[3] == LORD
        and (day.date.weekday() == 6 or day.id == "V_Epiphany"))
    if ko in (DI, DII, DMAJ, DMIN, SD, OCT_COMM):
        # extra the primary feasts of the Lord of the I class (Easter,
        # Pentecost, Christmas, ...): nothing of Doubles and Semidoubles
        if kd == DI and is_primary_double_i_universal(day) and (
                day.nobility[3] == LORD):
            return _result((), cite)
        # else at Lauds only; both Vespers too if of the Lord on a Sunday
        return _result(ALL_HOURS if lord_on_sunday else (LAUDS,), cite)
    if ko in (SUNDAY, EPIPHANY_VIGIL):
        if kd == DII and ko == SUNDAY and other.rank_numeric != 12:
            return _undecided()  # DA.7.2 names only the minor Sunday
        if _anticipated_sunday(other):
            return _result((VESPERS_I, LAUDS), cite)  # not II Vespers (DA.7.1)
        return _result(ALL_HOURS, cite)
    if ko in (OCT_PRIV, INFRA_PRIV):
        return _result(ALL_HOURS, cite)
    if ko == FERIA and not is_vigil(other):
        h = _feria_hours(other)
        return _result(h, cite, "RG.9.7") if h else _result((), cite)
    if kd == DI and (ko in (SIMPLE, LADY, INFRA_COMM) or is_vigil(other)):
        return _result((), cite)  # not in the list of DA.7.1 (RG.9.4, RG.9.5)
    # DA.7.2 commemorates a common Vigil and a Simple (not at I Vespers), but
    # RG.9.6 says Lauds only and DA overrides RG: the Hours are left open
    return _undecided()


def _occurring_by_rg(other: Feast, ko: str) -> Hours:
    """RG.9.7 for a day below the Doubles of the II class (the other days are
    not undecided in the paragraph, only unspecified here)."""
    if ko in (SUNDAY, OCT_PRIV, INFRA_PRIV, INFRA_COMM):
        return _result(ALL_HOURS, "RG.9.7")  # Sundays and octaves
    if ko == SIMPLE:
        return _result((VESPERS_I, LAUDS), "RG.9.7")
    h = _feria_hours(other)
    if h:
        return _result(h, "RG.9.7")
    return _undecided()
