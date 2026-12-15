"""Every occurrence and transfer decision is recorded with an honest basis."""
import re
from datetime import datetime
from pathlib import Path

import pytest
import yaml

from ordotools import LiturgicalCalendar
from ordotools.tools.db import get_connection
from ordotools.tools import rank as rank_module
from ordotools.tools.feast import Feast
from ordotools.tools.rank import (is_vigil, precedence, rank,
                                  transferred_feasts)
from ordotools.tools.trace import DAGGER, PENDING, TRACE
from tests.test_citations import DOCS, citation_exists

ROOT = Path(__file__).parent.parent
ALL_SOULS = "commemorationeomniumfideliumdefunctorum"


def built(year):
    cal = LiturgicalCalendar(year, "Roman", "la")
    feasts = cal.build()
    return cal, feasts


def everything(cal):
    return [(date, d) for date, ds in cal.decisions.items() for d in ds]


def test_every_commemoration_has_a_record():
    cal, feasts = built(2026)
    for f in feasts:
        for c in f.commemorations:
            if not str(c.id).startswith("999"):  # Mass orations, not Office
                assert any(d.outcome == "commemorated" and d.loser == c.id
                           for d in cal.decisions.get(f.date, [])), (f.date, c.id)


def test_all_souls_on_sunday():
    cal, _ = built(2025)
    moved = [d for _, d in everything(cal)
             if d.loser == ALL_SOULS and d.outcome == "transferred"]
    assert moved and "DA.4.6" in moved[0].citations


def test_basis_and_citations_are_honest():
    for year in range(1900, 2101):
        cal, _ = built(year)
        for date, d in everything(cal):
            assert date.year == year
            assert all(citation_exists(c) for c in d.citations), d.citations
            if d.basis == "undecided":
                assert not d.citations
            if d.citations:
                assert d.basis != "undecided"


def test_every_transfer_ends_somewhere():
    for year in range(1900, 2101):
        cal, _ = built(year)
        records = [d for _, d in everything(cal)]
        sent = [d.loser for d in records if d.outcome == "transferred"]
        ended = {d.winner if d.winner in sent else d.loser
                 for d in records if d.outcome in ("placed", "unplaced")}
        assert set(sent) == ended, (year, set(sent) ^ ended)
        assert len(sent) == len(set(sent)), (year, sent)  # once per transfer


def test_rank_outside_the_table_is_undecided():
    TRACE.clear()
    PENDING.clear()
    transferred_feasts.clear()
    date = datetime(2026, 1, 15)
    a = Feast(id="a", date=date, rank_numeric=99, rank_verbose="?", color="white")
    b = Feast(id="b", date=date, rank_numeric=22, rank_verbose="s", color="white")
    rank(a, b)
    assert [d.basis for d in TRACE[date]] == ["undecided"]


def test_dagger_matches_editorial_notes():
    notes = (DOCS / "editorial_notes.md").read_text(encoding="utf-8")
    assert DAGGER == set(re.findall(r"^- `((?:DA|RG)\.\d+\.\d+)`", notes, re.M))


def records_for(year, loser):
    cal, _ = built(year)
    return [(date, d) for date, d in everything(cal) if d.loser == loser]


def test_ordinary_weekday_yields_to_a_feast_under_rg_5_1():
    # a per annum feria yields to any feast in the Calendar
    [(_, d)] = [r for r in records_for(1900, "de_Pent_4_f5")]
    assert d.citations == ("RG.5.1",)


def test_rogation_tuesday_is_an_ordinary_feria():
    # RG.5.1 asks for a commemoration of the Rogation Monday only
    [(_, d)] = records_for(2026, "Rogation_2")
    assert d.citations == ("RG.5.1",)


def test_the_vigil_of_the_ascension_is_commemorated_under_a_feast():
    # as in the sample ordo: St Robert Bellarmine, "In Vigilia Ascensionis"
    cal, feasts = built(2026)
    date = datetime(2026, 5, 13)
    day = {f.date: f for f in feasts}[date]
    assert day.id == "robertibellarmino"
    assert "Rogation_3" in [c.id for c in day.commemorations]
    [d] = [d for d in cal.decisions[date] if d.loser == "Rogation_3"]
    assert d.citations == ("OCC[Vigilia, Duplex minus]",)


def test_a_simple_on_the_vigil_of_the_ascension_is_commemorated():
    # RG.9.2: the Office is of the vigil, St Boniface is commemorated
    day = {f.date: f for f in built(1947)[1]}[datetime(1947, 5, 14)]
    assert day.id == "Rogation_3"
    assert "bonifatii" in [c.id for c in day.commemorations]
    [d] = [d for d in built(1947)[0].decisions[datetime(1947, 5, 14)]
           if d.loser == "bonifatii"]
    assert d.citations == ("RG.9.2",)


