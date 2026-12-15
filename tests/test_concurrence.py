"""Concurrence: whose Vespers are said (ordotools/tools/concurrence.py).

Most offices are made up: real calendars meet few of the table's cells, and the
nobility of each is chosen here."""
from datetime import datetime

from ordotools import LiturgicalCalendar
from ordotools.tools.concurrence import (
    INFRA_COMM, classify, concurrence, octave_of)
from ordotools.tools.feast import Feast

SUNDAY = datetime(2026, 5, 24)
SATURDAY = datetime(2026, 5, 23)
CONFESSOR = [4, 2, 6, 8, 1, 0]
LORD = [3, 2, 6, 1, 1, 0]
OUR_LADY = [3, 2, 6, 2, 1, 0]


def feast(id, rank, verbose, nobility=CONFESSOR, date=SATURDAY):
    return Feast(id=id, date=date, rank_numeric=rank, rank_verbose=verbose,
                 color="white", nobility=list(nobility))


def dmin(id="a", nobility=CONFESSOR):
    return feast(id, 15, "d", nobility)


def dmaj(id="a", nobility=CONFESSOR):
    return feast(id, 14, "dm", nobility)


def sd(id="a"):
    return feast(id, 16, "sd", [5, 2, 6, 7, 1, 0])


def sunday(id="D_Pent_3"):
    return feast(id, 12, "sd", [5, 1, 6, 13, 3, 0], SUNDAY)


def cell(row, column):
    return f"CONC[{row}, {column}]"


def test_the_cell_decides_all_of_the_preceding_with_commemoration():
    r = concurrence(dmin("pre"), sd("fol"))
    assert (r.code, r.of, r.commemoration, r.from_chapter) == (4, "pre", "fol", False)
    assert r.citations == (cell("Duplex minus", "Semiduplici"),)
    assert r.basis == "source"


def test_the_cell_decides_all_of_the_following():
    r = concurrence(sd("pre"), feast("fol", 10, "d II cl", [2, 1, 6, 8, 1, 0]))
    assert (r.code, r.of, r.commemoration) == (1, "fol", None)


def test_the_cell_decides_all_of_the_following_with_commemoration():
    r = concurrence(dmin("pre"), dmaj("fol"))
    assert (r.code, r.of, r.commemoration) == (3, "fol", "pre")


def test_equal_doubles_go_from_the_chapter_of_the_following():
    r = concurrence(dmin("pre"), dmin("fol"))
    assert (r.code, r.of, r.commemoration, r.from_chapter) == (5, "fol", "pre", True)
    assert r.citations == (cell("Duplex minus", "Duplici minori"), "RG.11.2")


def test_the_nobler_double_keeps_both_vespers():
    low = dmin("low", [4, 2, 6, 8, 3, 0])
    high = dmin("high", [4, 2, 6, 8, 1, 0])  # primary beats secondary
    for first, second in ((low, high), (high, low)):
        r = concurrence(first, second)
        assert (r.of, r.commemoration, r.from_chapter) == ("high", "low", False)
        assert r.citations[-1] == "DA.2.1"


def test_proper_feast_is_not_a_reason_in_concurrence():
    """DA.2.2 (e) is left out: the digit 6 differs and the tie stays a tie."""
    r = concurrence(dmin("pre", [4, 2, 6, 8, 1, 1]), dmin("fol", [4, 2, 6, 8, 1, 0]))
    assert (r.of, r.from_chapter) == ("fol", True)


def test_same_person_omits_the_commemoration():
    # DA.6.4: of one Person, the nobler alone; equal, the preceding alone
    nobler = dmin("nobler", [4, 2, 6, 2, 1, 0])
    lesser = dmin("lesser", [4, 2, 6, 2, 3, 0])
    r = concurrence(lesser, nobler)
    assert (r.of, r.commemoration) == ("nobler", None) and "DA.6.4" in r.citations
    r = concurrence(dmin("pre", [4, 2, 6, 2, 1, 0]), dmin("fol", [4, 2, 6, 2, 1, 0]))
    assert (r.of, r.commemoration, r.from_chapter) == ("pre", None, False)
    assert "DA.6.4" in r.citations


def test_different_mysteries_of_the_lord_keep_the_commemoration():
    r = concurrence(dmin("pre", LORD), dmin("fol", LORD))
    assert (r.of, r.commemoration, r.from_chapter) == ("fol", "pre", True)
    assert "DA.6.4" not in r.citations


def test_minor_sunday_yields_to_a_feast_of_the_lord_only():
    # table: Sunday against a Greater Double is all of the Sunday (code 4)
    r = concurrence(sunday("sun"), dmaj("saint"))
    assert (r.code, r.of, r.commemoration) == (4, "sun", "saint")
    assert r.citations == (cell("Dominica", "Duplici majori"),)
    r = concurrence(sunday("sun"), dmaj("lord", LORD))
    assert (r.code, r.of, r.commemoration) == (3, "lord", "sun")
    assert r.citations == ("DA.6.2", "NOT.10")  # the cell says 4: not cited
    # a Sunday of the II class is major: the table stands
    major = feast("sun", 8, "sd II cl", [5, 1, 6, 13, 3, 0], SUNDAY)
    assert concurrence(major, dmaj("lord", LORD)).of == "sun"


