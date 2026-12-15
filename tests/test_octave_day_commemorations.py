"""A day within the Christmas octave, or within the Epiphany octave under the Holy
Family, is commemorated by the office that keeps the day (DA.7.1, DA.7.2, RG.7);
the Holy Family also commemorates the Sunday it displaces (DO, crosscheck_do.md)."""
from ordotools import LiturgicalCalendar


def test_christmas_octave_days_and_holy_family_2027():
    days = {f"{f.date:%m-%d}": f for f in LiturgicalCalendar(2027, "Roman", "la").build()}
    ids = lambda md: [c.id for c in days[md].commemorations]
    assert ids("12-26") == ["8_Chritmas_f2"]
    assert ids("12-29") == ["8_Chritmas_f5"]
    assert ids("12-30") == ["8_Chritmas_f6"]
    assert ids("12-31") == ["8_Chritmas_f7"]
    # Holy Family on the Sunday: the Sunday, then the 5th day within the octave
    assert ids("01-10") == ["D_Epiph_1", "8_Epiph_f5"]
