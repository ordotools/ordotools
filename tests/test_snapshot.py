import json

from tests.snapshot import HASHES, YEARS, digest


def test_calendar_output_unchanged():
    saved = json.loads(HASHES.read_text())
    assert [y for y in YEARS if digest(y) != saved[str(y)]] == []
