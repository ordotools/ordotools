"""DA.7.1: on a primary feast of the Lord of the I class no Double, Semidouble
or Simple is commemorated (found by crosscheck_do.md, 2027)."""
import pytest

from ordotools import LiturgicalCalendar
from ordotools.tools.rank import PRIMARY_LORD, NOT_COMMEMORATED_ON_PRIMARY


@pytest.mark.parametrize("year", [1962, 2026, 2027, 2031])
def test_no_saint_on_a_primary_feast_of_the_lord(year):
    for f in LiturgicalCalendar(year, "Roman", "la").build():
        if f.id in PRIMARY_LORD:
            bad = [c.id for c in f.commemorations
                   if c.feast and c.feast.rank_numeric in NOT_COMMEMORATED_ON_PRIMARY]
            assert not bad, (f.date, f.id, bad)


def test_easter_2027_commemorates_nothing():
    days = {f"{f.date:%m-%d}": f for f in LiturgicalCalendar(2027, "Roman", "la").build()}
    for md in ("03-27", "03-28", "05-06", "05-16", "05-17", "05-18", "05-27"):
        assert not days[md].commemorations, md
