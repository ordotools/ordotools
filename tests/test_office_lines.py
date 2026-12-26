"""The office lines of the ordo (ordotools/tools/office_lines.py).

Most offices are made up, with the nobility chosen here; a few real days of 2026
(Sunday, the Ascension week) check that the pieces fit together."""
from datetime import datetime

from ordotools import LiturgicalCalendar
from ordotools.tools.commemoration_order import Item  # noqa: F401
from ordotools.tools.feast import Commemoration, Feast
from ordotools.tools.office_lines import (
    doxology, matins, mtv, office_lines, prime, psalm_scheme, suffrages)

CONFESSOR = [4, 2, 6, 8, 1, 0]
APOSTLE = [4, 2, 6, 5, 1, 0]
SD_MARTYR = [5, 2, 6, 7, 1, 0]
FERIA = [7, 2, 6, 13, 3, 0]


def feast(id, rank, verbose, nobility=CONFESSOR, date=datetime(2026, 8, 12), coms=()):
    f = Feast(id=id, date=date, rank_numeric=rank, rank_verbose=verbose,
              color="white", nobility=list(nobility))
    f.commemorations = [Commemoration(c.id, feast=c) for c in coms]
    return f


def test_psalm_scheme():
    cases = [
        (feast("dII", 10, "d II cl"), "A", "DA.1.2"),
        (feast("apostle", 15, "d", APOSTLE), "A", "DA.1.2"),
        (feast("confessor", 15, "d"), "B", "DA.1.3"),
        (feast("sd", 16, "sd", SD_MARTYR), "B", "DA.1.3"),
        (feast("simple", 22, "s", SD_MARTYR), "B", "DA.1.3"),
        (feast("feria", 23, "feria", FERIA), "B", "DA.1.1"),
        (feast("D_Pent_3", 12, "sd", [5, 1, 6, 13, 3, 0]), "A", "DA.1.2"),
        (feast("V_Pentecost", 3, "d I cl Vig", [1, 2, 6, 1, 3, 0]), "A", "DA.1.2"),
        (feast("de_Easter_6_f6", 18, "sd", FERIA), "A", "DA.1.2"),
    ]
    for f, scheme, cite in cases:
        got = psalm_scheme(f)
        assert (got.text, cite in got.citations, got.basis) == (scheme, True, "source"), f.id


def test_psalm_scheme_noted_in_its_own_place_is_undecided():
    got = psalm_scheme(feast("V_Christmas", 3, "d I cl Vig", [1, 2, 6, 1, 3, 0]))
    assert got.basis == "undecided" and "DA.1.2" in got.citations


def test_matins():
    assert matins(feast("dmin", 15, "d")).text == "3 Noct, 9 ps, 9 lect"
    assert matins(feast("sd", 16, "sd", SD_MARTYR)).citations == ("RG.2.4",)
    assert matins(feast("simple", 22, "s", SD_MARTYR)).text == "1 Noct, 12 ps, 3 lect"
    assert matins(feast("feria", 23, "feria", FERIA)).text == "1 Noct, 12 ps, 3 lect"
    assert matins(feast("D_Pent_3", 12, "sd", [5, 1, 6, 13, 3, 0])).text == "3 Noct, 18 ps, 9 lect"
    # one Nocturn within the octaves of Easter and Pentecost (RG.1.5, RG.2.4)
    assert matins(feast("8Easter_f4", 3, "sd", [5, 2, 1, 1, 1, 0])).text == "1 Noct, 3 ps, 3 lect"
    assert matins(feast("Pentecost", 1, "d I cl", [1, 1, 1, 1, 1, 0])).text == "1 Noct, 3 ps, 3 lect"


def test_ninth_lesson_of_a_commemorated_simple():
    simple = feast("somesimple", 22, "s", SD_MARTYR)
    got = office_lines(feast("dmin", 15, "d", coms=[simple]),
                       feast("next", 23, "feria", FERIA)).ninth
    assert got.text == "9 lect de somesimple" and got.citations == ("RG.9.10",)
    # a Office of three lessons has none; nor does a Sunday (RG.9.10)
    assert office_lines(feast("simple", 22, "s", SD_MARTYR, coms=[simple]),
                        feast("next", 23, "feria", FERIA)).ninth is None


def test_ninth_lesson_of_a_vigil_and_of_a_sunday():
    vigil = feast("vig", 19, "v", FERIA)
    sunday = feast("D_Pent_3", 12, "sd", [5, 1, 6, 13, 3, 0])
    nxt = feast("next", 23, "feria", FERIA)
    assert office_lines(feast("dmin", 15, "d", coms=[vigil]), nxt).ninth.citations == ("RG.6.1",)
    assert office_lines(feast("dmin", 15, "d", coms=[sunday]), nxt).ninth.citations == ("RG.9.9",)