def test_nine_lesson_office_excludes_our_lady_on_saturday():
    for _, d in records_for(1900, "lady_saturday"):
        if d.winner == "fabianisebastiani":
            assert d.citations == ("RG.8.1",)
            break
    else:
        raise AssertionError("no record for Ss Fabian and Sebastian")


def on(year, month, day, loser, outcome):
    cal, _ = built(year)
    return [d for d in cal.decisions.get(datetime(year, month, day), [])
            if d.loser == loser and d.outcome == outcome]


def test_a_transfer_skips_the_days_da_4_3_excludes():
    # an occurring Sunday (the Visitation skips 4 July 1943) and another
    # Double of the II class (St Mark skips the Finding of the Cross, 3 May)
    for year, month, day, feast in ((1943, 7, 5, "visitatione"),
                                    (1943, 5, 5, "marci")):
        [d] = [d for d in built(year)[0].decisions[datetime(year, month, day)]
               if d.outcome == "placed" and d.winner == feast]
        assert d.citations == ("DA.4.3",)


def test_a_transfer_does_not_displace_a_double_of_the_i_or_ii_class():
    # 2011: the Precious Blood, moved off the Sacred Heart, skips the Visitation
    days = {f.date.strftime("%m-%d"): f.id for f in built(2011)[1]}
    assert days["07-02"] == "visitatione"
    assert days["07-04"] == "pretiosissimisanguinis"


def test_a_transferred_office_is_placed_on_a_weekday_and_stays_there():
    for year in range(1900, 2101):
        cal, feasts = built(year)
        days = {f.date: f.id for f in feasts}
        for date, d in everything(cal):
            if d.stage == "transfer" and d.outcome == "placed":
                assert date.weekday() != 6 and days[date] == d.winner, (date, d)


def test_corpus_christi_octave_day_yields_to_primary_doubles_of_the_i_class():
    # NOT.13: the octave day yields; DA.3.2: it is still commemorated
    for year, month, day, feast in ((1905, 6, 29, "petripauli"),
                                    (1943, 7, 1, None),
                                    (1916, 6, 29, "petripauli")):
        cal, feasts = built(year)
        days = {f.date: f for f in feasts}
        date = datetime(year, month, day)
        if feast is None:  # secondary (the Precious Blood): the table still applies
            assert days[date].id == "8_CorpusChristi"
            continue
        assert days[date].id == feast
        assert "8_CorpusChristi" in [c.id for c in days[date].commemorations]
        [d] = [d for d in cal.decisions[date] if d.loser == "8_CorpusChristi"]
        assert d.citations == ("NOT.13", "DA.3.2") and d.basis == "source"


def test_st_philip_benizi_is_cited_as_a_double():
    _, _, [d, *_] = day_of(1908, 8, 23)
    assert d.loser == "philippibenitii" and "DA.4.4" in d.citations


def test_days_in_octaves_are_not_semidouble_feasts():
    for year in (1905, 1943, 2026):
        cal, _ = built(year)
        for _, d in everything(cal):
            if "DA.4.4" in d.citations:
                assert not re.search(r"(^|_)8_|_oct_|in_8", d.loser), d


def test_the_sacred_heart_octave_is_of_the_iii_order():
    # TAB.octavae-iii-ordinis: read in the "infra III ordinis" column, as the
    # days within the Christmas and Ascension octaves are
    [d] = on(1946, 7, 3, "6_in_8_SacredHeart", "commemorated")
    assert d.citations == ("OCC[Semiduplex, infra III ordinis]",)


def test_a_double_of_the_i_class_commemorates_a_day_in_the_sacred_heart_octave():
    # a common octave day would be omitted
    [d] = on(1935, 6, 29, "2_in_8_SacredHeart", "commemorated")
    assert d.winner == "petripauli"
    assert d.citations == ("OCC[Duplex I classis, infra III ordinis]",)


def test_no_commemoration_is_lost_without_a_record():
    for year in range(1900, 2101):
        cal, feasts = built(year)
        for f in feasts:
            records = cal.decisions.get(f.date, [])
            kept = {str(c.id) for c in f.commemorations} | {f.id}
            for i, d in enumerate(records):
                if d.outcome == "commemorated" and d.loser not in kept:
                    assert any(later.loser == d.loser
                               and later.outcome in ("omitted", "transferred")
                               for later in records[i + 1:]), (f.date, d)


def test_precious_blood_does_not_move_the_sacred_heart():
    # 1943: the Precious Blood, moved off the octave day of Corpus Christi,
    # reaches the Sacred Heart. DA.2.1: the primary feast keeps its day.
    days = {f.date.strftime("%m-%d"): f.id
            for f in LiturgicalCalendar(1943, "Roman", "la").build()}
    assert days["07-02"] == "SacredHeart"
    assert days["07-03"] == "pretiosissimisanguinis"


