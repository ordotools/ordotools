from ordotools.tools.feast import Feast
from ordotools.tools.feast import Commemoration
from ordotools.tools.tables import OCCURRENCE, OCC_COLUMNS, OCC_ROWS
from dataclasses import replace
from ordotools.tools.trace import PENDING, TRACE, basis_for, record
import logging
import re


def sort_criterion(e):
    return e.rank_numeric


def sorted_feasts(one: Feast, two: Feast) -> list:
    feasts = [one, two]
    feasts.sort(key=sort_criterion)
    return feasts


BLESSED_VIRGIN = 2  # digit 4 of `nobility`: the person of a feast


def same_person(one: Feast, two: Feast) -> bool:
    """DA.4.7: two feasts, or a feast and an octave, of the same Person.

    The data names a person only by kind (`nobility` digit 4: 8 is every
    confessor bishop), so only the Blessed Virgin, one Person, can be told
    here. Our Lady on Saturday is no feast of hers. Not told: Ss. Peter and
    Paul (the Commemoration of St Paul within their octave), St Joseph and the
    Baptist, whose feasts do not meet in the data; the Lord, whose feasts are
    "diverse mysteries" and keep their commemoration (the exception of
    DA.4.7).
    """
    return (all(len(f.nobility) > 3 and f.nobility[3] == BLESSED_VIRGIN
                and f.id != "lady_saturday" for f in (one, two)))


# TAB.duplicia-i-classis-primaria: the primary feasts of the Lord of the I class
# of the universal Church (Christmas, Epiphany, Easter with the three days
# before and two after, Ascension, Pentecost with two days after, Trinity,
# Corpus Christi, the Sacred Heart, Christ the King)
PRIMARY_LORD = frozenset("""
    Christmas Epiphany de_Palm_f5 de_Palm_f6 de_Palm_fs Easter 8Easter_f2
    8Easter_f3 Ascension Pentecost 8Pent_f2 8Pent_f3 Trinity CorpusChristi
    SacredHeart ChristKing""".split())
# Doubles, Semidoubles and Simples: what DA.7.1 does not commemorate "extra
# Festa primaria Domini I classis". A Sunday, a privileged octave, the Vigil of
# Epiphany and a major feria (ranks 1-4, 8, 9, 12, 17, 19) still are.
NOT_COMMEMORATED_ON_PRIMARY = frozenset((5, 6, 7, 10, 11, 13, 14, 15, 16, 20, 22))


def commemorate(feast: Feast, commemoration: Feast) -> Feast:
    # DA.7.1: on a primary feast of the Lord of the I class nothing is
    # commemorated of a Double, Semidouble or Simple. The impeded office is
    # omitted, with what it held
    if (feast.id in PRIMARY_LORD
            and commemoration.rank_numeric in NOT_COMMEMORATED_ON_PRIMARY):
        record(feast.date, "occurrence", "omitted", feast.id,
               commemoration.id, ("DA.7.1",))
        return feast
    # DA.4.7: of two feasts or an octave of the same Person, the nobler is
    # kept and the commemoration of the other is omitted. What the other held
    # still stays with the day
    omit = same_person(feast, commemoration)
    if omit:
        record(feast.date, "occurrence", "omitted", feast.id,
               commemoration.id, ("DA.4.7",))
    # Create a lightweight dictionary representation for the commemoration
    com_data = {
        "id": commemoration.id,
        "rank": [commemoration.rank_numeric, commemoration.rank_verbose],
        "infra_octave_name": commemoration.infra_octave_name,
        "day_in_octave": commemoration.day_in_octave,
        "color": commemoration.color,
        "mass": commemoration.mass_properties,
        "vespers": commemoration.vespers,
        "nobility": commemoration.nobility,
        "office_type": commemoration.office_type,
    }

    # Append to the list instead of fixed slots
    if not omit:
        feast.commemorations.append(
            Commemoration(commemoration.id, feast=commemoration))

    # What the commemorated office held is ranked against the holder as well:
    # DA.4.7 omits one of the same Person, and the holder itself or one
    # already held is not repeated. One noted in data (no office) is kept
    held = {str(c.id) for c in feast.commemorations} | {str(feast.id)}
    for c in commemoration.commemorations:
        if str(c.id) in held:
            continue
        if c.feast and same_person(feast, c.feast):
            record(feast.date, "occurrence", "omitted", feast.id, c.id,
                   ("DA.4.7",))
            continue
        feast.commemorations.append(c)
        held.add(str(c.id))

    return feast