def test_preces_and_creed_at_prime():
    sunday = datetime(2026, 8, 16)  # a Sunday after Pentecost
    mk = lambda coms=(): feast("D_Pent_10", 12, "sd", [5, 1, 6, 13, 3, 0], sunday, coms)
    assert prime(mk(), []).text == "Prime Preces Dom Symb Ath"
    double = feast("dmin", 15, "d")
    got = prime(mk([double]), [double])  # DA.8.3: a Double commemorated on a Sunday
    assert got.text == "Prime" and "DA.8.3" in got.citations
    # not in a Double (RG.34.2)
    assert prime(feast("dmin", 15, "d"), []).text == "Prime"
    # ferial Preces on a Lent feria and an Ember day (RG.34.3)
    assert prime(feast("de_Lent_2_f3", 23, "feria", FERIA), []).text == "Prime Preces fer"
    assert prime(feast("Ember_Sept_4", 19, "feria", FERIA), []).text == "Prime Preces fer"
    # an ordinary feria: the Sunday ones
    assert prime(feast("feria", 23, "feria", FERIA), []).text == "Prime Preces Dom"
    # the Sunday within the Corpus Christi octave has no Creed (RG.33.2)
    from ordotools.tools.helpers import easter, days
    cc = easter(2026) + days(63)
    assert "Symb" not in prime(feast("D_Pent_2", 12, "sd", [5, 1, 6, 13, 3, 0], cc), []).text


def test_suffrages():
    sd = lambda d: feast("sd", 16, "sd", SD_MARTYR, d)
    assert suffrages(sd(datetime(2026, 8, 12)), []).text == "Suff"  # after Pentecost
    assert suffrages(sd(datetime(2026, 2, 3)), []).text == "Suff"  # after Epiphany
    assert suffrages(sd(datetime(2026, 3, 25)), []).text == ""  # Passion Sunday is 22 March
    assert suffrages(sd(datetime(2026, 12, 10)), []).text == ""  # Advent
    assert suffrages(sd(datetime(2026, 1, 8)), []).text == ""  # Epiphany octave
    assert suffrages(sd(datetime(2026, 5, 5)), []).text == "Suff: com Cruce"  # RG.35.2
    assert suffrages(feast("dmin", 15, "d", date=datetime(2026, 8, 12)), []).text == ""


def test_doxology_by_season():
    d = lambda m, day: feast("x", 16, "sd", SD_MARTYR, datetime(2026, m, day))
    assert doxology(d(12, 28)).text == "dox Qui natus es"
    assert doxology(d(1, 8)).text == "dox Qui apparuisti"
    assert doxology(d(5, 3)).text == "dox Deo Patri"  # Low Sunday is 12 April
    assert doxology(d(5, 14)).text == "dox Qui victor"
    assert doxology(d(5, 25)).text == "dox Deo Patri"  # Whit Monday... Pentecost octave
    assert doxology(d(6, 4)).text == "dox Qui natus es"  # Corpus Christi
    assert doxology(d(8, 6)).text == "dox Qui te revelas"
    assert doxology(d(9, 1)) is None
    assert doxology(d(5, 13)).citations == ("RG.20.6",)


def test_mtv_is_supplied():
    got = mtv(feast("x", 15, "d, mtv"))
    assert (got.text, got.basis) == ("(mtv)", "supplied")
    assert mtv(feast("x", 15, "d")) is None


def test_vespers_and_compline_follow_concurrence():
    dmin, sd = feast("dmin", 15, "d"), feast("sd", 16, "sd", SD_MARTYR)
    got = office_lines(dmin, sd)
    assert got.vespers.text.startswith("2 Vesp de dmin") and got.compline.text == "Cpl B"
    # a following Double I class takes the Vespers, and its Compline is A
    di = feast("di", 2, "d I cl", [1, 1, 6, 4, 1, 0])
    got = office_lines(dmin, di)
    assert got.vespers.text.startswith("Vesp de di") and got.compline.text == "Cpl A"
    assert "RG.1.3" in got.compline.citations


def test_evening_doxology_follows_the_following_day():
    # the sample ordo: the Vigil of the Ascension's Compline ends "Qui victor"
    # (Easter 2026 is 5 April: Ascension 14 May, Vigil 13 May)
    cal = LiturgicalCalendar(2026).build()
    i = next(i for i, d in enumerate(cal) if d.date == datetime(2026, 5, 13))
    got = office_lines(cal[i], cal[i + 1])
    assert got.vespers.text.startswith("Vesp de Ascension")
    assert "ab Vesp dox Qui victor" in got.doxology.text
    assert got.mtv.text == "(mtv)" and got.compline.text == "Cpl A"


def test_every_day_of_a_year_has_every_line():
    cal = LiturgicalCalendar(2026).build()
    for a, b in zip(cal, cal[1:]):
        o = office_lines(a, b)
        for name in ("rank", "scheme", "matins", "lauds", "prime", "suffrages",
                     "vespers", "compline"):
            line = getattr(o, name)
            assert line.text is not None and line.basis, (a.date, name)


def test_office_commemorations_drop_mass_orations():
    from ordotools.tools.commemorations import office_commemorations
    saint = feast("s", 8, "sd", coms=[feast("99907", 23, "feria"), feast("42", 8, "sd")])
    assert [c.id for c in office_commemorations(saint)] == ["42"]
