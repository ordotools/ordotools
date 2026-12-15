"""Cross-check one year of the Roman calendar against a running Divinum Officium.

    python -m ordotools.tools.crosscheck_do 2027 [SKILL_SCRIPTS_DIR]

Needs Divinum Officium at http://localhost:8080 (version "Divino Afflatu - 1954")
and the divine-office-rubric-checker skill's `scripts/` for its scraper.
Prints days whose rank class differs and days whose number of Lauds
commemorations differs. DO is a reference, not an authority (see TODO.md).
"""
import datetime, sys
from concurrent.futures import ThreadPoolExecutor

from ordotools import LiturgicalCalendar
from ordotools.tools.commemorations import office_commemorations

EXPECT = {"feria": {"F", "Sd"}, "dm": {"Dm"}, "d": {"D"}, "v": {"Sp"}, "s": {"Sp", "F"}}


def expected(rank: str) -> set:
    r = rank.replace(", mtv", "")
    if r.startswith(("d I cl", "dm I cl")):
        return {"D1"}
    if r.startswith("d II"):
        return {"D2"}
    if r.startswith("sd"):
        return {"Sd"}
    return EXPECT.get(r) or EXPECT.get(r.split()[0], set())


def main(year, scripts):
    sys.path.insert(0, scripts)
    import scrape_do as s
    days = LiturgicalCalendar(year, "Roman", "la").build()
    jobs = [("http://localhost:8080", f"{f.date:%Y-%m-%d}", "L") for f in days]
    with ThreadPoolExecutor(6) as ex:
        do = {d: rec for d, _, rec in ex.map(s.one, jobs)}
    for f in days:
        k, L = f"{f.date:%Y-%m-%d}", do[f"{f.date:%Y-%m-%d}"]
        if L["code"] not in expected(f.rank_verbose):
            print("RANK", k, f.rank_verbose, "|", f.name, "| DO:", L["title"])
        ours = [c.name for c in office_commemorations(f)]
        if len(ours) != len(L["body"]):
            print("COM ", k, f.name, "| ours", ours, "| DO", L["body"])


if __name__ == "__main__":
    main(int(sys.argv[1]), sys.argv[2] if len(sys.argv) > 2 else
         "/Users/gregorybarnes/.claude/plugins/synced/85754e60-185b-4898-bbc2-f4fbcc3fb3c8_91786229-8c26-4e3d-9162-7dea5923ac86/divine-office-rubric-checker/skills/divine-office-rubric-checker/scripts")