def test_every_universal_office_has_nobility_data():
    # a 0 is smaller than every real value, so it would win as noblest
    for name in ("dioceses/roman", "temporal/temporal_cycle"):
        data = yaml.safe_load((ROOT / "data" / f"{name}.yaml").read_text("utf-8"))
        assert [f["id"] for f in data["feasts"]
                if "999" not in str(f.get("id", 999))
                and (not f.get("nobility") or 0 in f["nobility"][:5])] == []


def test_days_in_the_ascension_and_corpus_christi_octaves_have_rite_sd():
    # RG.2.1: the Office is semidouble on days within octaves (nobility digit 5)
    data = yaml.safe_load(
        (ROOT / "data/temporal/temporal_cycle.yaml").read_text("utf-8"))
    ids = [f"in_8_Ascension_{n}" for n in range(1, 8)]
    ids += [f"{n}_in_8_CorpusChristi" for n in range(2, 9)]
    assert {f["id"]: f["nobility"][0] for f in data["feasts"]
            if f.get("id") in ids} == dict.fromkeys(ids, 5)


def test_every_rite_digit_is_in_the_scale():
    # docs/rubrics/nobility.md: 1-7; 8 and 9 are the old numbering
    feasts = [f for p in ROOT.glob("data/*/*.yaml")
              for f in yaml.safe_load(p.read_text("utf-8"))["feasts"]]
    assert [f.get("id") for f in feasts
            if "999" not in str(f.get("id", 999))
            and f.get("nobility") and f["nobility"][0] > 7] == []


def test_every_local_feast_has_nobility_data():
    # Hispaniae's one entry has no id and is not built (TODO.md)
    local = [f for p in ROOT.glob("data/*/*.yaml")
             if p.stem not in ("roman", "temporal_cycle", "hispaniae")
             for f in yaml.safe_load(p.read_text("utf-8"))["feasts"]]
    assert len(local) == 27
    assert [f["id"] for f in local if 0 in f["nobility"]] == []


@pytest.mark.parametrize("local, winner", [(1, "local"),       # proper
                                           (0, "universal"),   # a tie
                                           (2, "universal")])  # mere indult
def test_a_proper_feast_is_preferred_other_things_equal(local, winner):
    # DA.2.2(e); digit 6 of `nobility`
    feasts = [Feast(id=i, date=datetime(1900, 1, 27), rank_numeric=15,
                    rank_verbose="d", color="white",
                    nobility=(4, 2, 6, 8, 1, proper))
              for i, proper in (("universal", 0), ("local", local))]
    assert min(feasts, key=precedence).id == winner


def test_proper_character_comes_after_the_other_qualities():
    # DA.2.2(e) is "ceteris paribus": a higher rite still wins
    proper = Feast(id="p", date=datetime(1900, 1, 1), rank_numeric=15,
                   rank_verbose="d", color="white", nobility=(4, 2, 6, 8, 1, 1))
    higher = Feast(id="h", date=datetime(1900, 1, 1), rank_numeric=15,
                   rank_verbose="dm", color="white", nobility=(3, 2, 6, 8, 1, 0))
    assert precedence(higher) < precedence(proper)


@pytest.mark.parametrize("universal, local", [(8, 11), (7, 12), (6, 8)])
def test_persons_below_the_evangelists_are_equal(universal, local):
    # DA.2.1(d) stops at the Evangelists, so DA.2.2(e) decides
    feasts = [Feast(id=i, date=datetime(1900, 1, 28), rank_numeric=15,
                    rank_verbose="d", color="white",
                    nobility=(4, 2, 6, person, 1, proper))
              for i, person, proper in (("universal", universal, 0),
                                        ("local", local, 1))]
    assert min(feasts, key=precedence).id == "local"


def test_an_evangelist_is_still_above_a_martyr():
    feasts = [Feast(id=i, date=datetime(1900, 1, 1), rank_numeric=15,
                    rank_verbose="d", color="white",
                    nobility=(4, 2, 6, person, 1, proper))
              for i, person, proper in (("evangelist", 5, 0), ("martyr", 7, 1))]
    assert min(feasts, key=precedence).id == "evangelist"


def test_local_octave_day_yields_to_the_sacred_heart_octave_day():
    # DA.2.1(b): a III order octave is greater than a common one. With no
    # nobility data the patron's octave day won as noblest
    feast, commemorations, _ = day_of(1962, 7, 6, "D. Rhendonensis")
    assert feast.id == "8_SacredHeart" and "2100_oct_7" in commemorations


