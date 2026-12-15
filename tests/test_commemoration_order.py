"""Commemorations: DA.7.5 order, and the Hours of DA.7.1, DA.7.2, RG.9.7
(ordotools/tools/commemoration_order.py). Offices are made up."""
from datetime import datetime

from ordotools.tools.commemoration_order import (
    ALL_HOURS, FOLLOWING, LAUDS, OCCURRING, PRECEDING, VESPERS_I, VESPERS_II,
    Item, hours, order, order_number)
from ordotools.tools.feast import Feast

SAT, SUN = datetime(2026, 5, 23), datetime(2026, 5, 24)
SAINT = [4, 2, 6, 8, 1, 0]
LORD = [4, 2, 6, 1, 1, 0]


def f(id, rank, verbose, nobility=SAINT, date=SAT):
    return Feast(id=id, date=date, rank_numeric=rank, rank_verbose=verbose,
                 color="white", nobility=list(nobility))


DI = f("di", 2, "d I cl", [1, 2, 6, 8, 1, 0])
DII = f("dii", 10, "d II cl", [2, 2, 6, 8, 1, 0])
DMAJ = f("dmaj", 14, "dm")
DMIN = f("dmin", 15, "d")
SD = f("sd", 16, "sd", [5, 2, 6, 8, 1, 0])
SIMPLE = f("simple", 22, "s", [6, 2, 6, 8, 1, 0])
MINOR_SUNDAY = f("D_Pent_3", 12, "sd", [5, 1, 6, 13, 3, 0], SUN)
MAJOR_SUNDAY = f("D_Advent_1", 8, "sd", [5, 1, 6, 13, 3, 0], SUN)
ADVENT = f("de_Advent_1_f2", 19, "feria", [7, 2, 6, 13, 3, 0])
EMBER = f("Ember_Advent_4", 19, "feria", [7, 2, 6, 13, 3, 0])
VIGIL = f("vigiliajacobi", 19, "v", [6, 2, 6, 5, 3, 0])
INFRA_COMMON = f("omniumsanctorum_oct_2", 18, "sd", [5, 2, 6, 13, 1, 0])
FRIDAY = f("de_Easter_6_f6", 18, "feria", [7, 2, 6, 13, 3, 0])
OCT_DAY = f("8_StJoseph", 13, "dm", [3, 2, 4, 4, 1, 0])
SACRED_HEART_DAY = f("4_in_8_SacredHeart", 17, "sd", [5, 2, 3, 1, 1, 0])
EPIPHANY_DAY = f("8_Epiph_f2", 9, "feria", [7, 2, 6, 1, 1, 0])
CC_DAY = f("2_in_8_CorpusChristi", 9, "sd", [5, 2, 6, 1, 1, 0])
EPIPHANY_VIGIL = f("V_Epiphany", 12, "sd Vig privil 2 cl", [5, 2, 6, 1, 3, 0])


def test_numbers_of_the_list():
    assert [order_number(x) for x in (
        MINOR_SUNDAY, MAJOR_SUNDAY, EPIPHANY_VIGIL, EPIPHANY_DAY, CC_DAY,
        OCT_DAY, DMAJ, DMIN, SD, SACRED_HEART_DAY, INFRA_COMMON, FRIDAY, ADVENT,
        EMBER, VIGIL, SIMPLE)] == [1, 1, 1, 2, 2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 13]
    # not in the list
    assert order_number(f("lady_saturday", 21, "s")) is None
    assert order_number(f("de_Easter_x", 23, "feria")) is None
    assert order_number(f("8_Stephen", 20, "s")) == 12


def ids(items):
    return [i.office.id for i in order(items)]


def test_order_follows_the_numbers():
    items = [Item(x) for x in (SIMPLE, DMIN, ADVENT, SD, DMAJ, MINOR_SUNDAY)]
    assert ids(items) == ["D_Pent_3", "dmaj", "dmin", "sd", "de_Advent_1_f2", "simple"]


def test_the_concurring_office_is_first_at_vespers():
    # DA.7.5: whatever its rite and dignity
    items = [Item(MINOR_SUNDAY), Item(SIMPLE, "concurring")]
    assert ids(items) == ["simple", "D_Pent_3"]


def test_a_lords_feast_goes_before_a_minor_sunday_and_after_a_major_one():
    lord = f("lord", 15, "d", LORD)
    assert ids([Item(MINOR_SUNDAY), Item(lord), Item(MAJOR_SUNDAY)]) == [
        "D_Advent_1", "lord", "D_Pent_3"]


def test_within_a_number_the_nobler_goes_first_and_I_Vespers_when_equal():
    low = f("low", 15, "d", [4, 2, 6, 8, 3, 0])
    high = f("high", 15, "d", [4, 2, 6, 8, 1, 0])  # primary beats secondary
    assert ids([Item(low), Item(high)]) == ["high", "low"]
    a, b = f("a", 22, "s"), f("b", 22, "s")
    assert ids([Item(a, "II"), Item(b, "I")]) == ["b", "a"]
    assert ids([Item(a, "I"), Item(b, "II")]) == ["a", "b"]


