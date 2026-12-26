"""DA.3.4: a simple octave is kept on the octave day only, under simple rite."""
from dataclasses import replace
from datetime import datetime

from ordotools import LiturgicalCalendar


def _octave(rank_verbose):
    cal = LiturgicalCalendar(2026, "Roman", "la")
    base = next(f for f in cal.build() if f.id == "petripauli")
    f = replace(base, id="simpleoct", date=datetime(2026, 9, 8),
                proper_date=None, rank_verbose=rank_verbose,
                nobility=(4, 2, 6, 8, 1, 0))
    return cal.expand_octaves(f)


def test_nothing_within_a_simple_octave():
    days = _octave("d II cl Oct")
    assert [d.date.day for d in days] == [15]


def test_the_octave_day_is_simple_rank_20():
    (day,) = _octave("d II cl Oct")
    assert (day.rank_numeric, day.rank_verbose) == (20, "s")
    assert tuple(day.nobility) == (6, 2, 5, 8, 1, 0)


def test_common_octave_unchanged():
    assert len(_octave("d I cl communi Oct")) == 7