def meet(one, two):
    """rank() two offices on one weekday; each is (id, rank_numeric, nobility).
    Built by hand: no calendar in the data brings these together."""
    TRACE.clear()
    PENDING.clear()
    transferred_feasts.clear()
    date = datetime(2026, 4, 13)
    a, b = (Feast(id=i, date=date, rank_numeric=number, rank_verbose="d I cl",
                  color="white", nobility=digits, commemorations=[])
            for i, number, digits in (one, two))
    winner = rank(a, b)
    [d] = TRACE[date]
    return winner.id, d


ANNUNCIATION = ("annuntiatione", 2, (1, 1, 6, 2, 1, 0))
PRECIOUS_BLOOD = ("pretiosissimisanguinis", 2, (1, 2, 6, 1, 2, 0))
# the local entries have digit 6 = 1, proper
DEDICATION = ("dedication", 5, (1, 2, 4, 1, 1, 1))
LOCAL = ("local", 6, (1, 1, 4, 8, 1, 1))  # nobler by its digits than either


@pytest.mark.parametrize("one, two, winner", [
    # DA.2.1, the caution: the universal primary I class is preferred to any
    # particular feast, whatever its rest or octave
    (LOCAL, ANNUNCIATION, "annuntiatione"),
    (("dedication", 5, (1, 1, 4, 1, 1, 1)), ANNUNCIATION, "annuntiatione"),
    # and a Dedication, Title or principal Patron yields to nothing else
    (DEDICATION, LOCAL, "dedication"),
    (DEDICATION, ("pretiosissimisanguinis", 2, (1, 1, 4, 1, 2, 0)),
     "dedication"),
])
def test_the_caution_of_da_2_1(one, two, winner):
    for pair_ in ((one, two), (two, one)):
        kept, d = meet(*pair_)
        assert kept == winner
        assert d.outcome == "transferred"
        assert d.citations[-1] == "DA.2.1"


def test_the_caution_is_silent_between_universal_feasts():
    # it speaks of particular feasts, so here the characters decide, even for
    # the secondary feast (which has the better octave digit in this pair)
    kept, d = meet(("annuntiatione", 2, (1, 2, 6, 2, 1, 0)),
                   ("pretiosissimisanguinis", 2, (1, 1, 4, 1, 2, 0)))
    # (cited as DA.2.1 all the same, as a tie-break)
    assert kept == "pretiosissimisanguinis" and d.citations[-1] == "DA.2.1"


def test_a_dedication_is_still_ranked_by_the_table():
    # the caution only says who is nobler: a privileged feria still wins
    kept, d = meet(DEDICATION, ("de_Palm_f2", 3, (7, 2, 6, 13, 3, 0)))
    assert kept == "de_Palm_f2" and "DA.2.1" not in d.citations


def test_a_day_within_a_iii_order_octave_is_read_in_its_own_column():
    for day, winner, loser, cell in (
            ((1900, 5, 25), "gregoriivii", "in_8_Ascension_2", "Duplex minus"),
            ((1900, 5, 29), "mariaemagdalenaedepazzis", "in_8_Ascension_6",
             "Semiduplex")):
        [d] = on(*day, loser, "commemorated")
        assert d.winner == winner
        assert d.citations == (f"OCC[{cell}, infra III ordinis]",)


def pair(dynamic_rank, static_rank):
    TRACE.clear()
    PENDING.clear()
    transferred_feasts.clear()
    date = datetime(2026, 5, 17)
    a, b = (Feast(id="in_8_Ascension_1" if r == 17 else i, date=date,
                  rank_numeric=r, rank_verbose="sd", color="white")
            for i, r in (("a", dynamic_rank), ("b", static_rank)))
    winner = rank(a, b)
    [d] = TRACE[date]
    return winner.id, d


def test_a_day_within_a_iii_order_octave_can_be_a_row():
    # against an office that has only a column it is read, as TAB says, like a
    # day within a common octave: a II class Sunday is kept
    for ranks, sunday in (((8, 17), "a"), ((17, 8), "b")):  # either way round
        winner, d = pair(*ranks)
        assert winner == sunday
        assert d.citations[:2] == (
            "OCC[Dies infra Oct. communem, Dominica II classis]",
            "TAB.octavae-iii-ordinis")


def test_a_day_within_a_iii_order_octave_stays_the_column_against_a_feast():
    # as the row it would be omitted under a II class Double; III order days
    # are always at least commemorated
    winner, d = pair(17, 10)
    assert winner == "b"
    assert d.outcome == "commemorated"
    assert d.citations == ("OCC[Duplex II classis, infra III ordinis]",)


