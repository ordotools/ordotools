"""The office lines of the ordo, one day at a time (docs/rubrics/office_lines.md).

office_lines(day, following) answers, for `day` and the office of the next day,
each line of the ordo with the rubrics behind it. Like concurrence() and
order(), a pure function the calendar does not call yet: no day's result
changes and nothing is written to the trace.

A `Line` has the text as the ordo prints it, the `citations` and the `basis`
(as trace.basis_for). `undecided` is a line no paragraph settles; its text says
what is missing, never a guess. `supplied` is what the calendar data carries.
"""
import re
from dataclasses import dataclass
from typing import Optional

from ordotools.tools.commemoration_order import (
    LAUDS, OCCURRING, VESPERS_II, Item, hours, is_vigil, order)
from ordotools.tools.concurrence import (
    DI, DII, DMAJ, DMIN, EPIPHANY_VIGIL, FERIA, FRIDAY_AFTER_ASCENSION_OCTAVE,
    INFRA_COMM, INFRA_PRIV, LADY, OCT_COMM, OCT_PRIV, SD, SEASONAL_FERIAS,
    SIMPLE, SUNDAY, VIGIL_OF_PENTECOST, classify, concurrence, octave_of)
from ordotools.tools.commemorations import office_commemorations
from ordotools.tools.feast import Feast
from ordotools.tools.helpers import days, easter
from ordotools.tools.trace import basis_for

# Persons (digit 4 of nobility) of DA.1.2: the Lord, our Lady, Angels, the
# Apostles and Evangelists; 4 is St John the Baptist and St Joseph (the data
# gives prophets and patriarchs one digit, so a Double of another prophet
# would also read as festive: no such office is in the calendar)
FESTIVE_PERSONS = (1, 2, 3, 4, 5)
DOUBLES = (DI, DII, DMAJ, DMIN, OCT_PRIV, OCT_COMM)  # RG.1.1: an octave day is Double
OCTAVES = (OCT_PRIV, OCT_COMM, INFRA_PRIV, INFRA_COMM)
NINE_LESSONS = (SUNDAY, DI, DII, DMAJ, DMIN, SD, OCT_PRIV, OCT_COMM,
                INFRA_PRIV, INFRA_COMM, EPIPHANY_VIGIL)


@dataclass(frozen=True, slots=True)
class Line:
    text: str
    citations: tuple = ()
    basis: str = "undecided"


def line(text: str, *citations: str, basis: Optional[str] = None) -> Line:
    return Line(text, citations, basis or basis_for(citations))


def undecided(what: str, *citations: str) -> Line:
    """A line no paragraph settles; any citations are the nearest ones, kept
    for the reader, not as the reason."""
    return Line(f"undecided: {what}", citations, "undecided")


@dataclass(frozen=True, slots=True)
class OfficeLines:
    id: str
    rank: Line  # rank and colour
    scheme: Line  # A festive, B weekday
    matins: Line  # Nocturns, psalms, lessons
    ninth: Optional[Line]  # the ninth lesson, when it is not the office's own
    lauds: Line  # separate from Matins, with its commemorations
    prime: Line  # Preces, Athanasian Creed
    suffrages: Line
    vespers: Line
    compline: Line  # A or B
    doxology: Optional[Line]  # seasonal hymn doxology
    mtv: Optional[Line]  # mutatur tertius versus


# --- rank and colour -------------------------------------------------------

def rank_line(f: Feast) -> Line:
    """What the calendar data carries (`supplied`); the rite word is RG.1.1,
    RG.2.1, RG.3.1 in the data's own terms."""
    return line(f"{f.rank_verbose} {f.color}", basis="supplied")


# --- psalm scheme ----------------------------------------------------------

def _special_psalms(f: Feast) -> bool:
    """DA.1.2: the Vigil of the Nativity, the last three days of Holy Week and
    All Souls have their psalms "proprio loco": no scheme."""
    return f.id in ("V_Christmas", "DV_Christmas", "de_Palm_f5", "de_Palm_f6",
                    "de_Palm_fs") or "Souls" in f.id