def test_di_preceding_only_sunday_octave_double_and_lenten_feria():
    for ok in (MINOR_SUNDAY, DII, DI, ADVENT, SACRED_HEART_DAY):
        r = hours(DI, ok, PRECEDING)
        assert r.hours == (VESPERS_I,) and r.citations == ("DA.7.1",), ok.id
    for no in (DMIN, SD, EMBER):
        assert hours(DI, no, PRECEDING).hours == (), no.id
    # an anticipated Sunday, and any Sunday at I Vespers of Christmas
    anticipated = f("D_Pent_23", 12, "sd", [5, 1, 6, 13, 3, 0])
    assert hours(DI, anticipated, PRECEDING).hours == ()
    christmas = f("Christmas", 2, "d I cl", [1, 2, 6, 1, 1, 0])
    assert hours(christmas, MINOR_SUNDAY, PRECEDING).hours == ()


def test_following_is_always_commemorated_except_simple_and_common_octave_day():
    for day in (DI, DII):
        for ok in (DMIN, SD, ADVENT, DII):
            assert hours(day, ok, FOLLOWING).hours == (VESPERS_II,)
        for no in (SIMPLE, INFRA_COMMON, FRIDAY):
            assert hours(day, no, FOLLOWING).hours == ()


def test_dii_preceding_not_a_semidouble_nor_a_common_feria():
    assert hours(DII, DMIN, PRECEDING).hours == (VESPERS_I,)
    for no in (SD, INFRA_COMMON, EMBER):
        assert hours(DII, no, PRECEDING).hours == ()
    assert hours(DII, ADVENT, PRECEDING).hours == (VESPERS_I,)
    # the Circumcision's Sunday or Double: the Latin cannot be read one way
    circumcision = f("Circumcision", 10, "d II cl", [2, 2, 6, 1, 1, 0])
    assert hours(circumcision, DMIN, PRECEDING).basis == "undecided"


def test_occurring_doubles_are_commemorated_at_lauds_only():
    for day, basis in ((DI, "source"), (DII, "uncertain")):  # DA.7.2 is a †
        for other in (DMAJ, DMIN, SD):
            r = hours(day, other, OCCURRING)
            assert (r.hours, r.basis) == ((LAUDS,), basis), (day.id, other.id)


def test_occurring_a_lords_feast_on_a_sunday_is_at_all_hours():
    lord = f("lord", 15, "d", LORD)
    on_sunday = f("D_Pent_3", 10, "d II cl", [2, 1, 6, 1, 1, 0], SUN)
    assert hours(on_sunday, lord, OCCURRING).hours == ALL_HOURS
    assert hours(DII, lord, OCCURRING).hours == (LAUDS,)  # on a weekday


def test_occurring_nothing_of_doubles_on_a_primary_feast_of_the_lord():
    pentecost = f("Pentecost", 2, "d I cl", [1, 1, 1, 1, 1, 0])
    assert hours(pentecost, DMIN, OCCURRING).hours == ()
    assert hours(pentecost, MINOR_SUNDAY, OCCURRING).hours == ALL_HOURS


def test_occurring_ferias_by_rg_9_7():
    assert hours(DI, ADVENT, OCCURRING).hours == ALL_HOURS
    assert hours(DI, EMBER, OCCURRING).hours == (LAUDS,)
    assert hours(DI, EMBER, OCCURRING).citations == ("DA.7.1", "RG.9.7")
    # DI does not commemorate a Simple or a vigil (DA.7.1, RG.9.4)
    assert hours(DI, SIMPLE, OCCURRING).hours == ()
    assert hours(DI, VIGIL, OCCURRING).hours == ()


def test_occurring_anticipated_sunday_has_no_II_vespers():
    anticipated = f("D_Pent_23", 12, "sd", [5, 1, 6, 13, 3, 0], SAT)
    assert hours(DI, anticipated, OCCURRING).hours == (VESPERS_I, LAUDS)


def test_the_dii_simple_is_undecided_where_da_and_rg_differ():
    # DA.7.2: not at I Vespers; RG.9.6: Lauds only; DA overrides RG, and says
    # nothing about the other Hours
    assert hours(DII, SIMPLE, OCCURRING).basis == "undecided"
    assert hours(DII, VIGIL, OCCURRING).basis == "undecided"


def test_lower_days_follow_rg_9_7():
    assert hours(SD, MINOR_SUNDAY, OCCURRING).hours == ALL_HOURS
    assert hours(SD, SIMPLE, OCCURRING).hours == (VESPERS_I, LAUDS)
    assert hours(SD, EMBER, OCCURRING).hours == (LAUDS,)
    # whose Vespers it is, concurrence() says
    assert hours(SD, DMIN, PRECEDING).basis == "undecided"