transferred_feasts = []
FRIDAY_AFTER_ASCENSION_OCTAVE = "de_Easter_6_f6"
ALL_SOULS = "commemorationeomniumfideliumdefunctorum"


def transfer(feast: Feast, transferred: Feast) -> Feast:
    logging.debug(f"Transferring {transferred.id}")
    # transferred.date += days(1)  # this will mess up the merge function
    # DA.4.8: find_octave() still counts from here after `date` has moved
    transferred.proper_date = transferred.proper_date or transferred.date
    # RG.10.9: a commemoration noted in the feast's own data (one with no
    # office of its own, see release()) is not transferred with it; it is made
    # on its own day, here, in the office that impeded the feast.
    # ponytail: not ranked against `feast`, as commemorate() does not either
    # (TODO.md); no current data reaches this
    stay = [c for c in transferred.commemorations if not c.feast]
    transferred.commemorations[:] = [c for c in transferred.commemorations if c.feast]
    held = {str(c.id) for c in feast.commemorations}
    feast.commemorations.extend(c for c in stay if str(c.id) not in held)
    if transferred_feasts:
        for i, transfer in enumerate(transferred_feasts):
            if transferred.id == transfer.id:
                transferred_feasts.pop(i)
    transferred_feasts.append(transferred)
    return feast


# digit 6, DA.2.2(e): 1 proper, 0 the universal Church's, 2 granted to some
# places by mere indult. Smaller is nobler, so they are reordered here
PROPER = {1: 0, 0: 1, 2: 2}

# digit 4: DA.2.1(d) orders persons only down to the Evangelists (5). From the
# disciples (6) to the virgins and widows (12) the data keeps each person, but
# they count as equal. 13, no person, stays below them
LAST_RANKED_PERSON = 5
NO_PERSON = 13


def precedence(feast: Feast) -> tuple:
    """The nobility digits in the order of DA.2.1, smaller being nobler. The
    data holds personal dignity (d) before primary or secondary (c), so those
    two are swapped here. Whether a special rubric lets the Seven Sorrows of
    Passiontide outrank a primary Greater Double is still open (TODO.md).

    Digit 6 is last: DA.2.2(e) applies other things being equal. It holds in
    occurrence, transfer and commemorations, NOT in concurrence (DA.2.2), so
    concurrence must leave it out.
    """
    digits = tuple(feast.nobility[i] for i in (0, 1, 2, 4))
    person = feast.nobility[3]
    if LAST_RANKED_PERSON < person < NO_PERSON:
        person = LAST_RANKED_PERSON + 1
    digits += (person,)
    # DA.2.2(e): the universal primary Doubles of the I class are proper to
    # every place. So are Sundays, ferias, vigils and privileged octaves; no
    # meeting reaches digit 6 with one, so they are not treated here
    proper = 1 if is_primary_double_i_universal(feast) else feast.nobility[5]
    return digits + (PROPER[proper],)


def caution(feast: Feast) -> int:
    """The caution that opens DA.2.1, smaller being preferred: the primary
    Doubles of the I class of the universal Church go before any particular
    feast (0); the Dedication and Title of one's own church, the principal
    Patron and the Title and holy Founder of an Order (rank 5) yield only to
    those (1); everything else (2) is left to the characters. It only says
    which is nobler, so it acts where the table asks that (codes 7 and 8):
    Sundays and privileged days keep their places in the table.
    """
    if is_primary_double_i_universal(feast):
        return 0
    return 1 if feast.rank_numeric == 5 else 2