def test_primary_comes_before_personal_dignity():
    # DA.2.1(c) before (d): the primary saint is nobler than the secondary
    # Seven Sorrows of Passiontide, though Our Lady outranks him in dignity
    for year, day, saint in ((1961, 24, "gabrielisarch"),
                             (1902, 21, "benedicti")):
        [d] = on(year, 3, day, "SevenSorrows", "commemorated")
        assert d.winner == saint
        assert d.citations == ("OCC[Duplex majus, Duplex majus]", "DA.2.1")


def test_seven_sorrows_loses_only_by_cited_rule_no_special_rubric():
    # Looked for 2026-12-15: no special rubric in docs/rubrics makes the Seven
    # Sorrows of Passiontide outrank St Benedict or St Gabriel (the texts name
    # it only for the Prime responsory verse, RG). So it is commemorated by
    # them, every time with a citation.
    winners = set()
    for year in range(1900, 2101):
        cal, _ = built(year)
        for _, d in everything(cal):
            if d.loser == "SevenSorrows" and d.outcome == "commemorated":
                winners.add(d.winner)
                assert d.citations, (year, d)
    assert {"benedicti", "gabrielisarch"} <= winners


def test_st_joseph_still_outranks_the_seven_sorrows():
    [d] = on(2027, 3, 19, "SevenSorrows", "commemorated")
    assert d.winner == "josephisponsi"


def test_a_transferred_feast_keeps_its_octave_on_the_proper_days():
    # DA.4.8: the octave day is not transferred. In 1943 Corpus Christi moves
    # the Nativity of St John the Baptist to 25 June; the octave day stays 1 July
    days = {f.date.strftime("%m-%d"):
            [i for i in [f.id] + [str(c.id) for c in f.commemorations]
             if i.startswith("nativitatejoannisbaptistae")]
            for f in built(1943)[1]}
    assert days["06-25"] == ["nativitatejoannisbaptistae"]
    assert days["06-26"] == ["nativitatejoannisbaptistae_oct_2"]
    assert days["07-01"] == ["nativitatejoannisbaptistae_oct_7"]
    assert days["07-02"] == []


def test_the_octave_day_of_a_common_octave_is_a_greater_double():
    # DA.3.3: semidouble on the days within, greater double on the octave day
    cal = LiturgicalCalendar(2025, "Roman", "la")
    john = next(f for f in cal.build() if f.id == "nativitatejoannisbaptistae")
    ranks = {f.id[-1]: (f.rank_numeric, f.rank_verbose)
             for f in cal.expand_octaves(john)}
    assert ranks["6"] == (18, "sd")
    assert ranks["7"] == (13, "dm")


def test_days_within_a_common_octave_have_their_own_nobility():
    # DA.3.3: semidouble (5) on the days within. DA.2.1(b): the octave (4)
    # counts on the feast and the octave day only. Not days of rest either
    cal = LiturgicalCalendar(2025, "Roman", "la")
    john = next(f for f in cal.build() if f.id == "nativitatejoannisbaptistae")
    nobility = {f.id[-1]: tuple(f.nobility) for f in cal.expand_octaves(john)}
    assert [nobility[i] for i in "123456"] == [(5, 2, 6, 4, 1, 0)] * 6
    assert nobility["7"] == (3, 2, 4, 4, 1, 0)


def test_a_common_octave_day_yields_to_the_sacred_heart_octave_day():
    # DA.3.1, DA.2.1: both are greater doubles; the III order octave is nobler
    # than the common one of Ss. Peter and Paul
    day = next(f for f in LiturgicalCalendar(1962, "Roman", "la").build()
               if f.date.strftime("%m-%d") == "07-06")
    assert day.id == "8_SacredHeart"
    assert [str(c.id) for c in day.commemorations] == ["petripauli_oct_7"]


@pytest.mark.parametrize("year, day", [(2026, "11-02"), (2025, "11-03")])
def test_all_souls_commemorates_nothing(year, day):
    # DA.7.3; DA.4.6 gives it the same rights when moved to the 3rd
    cal, feasts = built(year)
    souls = next(f for f in feasts if f.date.strftime("%m-%d") == day)
    assert souls.id == "commemorationeomniumfideliumdefunctorum"
    assert souls.commemorations == []
    last = [d for date, d in everything(cal)
            if date == souls.date and d.loser and "omniumsanctorum_oct" in d.loser]
    # DA.4.6 now excludes it outright, before the table can commemorate it
    assert (last[-1].outcome, last[-1].citations) == ("omitted", ("DA.4.6",))


@pytest.mark.parametrize("year, date, winner, loser", [
    # NOT.9: the Friday after the Ascension octave ranks as a day within a
    # common octave, so a Simple is commemorated and a Double is kept
    (1905, "06-09", "de_Easter_6_f6", "primietfeliciani"),
    (2025, "06-06", "norberti", "de_Easter_6_f6"),
])
def test_the_friday_after_the_ascension_octave(year, date, winner, loser):
    cal, feasts = built(year)
    day = next(f for f in feasts if f.date.strftime("%m-%d") == date)
    assert day.id == winner
    assert loser in [str(c.id) for c in day.commemorations]
    [d] = [d for when, d in everything(cal)
           if when == day.date and d.loser == loser]
    assert d.outcome == "commemorated"
    assert "NOT.9" in d.citations


