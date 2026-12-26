"""RG.10.9: a commemoration noted in a feast's own data does not travel with
the feast when it is transferred; it is made on its own day."""
from datetime import datetime

from ordotools.tools import rank
from ordotools.tools.feast import Commemoration, Feast


def office(id, coms=()):
    return Feast(id=id, date=datetime(2026, 5, 1), rank_numeric=3,
                 rank_verbose="d", color="w", commemorations=list(coms))


def test_stored_commemoration_stays_on_the_day():
    rank.transferred_feasts.clear()
    moved = office("moved", [Commemoration("simple")])
    sunday = office("sunday")
    assert rank.transfer(sunday, moved) is sunday
    assert [c.id for c in sunday.commemorations] == ["simple"]
    assert moved.commemorations == []
    rank.transferred_feasts.clear()


def test_ranked_commemoration_travels_and_duplicates_are_not_repeated():
    rank.transferred_feasts.clear()
    held = office("held")
    moved = office("moved", [Commemoration("simple"), Commemoration("held", feast=held)])
    sunday = office("sunday", [Commemoration("simple")])
    rank.transfer(sunday, moved)
    assert [c.id for c in sunday.commemorations] == ["simple"]
    assert [c.id for c in moved.commemorations] == ["held"]
    rank.transferred_feasts.clear()
