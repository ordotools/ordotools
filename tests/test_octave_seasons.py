"""DA.3.5: nothing is done of an octave outside the Roman Breviary from 17
December to Christmas, Ash Wednesday to Low Sunday, and the Vigil of Pentecost
to Trinity, always inclusive."""
from datetime import datetime

from ordotools import LiturgicalCalendar
from ordotools.tools.helpers import days, easter
from ordotools.tools.repositories.feasts_repo import FeastsRepository


def test_the_three_seasons_are_inclusive():
    cal = LiturgicalCalendar(2026, "Roman", "la")
    e = easter(2026)  # 5 April: Ash Wednesday 18 February, Pentecost 24 May
    omitted = cal.octave_omitted
    assert not omitted(datetime(2026, 12, 16)) and omitted(datetime(2026, 12, 17))
    assert omitted(datetime(2026, 12, 25)) and not omitted(datetime(2026, 12, 26))
    assert not omitted(e - days(47)) and omitted(e - days(46))
    assert omitted(e + days(7)) and not omitted(e + days(8))
    assert not omitted(e + days(47)) and omitted(e + days(48))  # the Vigil
    assert omitted(e + days(56)) and not omitted(e + days(57))  # Trinity


def test_which_octaves_are_in_the_roman_breviary():
    repo = FeastsRepository()
    assert repo.in_roman_breviary("petripauli")
    assert repo.in_roman_breviary("2100")  # Rennes' Peter and Paul replaces it
    assert not repo.in_roman_breviary("australiapatricii")  # replaces a Simple


def test_no_day_within_an_octave_displaces_a_holy_week_feria():
    # DA.3.5 omits an octave outside the Roman Breviary through Lent, and no
    # Roman octave reaches Holy Week, so the empty cell is never met: no
    # decision in any calendar is left without a rule
    for diocese in ("Roman", "Australiae", "Ad Melbournensis", "D. Rhendonensis"):
        for year in range(1900, 2101):
            cal = LiturgicalCalendar(year, diocese, "la")
            cal.build()
            stray = [d for ds in cal.decisions.values() for d in ds if d.no_rule]
            assert not stray, (diocese, year, stray)


def test_st_patricks_octave_is_omitted_in_lent_in_australia():
    for year in range(1900, 2101):
        ids = {f.id for f in LiturgicalCalendar(year, "Australiae", "la").build()}
        assert not {i for i in ids if i.startswith("australiapatricii_oct_")}, year