def test_minor_sunday_keeps_vespers_against_a_non_privileged_octave_day():
    octave_day = feast("oct", 13, "dm", [3, 2, 4, 1, 1, 0])
    r = concurrence(sunday("sun"), octave_day)
    assert (r.of, r.commemoration) == ("sun", "oct")
    assert "DA.6.2" not in r.citations


def test_simple_and_feria_have_no_second_vespers():
    r = concurrence(feast("s", 22, "s"), sd("fol"))
    assert (r.of, r.commemoration, r.citations) == ("fol", None, ("RG.11.8",))
    r = concurrence(feast("f", 23, "feria"), sd("fol"))
    assert (r.of, r.commemoration, r.citations) == ("fol", None, ("RG.11.9",))
    r = concurrence(feast("f", 23, "feria"), feast("g", 23, "feria"))
    assert (r.of, r.citations) == ("f", ("RG.11.9",))


def test_a_feria_after_an_office_of_nine_lessons():
    r = concurrence(dmin("pre"), feast("de_Pent_3_f2", 23, "feria"))
    assert (r.of, r.commemoration, r.citations) == ("pre", None, ("RG.11.3",))
    # Advent and Lent: commemorated (NOT.15); the Ember days at Lauds only
    r = concurrence(dmin("pre"), feast("de_Lent_f2", 19, "feria"))
    assert (r.of, r.commemoration) == ("pre", "de_Lent_f2")
    assert r.citations == ("RG.11.3", "NOT.15")
    r = concurrence(dmin("pre"), feast("Ember_Lent_4", 19, "feria"))
    assert r.commemoration is None
    # RG.11.3 speaks of a feast; the Sunday keeps its Vespers entire
    r = concurrence(sunday(), feast("de_Lent_f2", 19, "feria"))
    assert (r.of, r.commemoration, r.citations) == ("D_Pent_3", None, ("RG.11.3",))


def test_anticipated_sunday_has_no_second_vespers():
    anticipated = feast("D_Epiph_6", 12, "sd", [5, 1, 6, 13, 3, 0], SATURDAY)
    r = concurrence(anticipated, sunday("Septuagesima"))
    assert (r.of, r.commemoration, r.citations) == ("Septuagesima", None, ("NOT.12",))


def test_not_9_friday_and_vigil_of_pentecost_are_days_within_a_common_octave():
    friday = feast("de_Easter_6_f6", 18, "feria")
    vigil = feast("V_Pentecost", 3, "d I cl Vig privil I cl")
    for office in (friday, vigil):
        assert classify(office) == INFRA_COMM
        r = concurrence(dmin("pre"), office)
        assert (r.code, r.of, r.commemoration) == (4, "pre", office.id)
        assert r.citations == (cell("Duplex minus", "Die infra Oct. communem"), "NOT.9")
        r = concurrence(office, dmaj("fol"))  # row: Dies infra Octavam communem
        assert r.code == 3 and "NOT.9" in r.citations
    # an ordinary day within a common octave has no NOT.9
    ordinary = feast("x_oct_2", 18, "sd")
    assert "NOT.9" not in concurrence(dmin("pre"), ordinary).citations
    # a Vigil of Pentecost after a day within a common octave: no concurrence
    # in the table (code 0), nothing decided
    r = concurrence(friday, vigil)
    assert (r.code, r.of) == (0, None) and r.basis == "undecided"


def test_other_vigils_have_no_first_vespers():
    r = concurrence(dmin("pre"), feast("vig", 19, "v", [6, 2, 6, 4, 3, 0]))
    assert (r.of, r.commemoration) == ("pre", None)


def test_the_days_of_one_octave_keep_their_own_vespers():
    one = feast("2_in_8_SacredHeart", 17, "sd")
    two = feast("3_in_8_SacredHeart", 17, "sd")
    r = concurrence(one, two)
    assert (r.code, r.of, r.basis) == (0, "2_in_8_SacredHeart", "source")
    other = feast("3_in_8_CorpusChristi", 9, "sd")
    assert concurrence(one, other).of is None  # two octaves: not decided
    assert octave_of(feast("8_Epiph_f3", 9, "feria")) == "8_Epiph"
    assert octave_of(feast("x_oct_3", 18, "sd")) == "x"


def test_our_lady_on_saturday_before_sunday_is_not_decided_by_a_rule():
    r = concurrence(feast("lady_saturday", 21, "s", [6, 2, 6, 2, 3, 0]), sunday())
    assert (r.of, r.citations, r.basis) == ("D_Pent_3", (), "undecided")


def test_every_day_of_the_calendars_has_a_result():
    undecided = set()
    for dio in ("Roman", "D. Rhendonensis", "Ad Melbournensis"):
        for year in range(1900, 2101, 11):
            days = sorted(LiturgicalCalendar(year, dio, "la").build(),
                          key=lambda f: f.date)
            for a, b in zip(days, days[1:]):
                r = concurrence(a, b)
                assert r.code in range(6)
                assert r.of in (None, a.id, b.id)
                assert r.commemoration in (None, a.id, b.id)
                if r.of is None:
                    undecided.add((a.id, b.id))
    # the one table cell with no concurrence that really happens every year
    assert undecided == {("de_Easter_6_f6", "V_Pentecost")}
