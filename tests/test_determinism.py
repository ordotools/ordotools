from ordotools import LiturgicalCalendar


def days_of(year):
    return [(f.date, f.id, tuple(str(c.id) for c in f.commemorations))
            for f in LiturgicalCalendar(year, "Roman", "la").build()]


def test_build_does_not_depend_on_earlier_builds():
    first = days_of(2027)
    days_of(1943)
    assert days_of(2027) == first
