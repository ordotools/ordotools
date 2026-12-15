"""DA.4.8: the octaves of the Holy Name and the Holy Family are counted from
the feast as kept, even off a Sunday; any other octave from its proper day."""
from dataclasses import replace
from datetime import datetime

from ordotools import LiturgicalCalendar


def _days(feast_id):
    cal = LiturgicalCalendar(2026, "Roman", "la")
    base = next(f for f in cal.build() if f.id == "petripauli")
    f = replace(base, id=feast_id, date=datetime(2026, 7, 5),
                proper_date=datetime(2026, 7, 1),
                rank_verbose="d I cl communi")
    return [d.date.day for d in cal.expand_octaves(f)]


def test_octave_is_counted_from_the_feast_not_the_proper_day():
    assert _days("HolyFamily") == list(range(6, 13))
    assert _days("SNameJesus") == list(range(6, 13))
    assert _days("otherfeast") == [6, 7, 8]  # counted from 1 July


def test_no_calendar_has_such_an_octave():
    for d in ("Roman", "Australiae", "D. Rhendonensis"):
        ids = {f.id for f in LiturgicalCalendar(2026, d, "la").build()}
        assert not {i for i in ids if "_oct_" in i and ("Name" in i or "Family" in i)}
