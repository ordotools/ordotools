"""Builds share module globals (transfer queue, Fidelium list, trace), so
build() runs one at a time: threads must get the same result as one by one."""
from concurrent.futures import ThreadPoolExecutor

from ordotools import LiturgicalCalendar

YEARS = [1943, 2027, 1960, 2024, 1955, 2031]


def summary(year):
    cal = LiturgicalCalendar(year, "Roman", "la")
    days = [(f.date, f.id, tuple(str(c.id) for c in f.commemorations))
            for f in cal.build()]
    return days, {d: list(r) for d, r in cal.decisions.items()}


def test_threaded_builds_equal_sequential_builds():
    alone = [summary(y) for y in YEARS]
    with ThreadPoolExecutor(6) as pool:
        together = list(pool.map(summary, YEARS * 2))
    assert together == alone * 2
