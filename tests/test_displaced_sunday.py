"""DA.7.1: "In occurrentia fit Commemoratio de Dominica qualibet", also on a
primary feast of the Lord of the I class: Trinity and Christ the King commemorate
the Sunday they displace (found by crosscheck_do.md, 2027)."""
from ordotools import LiturgicalCalendar


def test_trinity_and_christ_king_commemorate_their_sunday():
    cal = LiturgicalCalendar(2027, "Roman", "la")
    days = {f.id: f for f in cal.build()}
    assert [c.id for c in days["Trinity"].commemorations] == ["D_Pent_1"]
    # 31 October 2027 is the IV Sunday after Epiphany resumed (DO, DA)
    assert [c.id for c in days["ChristKing"].commemorations] == ["D_Epiph_4_24"]
    d = cal.decisions[days["Trinity"].date]
    assert any(r.citations == ("DA.7.1",) and r.loser == "D_Pent_1" for r in d)


def test_every_year_has_its_sunday():
    for y in range(1900, 2101):
        for f in LiturgicalCalendar(y, "Roman", "la").build():
            if f.id in ("Trinity", "ChristKing"):
                assert len(f.commemorations) == 1, (y, f.id, f.commemorations)