def nobility(one: Feast, two: Feast, handler: int, cell: tuple) -> Feast:
    """Table codes 7 and 8: the office of the nobler. `cell` is the citation."""
    logging.debug(f"Ranking by nobility between {one.id} and {two.id}")
    # digit 6 is 0 for the universal Church's feasts. The caution speaks of
    # particular ones, so between two universal feasts it does not apply
    cautioned = (caution(one) != caution(two)
                 and any(f.nobility[5] for f in (one, two)))
    keys = [((caution(f),) if cautioned else ()) + precedence(f)
            for f in (one, two)]

    def decided(winner, loser):
        # The rubric for "nobler" is DA.2.1; the six numbers are defined in
        # docs/rubrics/nobility.md. Where the characters decide, only the table
        # cell is cited, because the data does not yet fully match DA.2.1. All
        # zeros means the feast has no data at all, and then nothing was really
        # decided, unless by the caution, which does not read the numbers.
        known = any(one.nobility) and any(two.nobility)
        # DA.2.1 (a) to (d) are the first five digits of precedence(); (e) is
        # the last, DA.2.2. The data agrees with them (nobility.md,
        # tests/test_nobility.py), so a tie broken by the characters cites
        # them. The caution is DA.2.1 too and comes first.
        cites = ("DA.2.1",) if cautioned else ()
        if known and not cautioned:
            cites = ("DA.2.2",) if decisive == len(keys[0]) - 1 else ("DA.2.1",)
        record(winner.date, "occurrence",
               "commemorated" if handler == 7 else "transferred",
               winner.id, loser.id,
               (cell if known or cautioned else ()) + cites)
    for decisive, (first, second) in enumerate(zip(*keys)):
        if first < second:
            if handler == 7:
                decided(one, two)
                return commemorate(one, two)
            else:
                return move(one, two, decided)
        elif first > second:
            if handler == 7:
                decided(two, one)
                return commemorate(two, one)
            else:
                return move(two, one, decided)
    else:
        # Fallback if identical: no rule picks between them
        record(one.date, "occurrence", "commemorated", one.id, two.id)
        return commemorate(one, two)


def move(feast: Feast, transferred: Feast, decided) -> Feast:
    """transfer(), recording it only the first time the office is moved."""
    if transferred.id not in PENDING:
        PENDING[transferred.id] = transferred.date
        decided(feast, transferred)
    return transfer(feast, transferred)


def is_sunday(feast: Feast) -> bool:
    return feast.id.startswith("D_") and feast.date.weekday() == 6


def is_double_i_or_ii(feast: Feast) -> bool:
    return feast.rank_verbose.startswith("d") and "I cl" in feast.rank_verbose


def is_minor_sunday(feast: Feast) -> bool:
    """A Sunday per annum (rank 12; not within a privileged octave, rank 9)."""
    return is_sunday(feast) and feast.rank_numeric == 12


# Rank 11 is the Greater Doubles of the Lord (TAB.duplicia-majora-primaria). The
# Dedication of the Basilicas of Peter and Paul is a feast of the Lord by DA.9.1
# though its `nobility` digit 4 names the Apostles. HolyFamily is a Sunday.
LORD_AT_11 = ("exaltationecrucis", "dedicationesetripauli")


def is_greater_feast_of_the_lord(feast: Feast) -> bool:
    """DA.4.2: a feast of nine lessons of the Lord, not an octave day (the
    octave days are rank 13 and 4, so never rank 11)."""
    return feast.rank_numeric == 11 and feast.id in LORD_AT_11


def is_vigil(feast: Feast) -> bool:
    """The word "v", not the letter: "d, mtv" is a Double."""
    return "v" in feast.rank_verbose.split()


def yields_as_ordinary_feria(feria: Feast, winner: Feast) -> bool:
    """RG.5.1: a per annum feria is said only when no Double, Semidouble,
    Simple, octave or Our Lady's Saturday Office falls on it. The ferias of
    Advent are excluded: the same paragraph requires their commemoration, so
    it cannot justify dropping them. Of the Rogations it names only the Monday
    (rank 19, never dropped), so the Tuesday is an ordinary feria. (Lent, Ember
    and vigil days do not have rank 23.)
    """
    ordinary = feria.id == "Rogation_2" or (
        feria.id.startswith("de_") and not feria.id.startswith("de_Advent"))
    return (ordinary
            and winner.rank_numeric not in (19, 23))


def is_primary_double_i_universal(feast: Feast) -> bool:
    """Rank 2 is the universal Church's Doubles of the I class; the Precious
    Blood is the secondary one (TAB.duplex-i-classis-secundarium)."""
    return feast.rank_numeric == 2 and feast.id != "pretiosissimisanguinis"


def is_day_in_octave(feast: Feast) -> bool:
    """A day within an octave, or an octave day: not a feast of its own."""
    return bool(re.search(r"(^|_)8_|_oct_|in_8", feast.id))