def psalm_scheme(f: Feast) -> Line:
    """A (Sunday's psalms at Lauds, Hours and Compline, the Common's at Matins
    and Vespers) or B (the psalms of the day of the week, DA.1.3)."""
    kind = classify(f)
    person = f.nobility[3] if len(f.nobility) > 3 else 0
    if _special_psalms(f):
        return undecided("psalms are noted in their own place", "DA.1.2")
    if kind in (SUNDAY, EPIPHANY_VIGIL):
        return line("A", "DA.1.1", "DA.1.2")  # a Sunday: the Psalter's own
    if f.id in (VIGIL_OF_PENTECOST, FRIDAY_AFTER_ASCENSION_OCTAVE):
        return line("A", "DA.1.2")
    if kind in (DI, DII):
        return line("A", "DA.1.2")
    if kind == INFRA_PRIV or (kind == OCT_PRIV):
        return line("A", "DA.1.2")  # whole octaves of the Lord, universal
    if kind in (DMAJ, DMIN, SD, OCT_COMM) and person in FESTIVE_PERSONS:
        return line("A", "DA.1.2")
    return line("B", "DA.1.3" if kind != FERIA else "DA.1.1")


# --- Matins ----------------------------------------------------------------

def matins(f: Feast) -> Line:
    kind = classify(f)
    if f.id in ("Easter", "Pentecost") or octave_of(f) in ("8Easter", "8Pent"):
        return line("1 Noct, 3 ps, 3 lect", "RG.1.5", "RG.2.4")
    if _special_psalms(f) or kind == EPIPHANY_VIGIL:
        return undecided("Matins of this day are noted in their own place")
    if kind == SUNDAY:
        # RG.2.4 (the bracketed text): eighteen psalms, three Nocturns
        return line("3 Noct, 18 ps, 9 lect", "RG.2.4")
    if kind in (DI, DII, DMAJ, DMIN, OCT_PRIV, OCT_COMM):
        return line("3 Noct, 9 ps, 9 lect", "RG.1.5")
    if kind in (SD, INFRA_PRIV, INFRA_COMM):
        return line("3 Noct, 9 ps, 9 lect", "RG.2.4")
    # a Simple, Our Lady on Saturday (RG.3.1, DA.1.6) and a feria (RG.3.1)
    return line("1 Noct, 12 ps, 3 lect", "RG.3.1", "RG.3.4")


def _office(c, date) -> Optional[Feast]:
    """The office a commemoration names: the one rank() kept, or one built
    from the calendar's data. None when neither (seasonal ones are ints)."""
    if c.feast is not None:
        return c.feast
    from ordotools.tools.repositories.feasts_repo import FeastsRepository
    repo = FeastsRepository()
    try:
        d = repo.get_feast(str(c.id))
    finally:
        repo.conn.close()
    if not d:
        return None
    return Feast(id=str(d["id"]), date=date, rank_numeric=d["rank"][0],
                 rank_verbose=d["rank"][1], color=d["color"],
                 nobility=d["nobility"] or [])


def _commemorated(day: Feast) -> list:
    """The offices commemorated with `day` (not the Mass orations 999xx, nor
    what has no office), in the order of DA.7.5."""
    offices = []
    for c in office_commemorations(day):
        o = _office(c, day.date)
        if o is not None:
            offices.append(o)
    return [i.office for i in order([Item(o, False) for o in offices])]


def ninth_lesson(day: Feast, offices: list) -> Optional[Line]:
    """The ninth lesson of an Office of nine lessons that is of a commemorated
    Simple (RG.9.10), or of a commemorated Sunday's homily (RG.9.9), or of a
    Vigil's (RG.6.1). The first office of the order that has one. None where
    the day has three lessons or nothing is commemorated that gives one."""
    kind = classify(day)
    if kind not in NINE_LESSONS:
        return None
    for o in offices:
        ko = classify(o)
        if ko == SUNDAY:
            if kind == SUNDAY:
                continue
            return line(f"9 lect de Hom Dom ({o.id})", "RG.9.9")
        if is_vigil(o) and o.rank_numeric == 19:
            return line(f"9 lect de Hom Vig ({o.id})", "RG.6.1")
        if ko == SIMPLE:
            # RG.9.10: not on Sundays with a ninth Responsory
            if kind == SUNDAY:
                continue
            return line(f"9 lect de {o.id}", "RG.9.10")
    return None


# --- Lauds, Prime, Suffrages ------------------------------------------------