def day_of(year, month, day, diocese="Roman"):
    cal = LiturgicalCalendar(year, diocese, "la")
    date = datetime(year, month, day)
    feast = next(f for f in cal.build() if f.date == date)
    return feast, [c.id for c in feast.commemorations], cal.decisions.get(date, [])


@pytest.mark.parametrize("date, simple", [
    ((1901, 10, 26), "evaristi"),            # vigil of Ss. Simon and Jude
    ((1904, 8, 13), "hippolyticassiani"),    # vigil of the Assumption
    ((1900, 8, 18), "agapiti"),              # within the Assumption octave
])
def test_simple_outlives_our_ladys_saturday(date, simple):
    # RG.9.1, RG.9.2: the commemoration belongs to the day, not to the office
    # that first held it
    _, commemorations, records = day_of(*date)
    assert simple in commemorations
    mine = [r for r in records if r.loser == simple]
    assert mine[-1].outcome == "commemorated" and mine[-1].citations


def test_transferred_office_leaves_the_day_behind():
    # the octave day commemorated by a II class Double stays on its own day
    # when a primary I class Double moves that Double. Built by hand: no
    # calendar in the data has this case
    TRACE.clear()
    PENDING.clear()
    transferred_feasts.clear()

    def office(i, number, verbose):
        return Feast(id=i, date=datetime(1900, 5, 31), rank_numeric=number,
                     rank_verbose=verbose, color="white", commemorations=[])

    holder = rank(office("8_Ascension", 13, "dm"), office("held", 10, "d II cl"))
    assert [c.id for c in holder.commemorations] == ["8_Ascension"]
    kept = rank(office("nobler", 2, "d I cl"), holder)
    assert kept.id == "nobler" and transferred_feasts == [holder]
    assert [c.id for c in kept.commemorations] == ["8_Ascension"]
    assert holder.commemorations == []


def test_no_release_when_no_rule_displaced_the_holder():
    # 1910 Monday of Holy Week: the day within St Patrick's octave displaces the
    # feria with no rule; the feria's St Benedict must not take the Office
    feast, _, _ = day_of(1910, 3, 21, "Ad Melbournensis")
    assert feast.id != "benedicti"


@pytest.mark.parametrize("year, diocese", [(1910, "Ad Melbournensis"),
                                           (1908, "D. Rhendonensis")])
def test_citing_an_omission_changes_no_result(monkeypatch, year, diocese):
    # a citation explains a result, it must not decide one. Here every uncited
    # omission is given a dummy citation
    def results():
        return [(f.date, f.id, [c.id for c in f.commemorations])
                for f in LiturgicalCalendar(year, diocese, "la").build()]

    def cite(date, stage, outcome, winner, loser, citations=(), **kwargs):
        if outcome == "omitted":
            citations = citations or ("TEST",)
        record(date, stage, outcome, winner, loser, citations, **kwargs)

    record = rank_module.record
    uncited = results()
    monkeypatch.setattr(rank_module, "record", cite)
    assert results() == uncited


@pytest.mark.parametrize("where", [
    # the class of vigils and major ferias holds no Double
    "rank_numeric = 19 AND rank_verbose LIKE 'd%'",
    # the class of ferias holds nothing labelled semidouble
    "rank_numeric = 23 AND rank_verbose != 'feria'",
    # TAB.duplicia-ii-classis-primaria: a feast of the II class
    "id = 'Circumcision' AND rank_numeric != 10",
])
def test_offices_are_in_the_rank_their_label_names(where):
    conn = get_connection()
    rows = conn.execute(f"SELECT id FROM feasts WHERE {where}").fetchall()
    conn.close()
    assert [r[0] for r in rows] == []


@pytest.mark.parametrize("label, vigil", [
    ("v", True), ("d, mtv", False), ("sd, mtv", False),
])
def test_a_vigil_is_the_word_v_not_the_letter(label, vigil):
    office = Feast(id="x", date=datetime(1900, 1, 1), rank_numeric=19,
                   rank_verbose=label, color="white")
    assert is_vigil(office) is vigil


def test_a_double_on_a_sunday_is_not_anticipated_like_a_vigil():
    # 23 August 1908 is a Sunday: St Philip Benizi is commemorated on it
    assert "philippibenitii" in day_of(1908, 8, 23)[1]
    saturday, commemorations, _ = day_of(1908, 8, 22)
    assert "philippibenitii" not in [saturday.id, *commemorations]