def supporting(code: int, one: Feast, two: Feast, row: int) -> tuple:
    """Paragraphs that say what the table cell just did, and nothing else.

    A paragraph is added only when the text agrees with the outcome; the table
    remains the deciding source.
    """
    winner, loser = (one, two) if code in (1, 3, 5) else (two, one)
    cited = []
    # TAB.octavae-iii-ordinis: III order octaves are preferred only to what a
    # common octave is preferred to, which is why their days are read in the
    # "Dies infra Oct. communem" row or column. A 17 day in the column has its
    # own column and needs no such reason
    if one.rank_numeric == 17:
        cited.append("TAB.octavae-iii-ordinis")
    # NOT.9: the Friday after the Ascension octave is read in the "Dies infra
    # Oct. communem" row or column, having the privileges of such a day
    if "de_Easter_6_f6" in (one.id, two.id):
        cited.append("NOT.9")
    if is_sunday(two):  # the column office really is a Sunday
        column = two.rank_numeric
        # DA.4.1: a I class Sunday is always kept; a II class Sunday yields
        # only to a Double of the I class (row 0).
        if column == 1 and winner is two:
            cited.append("DA.4.1")
        if column == 8 and (winner is two) == (row != 0):
            cited.append("DA.4.1")
        # DA.4.2: a minor Sunday is kept unless a Double of the I or II class
        # (rows 0 and 1) occurs.
        if column == 12 and (winner is two) == (row > 1):
            cited.append("DA.4.2")
    # DA.4.3: impeded Doubles of the I and II class are transferred
    if code in (5, 6) and is_double_i_or_ii(loser):
        cited.append("DA.4.3")
    # DA.4.4: impeded Greater and Lesser Doubles and Semidoubles are not
    # transferred but commemorated or omitted
    if (code in (3, 4) and loser.rank_verbose.startswith(("d", "sd"))
            and "cl" not in loser.rank_verbose and not is_sunday(loser)
            and not is_day_in_octave(loser)):
        cited.append("DA.4.4")
    return tuple(cited)


def displaced_by_no_rule(office: Feast, date) -> bool:
    """Then nothing is really decided, and its commemorations are left alone.
    In the local calendars a day within an octave displaces a Holy Week feria
    this way (the table cell is empty; DA.3.5 now omits such octaves in Lent,
    but the cell is still empty for a Roman octave); releasing
    the feria's commemoration would give a Double the Office on Monday of Holy
    Week. Citations are not read: they explain a result and never change one.
    """
    return any(r.loser == office.id and r.no_rule
               for r in TRACE.get(date, ()))


def release(office: Feast, winner: Feast) -> Feast:
    """A commemoration belongs to the day, not to the office that holds it
    (RG.9.1, RG.9.2; on a transfer RG.10.9). When that office is omitted or
    moved, rank each one again against the office now kept.
    """
    # ponytail: commemorations that come with a feast's data have no office to
    # rank and stay with it; no calendar displaces or moves one today
    held = [c.feast for c in office.commemorations if c.feast]
    office.commemorations[:] = [c for c in office.commemorations if not c.feast]
    for commemorated in held:
        # its own commemorations were absorbed by `office`, so are in `held`
        commemorated.commemorations.clear()
        winner = rank(commemorated, winner)
    return winner


def free_for_transfer(resident: Feast) -> bool:
    """DA.4.3: a transferred Double of the I or II class goes to the nearest
    following day free of another such Double, of an occurring Sunday and of a
    privileged vigil. The other offices that exclude it are left to the table,
    which sends it back to the queue.
    """
    return (resident.date.weekday() != 6
            and resident.id != ALL_SOULS  # DA.4.6: excludes transferred feasts
            and not is_double_i_or_ii(resident)
            and "Vig privil" not in resident.rank_verbose)


def rank(dynamic: Feast, static: Feast):
    """Which of two occurring offices is kept, recording why (see trace.py)."""
    queued = {f.id for f in transferred_feasts}
    offered = [(f, other) for f, other in ((dynamic, static), (static, dynamic))
               if f.id in PENDING and f.id not in queued]
    for f, other in offered:
        # DA.4.3, checked before the table: the table would let a II class
        # Double take a minor Sunday, or a nobler feast displace the resident.
        # All Souls has its own seat on the 3rd (DA.4.6).
        if f.id != ALL_SOULS and not free_for_transfer(other):
            transfer(other, f)
            return other
    result = _rank(dynamic, static)
    if result is not None:
        for office in (dynamic, static):
            if office is not result:
                handed_over(office, result)
        for office in (dynamic, static):
            if (office is not result
                    and office.id not in {c.id for c in result.commemorations}
                    and not displaced_by_no_rule(office, result.date)):
                result = release(office, result)
    # DA.7.3: All Souls commemorates no occurring feast or office, which is
    # omitted if it cannot be transferred (on the 3rd too, DA.4.6). Done here
    # because the table itself answers "commemorate"
    if result is not None and result.id == ALL_SOULS:
        for com in result.commemorations:
            record(result.date, "occurrence", "omitted", ALL_SOULS,
                   str(com.id), ("DA.7.3",))
        result.commemorations.clear()
    for f, other in offered:
        if f.id in PENDING and f.id not in {q.id for q in transferred_feasts}:
            placed(f, other, result)
    return result