def lauds(day: Feast, offices: list) -> Line:
    """Lauds, with the commemorations that are made at Lauds. Where hours()
    does not decide (the day is below the II class and not one of the kinds of
    RG.9.7), the commemoration the calendar kept is listed, marked `?`."""
    names, cites, guess = [], set(), False
    for o in offices:
        h = hours(day, o, OCCURRING)
        if h.basis == "undecided":
            names.append(f"{o.id}?")
            guess = True
        elif LAUDS in h.hours:
            names.append(o.id)
            cites.update(h.citations)
    text = "Laudes" + (f" com {', '.join(names)}" if names else "")
    return Line(text, tuple(sorted(cites)),
                "undecided" if guess and not cites else basis_for(cites) if cites
                else "undecided" if guess else "source")


def _doubles_or_octave_commemorated(offices) -> bool:
    return any(classify(o) in DOUBLES + (INFRA_PRIV, INFRA_COMM) for o in offices)


def _preces_kind(day: Feast, offices: list) -> tuple:
    """(text, citations): the Preces at Prime and Compline."""
    kind = classify(day)
    if _ferial_preces(day, kind):
        return "Preces fer", ("RG.34.3",)
    if (kind in DOUBLES or kind in (INFRA_PRIV, INFRA_COMM) or kind == EPIPHANY_VIGIL
            or day.id in (FRIDAY_AFTER_ASCENSION_OCTAVE, "de_Easter_6_fs")):
        return "", ("RG.34.2",)
    if kind == SUNDAY and _doubles_or_octave_commemorated(offices):
        return "", ("DA.8.3",)
    if kind in (FERIA, LADY, SIMPLE) and _doubles_or_octave_commemorated(offices):
        return "", ("DA.8.3",)
    return "Preces Dom", ("RG.34.2",)


def _ferial_preces(day: Feast, kind: str) -> bool:
    """RG.34.3: the ferias of Advent, Lent, the Ember days and fasted Vigils
    (not the Vigils of the Nativity and Pentecost, nor the Pentecost Embers)."""
    if kind != FERIA or day.id in ("V_Christmas", "DV_Christmas", VIGIL_OF_PENTECOST):
        return False
    if day.id.startswith("Ember_Pent"):
        return False
    return (day.id.startswith(SEASONAL_FERIAS) or day.id.startswith("Ember")
            or (is_vigil(day) and day.rank_numeric == 19))


def prime(day: Feast, offices: list) -> Line:
    """Preces and the Athanasian Creed at Prime."""
    kind = classify(day)
    easter_ = easter(day.date.year)
    preces, cites = _preces_kind(day, offices)
    parts = [preces] if preces else []
    creed_day = (kind == SUNDAY and re.match(r"D_(Epiph|Pent)_\d", day.id)
                 and day.date != easter_ + days(63)) or day.id == "Trinity"
    if creed_day and not (kind == SUNDAY and _doubles_or_octave_commemorated(offices)):
        parts.append("Symb Ath")
        cites += ("DA.8.2", "RG.33.2")
    elif kind == SUNDAY and _doubles_or_octave_commemorated(offices):
        cites += ("DA.8.3",)
    return line("Prime" + "".join(f" {p}" for p in parts), *dict.fromkeys(cites))


def suffrages(day: Feast, offices: list) -> Line:
    """The common Commemorations at Lauds and Vespers (RG.35.1): from the
    Octave of Epiphany to Passion Sunday and from the Octave of Pentecost to
    Advent, not in a Double nor within an octave; in Paschal time only the
    Cross (RG.35.2). DA.8.3 omits them where a Double or octave is
    commemorated on a Sunday or feria. The Sundays and days of an octave of a
    local feast are met through its commemoration, not by date."""
    kind, date, e = classify(day), day.date, easter(day.date.year)
    if kind in DOUBLES or kind in (INFRA_PRIV, INFRA_COMM):
        return line("", "RG.35.1")
    if kind in (SUNDAY, FERIA, LADY, SIMPLE) and _doubles_or_octave_commemorated(offices):
        return line("", "DA.8.3")
    if e + days(8) <= date <= e + days(48):  # RG.35.2: Paschal time
        return line("Suff: com Cruce", "RG.35.2")
    # from the Octave of Epiphany (14 January) to Passion Sunday exclusive, and
    # from the Octave of Pentecost to Advent exclusive
    winter = (date.month == 1 and date.day >= 14) or (
        date.month > 1 and date < e - days(14))
    summer = e + days(56) <= date < _advent(date.year)
    return line("Suff", "RG.35.1") if winter or summer else line("", "RG.35.1")