AUSTRALIAN = ["Australiae", "D. Bathursten", "D. Lismoren", "D. Maitlanden",
              "Ad Melbournensis", "D. Rockhamptonen"]


def offices_and_commemorations(year, diocese):
    """date -> ids of the office said and of everything commemorated"""
    return {f.date: [f.id, *(str(c.id) for c in f.commemorations)]
            for f in LiturgicalCalendar(year, diocese, "la").build()}


@pytest.mark.parametrize("year, day", [(1962, 30), (2000, 29)])
def test_rennes_peter_and_paul_replaces_the_universal_feast_and_octave(year, day):
    days = offices_and_commemorations(year, "D. Rhendonensis")
    assert days[datetime(year, 6, day)][0] == "2100"
    assert [i for ids in days.values() for i in ids
            if i.startswith("petripauli")] == []


def test_the_sacred_heart_takes_29_june_from_peter_and_paul():
    # DA.2.1(b): both are kept as days of rest (TAB.festa-feriata, the Sacred
    # Heart "feriatis aequiparatum"), and a III order octave is greater than a
    # common one. Peter and Paul is transferred
    days = offices_and_commemorations(1962, "D. Rhendonensis")
    assert days[datetime(1962, 6, 29)][0] == "SacredHeart"
    assert days[datetime(1962, 6, 30)][0] == "2100"


def test_the_replacing_feast_keeps_the_universal_rank():
    # NOT.13: in 2000 the octave day of Corpus Christi is 29 June, and yields
    # to Peter and Paul as a primary Double of the I class of the universal
    # Church, which it still is under the local titles
    days = offices_and_commemorations(2000, "D. Rhendonensis")
    assert days[datetime(2000, 6, 29)][:2] == ["2100", "8_CorpusChristi"]


@pytest.mark.parametrize("diocese", AUSTRALIAN)
def test_australian_st_patrick_replaces_the_universal_one(diocese):
    days = offices_and_commemorations(1962, diocese)
    assert [i for ids in days.values() for i in ids
            if i == "patricii" or i.startswith("patricii_")] == []


def test_a_replacement_is_by_name_not_by_date():
    # Rennes keeps St Paul of Leon on 12 March; St Gregory is not replaced
    days = offices_and_commemorations(1962, "D. Rhendonensis")
    assert {"1100", "gregoriii"} <= set(days[datetime(1962, 3, 12)])


def test_the_replacing_octave_is_named():
    for year in (1962, 2000):
        for f in LiturgicalCalendar(year, "D. Rhendonensis", "la").build():
            if f.id.startswith("2100"):
                assert f.name, (f.date, f.id)


def test_every_replaced_feast_exists():
    # a misspelt id would silently keep both copies
    data = {p.stem: yaml.safe_load(p.read_text("utf-8"))["feasts"]
            for p in ROOT.glob("data/*/*.yaml")}
    universal = {f["id"] for f in data["roman"]}
    replaced = [f["replaces"] for feasts in data.values() for f in feasts
                if "replaces" in f]
    assert len(replaced) == 7 and set(replaced) <= universal


@pytest.mark.parametrize("one, two, cited", [
    # digits 1 to 5 decide: DA.2.1 (a) to (d)
    (("a", 15, (4, 2, 6, 8, 1, 0)), ("b", 15, (5, 2, 6, 7, 1, 0)), "DA.2.1"),
    (("a", 15, (4, 2, 6, 8, 2, 0)), ("b", 15, (4, 2, 6, 7, 1, 0)), "DA.2.1"),
    # only digit 6 differs: DA.2.2 (e)
    (("a", 15, (4, 2, 6, 8, 1, 1)), ("b", 15, (4, 2, 6, 8, 1, 0)), "DA.2.2"),
])
def test_a_tie_broken_by_the_characters_cites_da_2_1(one, two, cited):
    _, d = meet(one, two)
    assert d.citations[-1] == cited and d.basis == "source"


def test_a_tie_with_no_data_is_not_cited():
    _, d = meet(("a", 15, (0,) * 6), ("b", 15, (0,) * 6))
    assert d.citations == () and d.basis == "undecided"


def test_a_vigil_over_a_per_annum_feria_cites_rg_6_1():
    """RG.6.1: the Office is of the vigil. 727 such days in 1900-2100 had no
    citation; RG.6.5 excepts only temporal vigils, which meet no such feria."""
    vigils = {"vigiliajacobi", "vigiliaassumptionis", "vigiliaomniumsanctorum",
              "vigiliasimonisjudae", "bigiliaandreae",
              "vigilianativitatisjoannisbaptistae"}
    seen = 0
    for year in range(1900, 2101):
        cal, _ = built(year)
        for _, d in everything(cal):
            if (d.winner in vigils and d.outcome == "omitted"
                    and d.loser != "lady_saturday"):  # RG.8.1, cited already
                seen += 1
                assert d.citations == ("RG.6.1",) and not d.no_rule, d
    assert seen == 727


