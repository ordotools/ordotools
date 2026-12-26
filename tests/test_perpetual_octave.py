"""DA.5.6: a local feast perpetually impeded and re-placed takes its octave with
it (counted from the day it is kept); a universal one keeps its octave days on
their proper days, and so does one impeded this year only (DA.4.8). No calendar
has such a feast, so the data is made up: a local d I cl with a common octave on
29 June, the day of Ss. Peter and Paul."""
from datetime import datetime, timedelta

from ordotools import LiturgicalCalendar
from ordotools.tools.repositories.feasts_repo import FeastsRepository

LOCAL = "localfeast"


def _local():
    return {
        "id": LOCAL, "rank": [5, "d I cl cum Oct communi"], "color": "white",
        "office_type": False, "mass_properties": {}, "alt_mass_properties": {},
        "nobility": [1, 2, 4, 9, 1, 1], "commemorations": []}


def _build(monkeypatch, year, month, day, roman=False):
    real = FeastsRepository.get_feasts_for_date

    def feasts_for_date(self, m, d, diocese="Roman"):
        extra = [_local()] if (m, d) == (month, day) else []
        return real(self, m, d, diocese) + extra

    monkeypatch.setattr(FeastsRepository, "get_feasts_for_date", feasts_for_date)
    monkeypatch.setattr(FeastsRepository, "in_roman_breviary",
                        lambda self, feast_id: roman)
    return LiturgicalCalendar(year, "Roman", "la").build()


def _octave_day(cal):
    """The day of the octave day (the 7th after the feast): the office, or a
    commemoration under what outranks it."""
    for f in cal:
        if f.id == f"{LOCAL}_oct_7" or any(
                str(c.id) == f"{LOCAL}_oct_7" for c in f.commemorations):
            return f.date
    raise AssertionError("no octave day")


def test_a_fixed_office_moves_it_for_good(monkeypatch):
    cal = _build(monkeypatch, 2027, 6, 29)
    feast = next(f for f in cal if f.id == LOCAL)
    assert feast.date == datetime(2027, 6, 30)  # Peter and Paul keeps 29 June
    assert feast.perpetual
    assert _octave_day(cal) == feast.date + timedelta(7)


def test_a_universal_feast_keeps_its_octave_days(monkeypatch):
    cal = _build(monkeypatch, 2027, 6, 29, roman=True)
    feast = next(f for f in cal if f.id == LOCAL)
    assert feast.perpetual
    # counted from 29 June, not from the day it is kept (DA.5.6, first half)
    assert _octave_day(cal) == datetime(2027, 6, 29) + timedelta(7)


def test_a_temporal_office_does_not_make_it_perpetual(monkeypatch):
    # 31 October 2027 is the Sunday of Christ the King: this year alone
    cal = _build(monkeypatch, 2027, 10, 31)
    feast = next(f for f in cal if f.id == LOCAL)
    assert feast.date != datetime(2027, 10, 31)
    assert not feast.perpetual
    assert _octave_day(cal) == datetime(2027, 10, 31) + timedelta(7)
