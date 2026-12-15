"""NOT.9: the Friday after the Ascension octave is preferred to a day within a
common octave ("haec illis praefertur"). No calendar has an octave reaching the
Friday, so the offices are made up."""
from datetime import datetime

from ordotools.tools.feast import Feast
from ordotools.tools.rank import rank


def _feast(id, rank_numeric):
    return Feast(id=id, date=datetime(2026, 5, 22), rank_numeric=rank_numeric,
                 rank_verbose="feria", color="white", nobility=[1, 1, 1, 1, 1, 1])


def test_the_friday_is_preferred_to_a_day_within_a_common_octave():
    for friday_first in (True, False):
        friday, octave = _feast("de_Easter_6_f6", 18), _feast("localfeast_oct_3", 18)
        pair = (friday, octave) if friday_first else (octave, friday)
        kept = rank(*pair)
        assert kept.id == "de_Easter_6_f6"
        assert [c.id for c in kept.commemorations] == ["localfeast_oct_3"]