@pytest.mark.parametrize("year, philip, mark", [(1943, 4, 5), (2011, 2, 4)])
def test_two_waiting_transfers_the_more_solemn_goes_first(year, philip, mark):
    """RG.10.7, DA.2.1(b): Ss. Philip and James (a day of rest,
    TAB.festa-feriata) is placed before St Mark (not), though Mark was impeded
    first. The sample ordo places Mark first in 1943 and 2011."""
    days = {f.id: f.date for f in built(year)[1]}
    assert (days["philippijacobi"].month, days["philippijacobi"].day) == (5, philip)
    assert (days["marci"].month, days["marci"].day) == (5, mark)


def test_the_vigil_of_bartholomew_is_commemorated_with_st_philip_benizi():
    """23 August has two entries: Philip Benizi (a Double) and the vigil, a
    common vigil (DA.7.2), commemorated under a Double. On a Sunday (1908) the
    vigil is anticipated to the Saturday (NOT.3, RG.6.1)."""
    philip, commemorations, _ = day_of(1909, 8, 23)
    assert philip.id == "philippibenitii" and "vigiliabartholomaei" in commemorations
    assert "vigiliabartholomaei" in day_of(1908, 8, 22)[1]
    assert "vigiliabartholomaei" not in day_of(1908, 8, 23)[1]


def test_gordian_and_epimachus_are_commemorated_after_st_anthony():
    """10 May, 2026 (as in the sample ordo): the Sunday, with St Antoninus and
    then Ss. Gordian and Epimachus (a Simple) commemorated."""
    day, commemorations, _ = day_of(2026, 5, 10)
    assert day.id == "D_Easter_5"
    assert commemorations[:2] == ["antonini", "gordianiepimachi"]


def test_a_simple_is_dropped_on_the_ascension():
    """14 May, 2026: St Boniface (a Simple) gives way to a Double of the I class
    and is not commemorated; the sample ordo only names him under the heading."""
    day, commemorations, decisions = day_of(2026, 5, 14)
    assert day.id == "Ascension" and "bonifatii" not in commemorations
    assert [d.loser for d in decisions] == ["bonifatii"]


def test_angela_merici_is_on_31_may_and_the_queenship_is_not_kept():
    """The Queenship was instituted in 1954 (first kept 1955), outside this
    regime; until then St Angela Merici had 31 May (Divinum Officium's 1888
    calendar). 31 May 1904 is a Tuesday after Pentecost."""
    day, _, _ = day_of(1904, 5, 31)
    assert day.id == "angelaemarciciae"
    assert day_of(1904, 6, 1)[0].id != "angelaemarciciae"
    ids = {f.id for f in built(1904)[1]}
    assert "mariaevirginisreginae" not in ids


def all_souls_against(other_rank, other_verbose):
    TRACE.clear()
    PENDING.clear()
    transferred_feasts.clear()
    date = datetime(2026, 11, 2)  # a Monday
    souls = Feast(id=ALL_SOULS, date=date, rank_numeric=15, rank_verbose="d",
                  color="black")
    other = Feast(id="x", date=date, rank_numeric=other_rank,
                  rank_verbose=other_verbose, color="white")
    return date, souls, other


def test_all_souls_excludes_any_occurring_feast_da_4_6():
    # a Double of the II class (rank 10) would beat rank 15 in the table
    for swap in (False, True):
        date, souls, other = all_souls_against(10, "d II cl")
        won = rank(*((other, souls) if swap else (souls, other)))
        assert won.id == ALL_SOULS and not won.commemorations
        [d] = TRACE[date]
        assert (d.outcome, d.winner, d.loser, d.citations) == (
            "omitted", ALL_SOULS, "x", ("DA.4.6",))


def test_a_transferred_feast_is_not_placed_on_all_souls_da_4_6():
    _, souls, _ = all_souls_against(10, "d")
    assert not rank_module.free_for_transfer(souls)


def test_unplaced_record_carries_moved_from():
    TRACE.clear()
    PENDING.clear()
    transferred_feasts.clear()
    date = datetime(2026, 1, 15)
    f = Feast(id="a", date=datetime(2026, 1, 20), rank_numeric=10,
              rank_verbose="d", color="white")
    transferred_feasts.append(f)
    PENDING["a"] = date
    LiturgicalCalendar(2026, "Roman", "la")._trace_leftovers([], set())
    [d] = TRACE[date]
    assert (d.outcome, d.loser, d.moved_from) == ("unplaced", "a", date)
    transferred_feasts.clear()
