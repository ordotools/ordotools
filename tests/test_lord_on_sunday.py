"""DA.4.2, NOT.10: a feast of nine lessons of the Lord keeps a minor Sunday,
which is commemorated. The Exaltation of the Cross (14 September) and the
Dedication of the Basilicas of Peter and Paul (18 November) are Greater
Doubles of the Lord (rank 11): the table alone would give the Sunday the
office."""
from datetime import datetime

from ordotools import LiturgicalCalendar


def day(year, month, dom):
    cal = LiturgicalCalendar(year, "Roman", "la")
    feast = next(f for f in cal.build() if f.date == datetime(year, month, dom))
    return feast, cal.decisions[feast.date]


def test_the_exaltation_keeps_a_minor_sunday():
    feast, decisions = day(2025, 9, 14)  # a Sunday
    assert feast.id == "exaltationecrucis"
    assert any(str(c.id).startswith("D_") for c in feast.commemorations)
    cited = [d for d in decisions if d.winner == "exaltationecrucis"]
    assert cited[-1].citations == ("DA.4.2", "NOT.10")


def test_the_dedication_of_peter_and_paul_keeps_a_minor_sunday():
    feast, decisions = day(2018, 11, 18)  # a Sunday
    assert feast.id == "dedicationesetripauli"
    assert any(str(c.id).startswith("D_") for c in feast.commemorations)
    assert [d for d in decisions if d.winner == "dedicationesetripauli"][-1] \
        .citations == ("DA.4.2", "NOT.10")


def test_off_a_sunday_nothing_changes():
    feast, _ = day(2026, 9, 14)  # a Monday
    assert feast.id == "exaltationecrucis"
    assert not any(str(c.id).startswith("D_") for c in feast.commemorations)
