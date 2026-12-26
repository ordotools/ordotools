"""A decision recorded on the way names the office that ended the day: when a
transferred office takes the day from the one that had won it, the earlier
records are handed to it (`handed_over()` in rank.py)."""
from datetime import datetime

from ordotools import LiturgicalCalendar


def day(dio, year, month, dd):
    cal = LiturgicalCalendar(year, dio, "la")
    feast = {f.date: f for f in cal.build()}[datetime(year, month, dd)]
    return feast, cal.decisions[feast.date]


def test_feria_omitted_by_the_final_office():
    feast, records = day("D. Rhendonensis", 2064, 4, 14)
    assert feast.id == "1400"
    [d] = [d for d in records if d.loser == "de_Easter_1_f2"]
    assert (d.winner, d.citations) == ("1400", ("RG.5.1",))


def test_carried_commemoration_is_not_cited_to_the_office_it_left():
    feast, records = day("D. Rhendonensis", 2065, 6, 6)
    [d] = [d for d in records if d.loser == "2_in_8_SacredHeart"]
    assert (d.winner, d.citations, d.basis) == (feast.id, (), "undecided")


def test_every_occurrence_winner_is_the_final_office():
    for dio in ("Roman", "D. Rhendonensis", "Ad Melbournensis"):
        for year in range(1900, 2101, 7):
            cal = LiturgicalCalendar(year, dio, "la")
            final = {f.date: f.id for f in cal.build()}
            for date, ds in cal.decisions.items():
                for d in ds:
                    if d.stage == "occurrence" and d.winner:
                        assert d.winner == final[date], (dio, date, d)
