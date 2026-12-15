"""DA.4.7: of two feasts or an octave of the same Person, the commemoration of
the other is omitted, unless it concerns diverse mysteries of the Lord."""
from datetime import datetime

from ordotools import LiturgicalCalendar


def day(year, month, dom, diocese="Roman"):
    cal = LiturgicalCalendar(year, diocese, "la")
    feast = next(f for f in cal.build() if f.date == datetime(year, month, dom))
    return feast, [d for d in cal.decisions[feast.date]]


def test_immaculate_heart_omits_the_octave_day_of_the_assumption():
    # 22 August: a Double of the II class over the octave day of the same Person
    for year in (1950, 2026, 2038):
        feast, decisions = day(year, 8, 22)
        if feast.id != "immaculaticordis":
            continue
        assert "assumptione_oct_7" not in {c.id for c in feast.commemorations}
        omitted = [d for d in decisions if d.loser == "assumptione_oct_7"]
        assert omitted[-1].outcome == "omitted"
        assert omitted[-1].citations == ("DA.4.7",)


def test_annunciation_omits_the_seven_sorrows_of_passiontide():
    for year in (1904, 1983, 1988):  # 25 March on the Friday of Passion Week
        feast, decisions = day(year, 3, 25)
        assert feast.id == "annuntiatione"
        assert "SevenSorrows" not in {c.id for c in feast.commemorations}
        assert [d for d in decisions if d.loser == "SevenSorrows"][-1].citations \
            == ("DA.4.7",)


def test_the_lord_keeps_the_commemoration_of_a_different_mystery():
    # the Precious Blood over a day within the Sacred Heart octave (1 July)
    found = [f for f in (day(y, 7, 1)[0] for y in range(1900, 2101))
             if f.id == "pretiosissimisanguinis"
             and any("SacredHeart" in str(c.id) for c in f.commemorations)]
    assert found


def test_a_saint_who_is_not_our_lady_is_commemorated_as_before():
    # the vigil of St Bartholomew is not of the Person of Immaculate Heart
    feast, _ = day(2026, 8, 22)
    assert "vigiliabartholomaei" in {c.id for c in feast.commemorations}