def _advent(year: int):
    """The first Sunday of Advent: three weeks before the Sunday before 25 December."""
    from datetime import datetime
    xmas = datetime(year, 12, 25)
    return xmas - days((xmas.weekday() + 1) % 7 or 7) - days(21)


# --- Vespers, Compline -----------------------------------------------------

def vespers_and_compline(day: Feast, following: Feast, offices: list) -> tuple:
    """Vespers by concurrence(); Compline is of the office whose Vespers are
    said (RG.1.3: the Office runs from I Vespers to the Compline of the next
    day), with its scheme, A or B."""
    c = concurrence(day, following)
    if c.of is None:
        return (undecided("concurrence of this pair", *c.citations),
                undecided("follows the Vespers"))
    of = day if c.of == day.id else following
    prefix = "2 Vesp" if of is day else "Vesp"
    text = f"{prefix} de {'Dom' if classify(of) == SUNDAY else of.id}"
    if c.from_chapter:
        text = f"{prefix} a cap de {of.id}"
    if c.commemoration:
        text += f" com {c.commemoration}"
    # at II Vespers of the day, the day's own commemorations at Vespers
    if of is day:
        extra = [o.id for o in offices
                 if VESPERS_II in hours(day, o, OCCURRING).hours]
        if extra:
            text += " com " + ", ".join(extra)
    scheme = psalm_scheme(of)
    if scheme.basis == "undecided":
        comp = undecided("psalms of the office are noted in their own place", *scheme.citations)
    else:
        comp = line(f"Cpl {scheme.text}", "RG.1.3", *scheme.citations)
    return Line(text, c.citations, c.basis), comp


# --- hymn doxology ---------------------------------------------------------

def doxology(day: Feast) -> Optional[Line]:
    """The doxology the season gives the hymns (RG.20.4-8). The proper one of
    the office (DA.8.1), our Lady's, and Easter week's own hymns are not
    decided here."""
    d, e = day.date, easter(day.date.year)
    corpus = e + days(60)
    if (d.month == 12 and d.day >= 25) or (d.month == 1 and d.day <= 5):
        return line("dox Qui natus es", "RG.20.4")
    if d.month == 1 and 6 <= d.day <= 13:
        return line("dox Qui apparuisti", "RG.20.5")
    if corpus <= d <= corpus + days(7):
        return line("dox Qui natus es", "RG.20.4")
    if e + days(7) <= d <= e + days(38):
        return line("dox Deo Patri", "RG.20.6")
    if e + days(39) <= d <= e + days(48):
        return line("dox Qui victor", "RG.20.7")
    if e + days(49) <= d <= e + days(56):
        return line("dox Deo Patri", "RG.20.6")
    if d.month == 8 and d.day == 6:
        return line("dox Qui te revelas", "RG.20.8")
    return None


def mtv(day: Feast) -> Optional[Line]:
    """`mtv`, mutatur tertius versus: it is in the data's rite word, so it is
    `supplied`, no paragraph."""
    if re.search(r"\bmtv\b", day.rank_verbose):
        return line("(mtv)", basis="supplied")
    return None


def office_lines(day: Feast, following: Feast) -> OfficeLines:
    offices = _commemorated(day)
    vespers, compline = vespers_and_compline(day, following, offices)
    dox = doxology(day)
    # the evening Hours of the following office's Vespers take the season of
    # the following day (the sample ordo: the Compline of the Vigil of the
    # Ascension ends "Qui victor"); RG.20 gives the season by day
    after = doxology(following)
    if vespers.text.startswith("Vesp ") and after and (not dox or after.text != dox.text):
        dox = Line(f"{dox.text if dox else 'dox -'}; ab Vesp {after.text}",
                   tuple(dict.fromkeys((dox.citations if dox else ()) + after.citations)),
                   after.basis)
    return OfficeLines(
        id=day.id, rank=rank_line(day), scheme=psalm_scheme(day),
        matins=matins(day), ninth=ninth_lesson(day, offices),
        lauds=lauds(day, offices), prime=prime(day, offices),
        suffrages=suffrages(day, offices), vespers=vespers,
        compline=compline, doxology=dox, mtv=mtv(day))
