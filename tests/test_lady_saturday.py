"""RG.8.1: Our Lady on Saturday against a Simple (commemorated) or an ordinary
feria (omitted). Real calendars never meet them, so the offices are made up."""
from datetime import datetime

from ordotools.tools.feast import Feast
from ordotools.tools.rank import rank
from ordotools.tools.trace import TRACE

DATE = datetime(2026, 5, 23)


def _feast(id, rank_numeric):
    return Feast(id=id, date=DATE, rank_numeric=rank_numeric, rank_verbose="s",
                 color="white", nobility=[1, 1, 1, 1, 1, 1])


def test_simple_is_commemorated_either_way_round():
    for lady_first in (True, False):
        TRACE.clear()
        lady, simple = _feast("lady_saturday", 21), _feast("somesimple", 22)
        kept = rank(*((lady, simple) if lady_first else (simple, lady)))
        assert kept.id == "lady_saturday"
        assert [c.id for c in kept.commemorations] == ["somesimple"]
        [d] = TRACE[DATE]
        assert (d.outcome, d.winner, d.loser, d.citations) == (
            "commemorated", "lady_saturday", "somesimple", ("RG.8.1",))


def test_ordinary_feria_is_omitted_either_way_round():
    for lady_first in (True, False):
        TRACE.clear()
        lady, feria = _feast("lady_saturday", 21), _feast("de_Easter_6_f6", 23)
        kept = rank(*((lady, feria) if lady_first else (feria, lady)))
        assert kept.id == "lady_saturday" and not kept.commemorations
        [d] = TRACE[DATE]
        assert (d.outcome, d.winner, d.loser, d.citations) == (
            "omitted", "lady_saturday", "de_Easter_6_f6", ("RG.5.1",))