def handed_over(office: Feast, result: Feast) -> None:
    """An office that won earlier on this day (a transferred office then took
    the day) is no longer the day's: what it decided is recorded for `result`.
    The table cell was for `office`, so it is dropped; only RG.5.1, which rests
    on the feria alone, stands for any feast."""
    records = TRACE.get(result.date, [])
    for i, d in enumerate(records):
        if d.stage == "occurrence" and d.winner == office.id:
            cited = (d.citations if d.citations == ("RG.5.1",)
                     and result.rank_numeric not in (19, 23) else ())
            records[i] = replace(d, winner=result.id, citations=cited,
                                 basis=basis_for(cited), no_rule=False)


def placed(feast: Feast, other: Feast, result: Feast) -> None:
    """Record where a transferred office came to rest; `other` was there."""
    kept = result is not None and result.id == feast.id
    cited = ()
    if kept and feast.id == ALL_SOULS:
        cited = ("DA.4.6",)  # All Souls has the 3rd as its proper seat
    elif kept and is_double_i_or_ii(feast) and free_for_transfer(other):
        cited = ("DA.4.3",)  # moved to the next free day
    record(feast.date, "transfer", "placed",
           feast.id if kept else None, None if kept else feast.id,
           cited, moved_from=PENDING.pop(feast.id))


def _rank(dynamic: Feast, static: Feast):
    group_one = (2, 5, 6, 7, 10, 13, 11, 14, 15, 16, 18, 19, 20, 22)
    group_two = (1, 8, 12, 3, 2, 5, 6, 7, 10, 4, 13, 11, 14, 15, 16, 9, 17, 18, 19, 20, 21)

    one, two = None, None
    ranked = None

    d, s = dynamic.rank_numeric, static.rank_numeric

    # [Logic for filtering duplicates omitted for brevity - keep your existing logic]

    # NOTE: I can't even remember what this means...
    if d in group_one and d in group_two:
        if s in group_one and s not in group_two:
            pass
        elif s not in group_one and s in group_two:
            pass
        else:
            pass

    # All Souls is never commemorated: it gives way to a Sunday and is transferred
    for a, b in ((dynamic, static), (static, dynamic)):
        if a.id == ALL_SOULS and b.rank_numeric in (1, 8, 12) and b.date.weekday() == 6:
            # DA.4.6: All Souls on a Sunday gives way and goes to the 3rd
            ranked = move(b, a, lambda w, x: record(
                w.date, "occurrence", "transferred", w.id, x.id, ("DA.4.6",)))
            break

    # DA.4.6: All Souls excludes every other occurring feast, of any rite
    # (only a Sunday, above, is excepted); the other office is omitted
    for a, b in ((dynamic, static), (static, dynamic)):
        if ranked is None and a.id == ALL_SOULS and b.id != ALL_SOULS:
            record(a.date, "occurrence", "omitted", a.id, b.id, ("DA.4.6",))
            ranked = a
            break

    # NOT.13, an exception to the table: the octave day of Corpus Christi yields
    # in occurrence to primary Doubles of the I class of the universal Church.
    # DA.3.2: it is still commemorated.
    for a, b in ((dynamic, static), (static, dynamic)):
        if (ranked is None and a.id == "8_CorpusChristi"
                and is_primary_double_i_universal(b)):
            record(b.date, "occurrence", "commemorated", b.id, a.id,
                   ("NOT.13", "DA.3.2"))
            ranked = commemorate(b, a)

    # DA.4.2, NOT.10, an exception to the table: a feast of nine lessons of the
    # Lord (not its octave day) keeps a minor Sunday, which is commemorated.
    # The table (a Greater Double against column 15) would give the Sunday the
    # office.
    for a, b in ((dynamic, static), (static, dynamic)):
        if ranked is None and is_greater_feast_of_the_lord(a) and is_minor_sunday(b):
            record(a.date, "occurrence", "commemorated", a.id, b.id,
                   ("DA.4.2", "NOT.10"))
            ranked = commemorate(a, b)

    # NOT.9, an exception to the table: the Friday after the Ascension octave
    # has the privileges of a day within a common octave, "sed haec illis
    # praefertur". Against such a day the table (row and column 18) has no
    # answer; the Friday is kept and the octave is commemorated.
    for a, b in ((dynamic, static), (static, dynamic)):
        if (ranked is None and a.id == FRIDAY_AFTER_ASCENSION_OCTAVE
                and b.rank_numeric == 18 and is_day_in_octave(b)):
            record(a.date, "occurrence", "commemorated", a.id, b.id, ("NOT.9",))
            ranked = commemorate(a, b)
            break

    # Major ferias and vigils
    if ranked is not None:
        pass
    elif d == 19 or s == 19:
        if d == 19:
            if is_vigil(dynamic):
                if s == 22:
                    one, two = static, dynamic
                else:
                    one, two = dynamic, static
            else:
                one, two = static, dynamic
        elif s == 19:
            if is_vigil(static):
                # RG.9.2: a Simple on a vigil is only commemorated. The table
                # has no Simple column, so the Simple is read as the row, as in
                # the d == 19 branch above.
                if d == 22:
                    one, two = dynamic, static
                else:
                    one, two = static, dynamic
            else:
                one, two = dynamic, static

    elif (d == 21 and s >= 22) or (s == 21 and d == 22):
        # Our Lady on Saturday against a Simple or an ordinary feria. (A feria
        # against her as `dynamic` is the d == 23 branch below.)
        lady, other = (dynamic, static) if d == 21 else (static, dynamic)
        ranked = lady
        if other.rank_numeric == 23:
            # RG.5.1, as below: an ordinary feria gives way
            record(lady.date, "occurrence", "omitted", lady.id, other.id,
                   ("RG.5.1",) if yields_as_ordinary_feria(other, lady) else ())
        else:
            # RG.8.1: "De Festo autem Simplici, in Sabbato occurrente, fit
            # tantum commemoratio"; the Office is of Our Lady
            record(lady.date, "occurrence", "commemorated", lady.id, other.id,
                   ("RG.8.1",))
            ranked = commemorate(lady, other)
    elif d == 21:  # Our Lady Saturday
        if s < 22:
            ranked = static
            # RG.8.1: not said when a vigil or an office of nine lessons occurs
            record(static.date, "occurrence", "omitted", static.id, dynamic.id,
                   ("RG.8.1",) if s <= 19 else ())
    elif d == 23:  # Feria
        ranked = static
        # RG.5.1: an ordinary feria gives way to any feast in the Calendar
        record(static.date, "occurrence", "omitted", static.id, dynamic.id,
               ("RG.5.1",) if yields_as_ordinary_feria(dynamic, static) else ())
    elif s == 23:
        ranked = dynamic
        # RG.5.1, as above, from the other side
        record(dynamic.date, "occurrence", "omitted", dynamic.id, static.id,
               ("RG.5.1",) if yields_as_ordinary_feria(static, dynamic) else ())
    elif d == 17 and s not in group_one:
        # TAB.octavae-iii-ordinis: the other office has no row, so the III
        # order day is the row (read with the common octaves)
        one, two = dynamic, static
    elif d in group_one and s in group_two:
        one, two = dynamic, static
    else:
        one, two = static, dynamic

    if one and two:

        # Re-implement position logic using one.rank_numeric
        def get_position(feast_obj, groups):
            for count, group in enumerate(groups):
                if feast_obj.rank_numeric in group:
                    return count
            return 0  # Default

        def position_one() -> int:
            group_one_grouped = (
                (2, 5, 6, 7,),  # Duplex I classis
                (10,),          # Duplex II classis
                (13,),          # Dies Octava Communis
                (11, 14,),      # Duplex majus
                (15,),          # Duplex minus
                (16,),          # Semiduplex
                # TAB.octavae-iii-ordinis: a day within a III order octave
                # (17) is preferred only to what a common octave is preferred
                # to, so as a row it is read with them; its own column (infra
                # III ordinis) is used whenever the other office has a row
                (17, 18,),      # Dies infra Oct. communem.
                (19,),          # Vigilia
                (20,),          # Dies Octava Simplex
                (22,),          # Simplex
            )
            for count, group in enumerate(group_one_grouped):
                if one.rank_numeric in group:
                    return count
            else:
                return None

        def position_two() -> int:
            group_two_grouped = (
                (1,),           # Dominica I classis
                (8,),           # Dominica II classis
                (12,),          # Dominica minor vel Vigilia Epiphaniæ
                (3,),           # Feria privileg., Vigilia I cl., vel dies infra Oct. I ord.
                (2, 5, 6, 7,),  # Duplex I classis
                (10,),          # Duplex II classis
                (4,),           # Dies Octava II ordinis
                (13,),          # Dies Oct. Communis vel III ordinis
                (11, 14,),      # Duplex majus
                (15,),          # Duplex minus
                (16,),          # Semiduplex
                (9,),           # Dies infra Octavam II ordinis
                (17,),          # Dies infra Octavam III ordinis
                (18,),          # Dies infra Octavam communem
                (19,),          # Feria major non privilegiata
                (20,),          # Dies Octava simplex
                (21,),          # S. Maria in Sabbato
            )
            for count, group in enumerate(group_two_grouped):
                if two.rank_numeric in group:
                    return 16 - count
            else:
                return None

        row, column = position_one(), position_two()
        # an unlisted rank has always been read as row or column 0; keep that
        # result, but do not pretend a cell of the table decided it
        known = row is not None and column is not None
        row, column = row or 0, column or 0
        ranking_result = OCCURRENCE[row][column]
        cell = ((f"OCC[{OCC_ROWS[row]}, {OCC_COLUMNS[column]}]",)
                if known and ranking_result else ())

        def decided(outcome, winner, loser):
            cited = (cell + supporting(ranking_result, one, two, row)
                     if cell else ())
            # RG.8.1: no Office of Our Lady on Saturday when an office of nine
            # lessons or a vigil occurs. The table shows this as an empty cell
            # (code 0), so the paragraph alone is cited.
            saturday = (ranking_result == 0 and loser.id == "lady_saturday"
                        and (winner.rank_verbose.startswith(("d", "sd"))
                             or is_vigil(winner)))
            if saturday:
                cited = ("RG.8.1",)
            # RG.9.2: a Simple on a vigil is only commemorated. The table has
            # no vigil column, so its "Feria major" cell would mislead.
            if (outcome == "commemorated" and loser.rank_numeric == 22
                    and is_vigil(winner)):
                cited = ("RG.9.2",)
            # RG.6.1: on a vigil noted in the Calendar the Office is of the
            # vigil, over an ordinary feria; the table cell is empty. Only
            # the vigils per annum meet one (Pentecost, Christmas, the
            # Epiphany and the Ascension, excepted by RG.6.5, are temporal).
            vigil_over_feria = (ranking_result == 0 and is_vigil(winner)
                                and loser.rank_numeric == 23)
            if vigil_over_feria:
                cited = ("RG.6.1",)
            record(winner.date, "occurrence", outcome, winner.id, loser.id, cited,
                   no_rule=ranking_result == 0 and not saturday
                   and not vigil_over_feria)

        def transferred(winner, loser):
            decided("transferred", winner, loser)

        if ranking_result == 1:  # office of the first, nothing of the second
            decided("omitted", one, two)
            ranked = one
        elif ranking_result == 2:  # office of the second, nothing of the first
            decided("omitted", two, one)
            ranked = two
        elif ranking_result == 3:  # first, commemoration of the second
            decided("commemorated", one, two)
            ranked = commemorate(one, two)
        elif ranking_result == 4:  # second, commemoration of the first
            decided("commemorated", two, one)
            ranked = commemorate(two, one)
        elif ranking_result == 5:  # first, the second transferred
            ranked = move(one, two, transferred)
        elif ranking_result == 6:  # second, the first transferred
            ranked = move(two, one, transferred)
        elif ranking_result in (7, 8):  # the nobler; other kept or moved
            ranked = nobility(one, two, ranking_result, cell)
        else:  # 0: the table says this cannot occur, so it decides nothing
            decided("omitted", one, two)
            ranked = one  # NOTE: might sometimes be invalid

    if ranked is not None:
        if not transferred_feasts:
            return ranked
        else:
            if ranked.rank_numeric > 16:
                for transferred in transferred_feasts:
                    transferred.date = ranked.date
                    transferred_feasts.remove(transferred)
                    return rank(ranked, transferred)
            else:
                return ranked
