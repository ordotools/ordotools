# Breviary Rubrics Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A calendar that builds the same way every time, has its rubric sources in the repository, and records the rubric behind every occurrence and transfer decision.

**Architecture:** Clear the two module globals at the start of each build. Vendor the rubric texts into `docs/rubrics/` and hold each precedence table once, in `ordotools/tools/tables.py`. `rank()` records a `Decision` wherever it picks an outcome, without changing which outcome it picks.

**Tech Stack:** Python 3 standard library, pytest, SQLite (unchanged).

**Spec:** `docs/superpowers/specs/2026-12-12-breviary-rubrics-design.md` (steps 1-3 of its "Order of work")

## Global Constraints

- Regime: Roman Breviary after *Divino Afflatu*, before the 1955 simplification. Office only, universal calendar.
- No new dependencies.
- Very detailed documentation and a comment citing the rule at each branch are the user's explicit requirement. Do not trim them for brevity.
- Calendar output (date, feast, rank, commemorations) does not change in Tasks 2 and 3.
- Citations are recorded when the code decides, never reconstructed. A branch with no rule records `undecided`; it never borrows a nearby citation.
- Cite only what the code actually does. `NOT.n` rules the code does not yet apply are not cited.
- Citation forms: `DA.t.p`, `RG.t.p`, `NOT.n`, `TAB.slug`, `OCC[row, column]`, `CONC[row, column]`.
- In both tables rows are the first or preceding office, columns the second or following.
- Before an ID is first cited, compare its Latin with the matching paragraph in `~/github/divinum-officium/web/www/horas/Help/Rubrics/` (`DA.t` is `Nt.txt`, `RG.t` is `Rtt.txt`).
- Never commit `tests/performance_history.json`, the file `]`, or `.fuse_hidden*`.

## Review Focus

1. Two builds in one process, or one instance built twice: identical results (Task 1).
2. An office transferred but never placed before 31 December: visible as `unplaced`, not lost (Task 3).
3. A rank with no row or column in the table: `undecided`, not a silent Double I class (Task 3).
4. 2 November on a Sunday (2025): All Souls moves to the 3rd with `DA.4.6` (Task 3).
5. Leap years around 24-28 February: every record is dated within the built year, on the day it concerns (Task 3).

---

### Task 1: Repeatable builds and a full snapshot

**Files:**
- Modify: `ordotools/tools/main.py` (`build`)
- Create: `tests/test_determinism.py`, `tests/snapshot.py`, `tests/snapshot_hashes.json`, `tests/test_snapshot.py`

**Interfaces:**
- Produces: `tests.snapshot.snapshot(year: int) -> str`, one line per day: `date|id|rank_numeric|comma-joined commemoration ids`. `python -m tests.snapshot write` rewrites the hashes; `python -m tests.snapshot dump YEAR` prints a year.

- [ ] **Step 1: Write the failing test** in `tests/test_determinism.py`

```python
from ordotools import LiturgicalCalendar


def days_of(year):
    return [(f.date, f.id, tuple(str(c.id) for c in f.commemorations))
            for f in LiturgicalCalendar(year, "Roman", "la").build()]


def test_build_does_not_depend_on_earlier_builds():
    first = days_of(2027)
    days_of(1943)
    assert days_of(2027) == first
```

- [ ] **Step 2: Run it.** `python3 -m pytest tests/test_determinism.py -v` — expected: FAIL (commemorations differ).

- [ ] **Step 3: Fix.** At the start of `build()`, clear `rank.transferred_feasts` and `commemorations.MONTH` (`.clear()` on the existing lists). Mark it `# ponytail: module globals reset per build; not thread-safe, move onto the instance if builds ever run concurrently`.

- [ ] **Step 4: Run it.** Same command — expected: PASS.

- [ ] **Step 5: Write `tests/snapshot.py` and `tests/test_snapshot.py`.** Years 1900-2100, `"Roman"`, `"la"`. `snapshot_hashes.json` maps year to the SHA-256 of `snapshot(year)`. The test `test_calendar_output_unchanged` asserts the list of years whose hash differs is `[]`.

- [ ] **Step 6: Generate and run.** `python3 -m tests.snapshot write && python3 -m pytest tests/test_snapshot.py tests/test_determinism.py` — expected: 2 passed.

- [ ] **Step 7: Record the sample-year baseline.** `python3 -m pytest tests/test_sample_years.py -s | tail -5`. It fails today (36 years, 73 days); put the new counts in the commit message.

- [ ] **Step 8: Commit** the design, this plan, the fix and the tests.

```bash
git add docs/superpowers ordotools/tools/main.py tests/test_determinism.py tests/snapshot.py tests/snapshot_hashes.json tests/test_snapshot.py
git commit -m "FIX: a build no longer depends on earlier builds"
```

---

### Task 2: Rubric sources, tables and the ID check

**Files:**
- Create: `docs/rubrics/{README.md, part_A_additiones_DA.md, part_B_rubricae_generales_RG.md, editorial_notes.md, notanda.md, tabellae.md, tables.md, occurrence.md, LICENSE-divinum-officium}`
- Create: `ordotools/tools/tables.py`, `tests/test_citations.py`
- Modify: `ordotools/tools/rank.py` (use `OCCURRENCE`)

**Interfaces:**
- Produces, in `ordotools/tools/tables.py`: `OCCURRENCE`, `CONCURRENCE` (tuples of tuples of int), `OCC_ROWS`, `OCC_COLUMNS`, `CONC_ROWS`, `CONC_COLUMNS` (tuples of the Latin labels).
- Produces, in `tests/test_citations.py`: `citation_exists(cid: str) -> bool`.

- [ ] **Step 1: Copy the sources.** The three checker-skill files come from `~/.claude/plugins/synced/85754e60*/divine-office-rubric-checker/skills/divine-office-rubric-checker/references/`, unchanged (the skill's IDs are canonical). `notanda.md` and `tabellae.md` come from Divinum Officium's `Notanda.txt` and `Tabellae.txt`, with its `LICENSE`. Number the notes `**NOT.1**` (the unnumbered opening paragraph) to `**NOT.15**`. Give each class list an anchor `**TAB.slug**` (for example `**TAB.dominicae-i-classis**`).

- [ ] **Step 2: Mark scanning errors** in `notanda.md` and `tabellae.md` with `†`, keeping the original reading. Known: III Lent missing from the I class Sundays; `NOT.8` "mon" for "non".

- [ ] **Step 3: Create `tables.py`.** `OCCURRENCE` is the `ranking_table` now in `rank.py`, moved unchanged. Columns, left to right: S. Maria in Sabbato; Dies Octava simplex; Feria major non privilegiata; Dies infra Oct. communem; infra III ordinis; infra II ordinis; Semiduplex; Duplex minus; Duplex majus; Dies Octava communis vel III ordinis; Dies Octava II ordinis; Duplex II classis; Duplex I classis; Feria privilegiata, Vigilia I cl. vel dies infra Oct. I ordinis; Dominica minor vel Vigilia Epiphaniae; Dominica II classis; Dominica I classis. Rows, top to bottom: Duplex I classis; Duplex II classis; Dies Octava communis; Duplex majus; Duplex minus; Semiduplex; Dies infra Oct. communem; Vigilia; Dies Octava simplex; Simplex.

`CONCURRENCE`, columns left to right: Die Octava vel Festo simplici; S. Maria in Sabbato; Die infra Oct. communem; Die infra Oct. privilegiatam; Semiduplici; Duplici minori; Duplici majori; Die Octava duplici majori; Duplici II classis; Duplici I classis; Dominica vel Vigilia Epiphaniae.

| Row | Values |
|---|---|
| Dominica | 4 0 4 4 4 4 4 4 3 3 0 |
| Duplex I classis | 2 2 2 4 4 4 4 4 4 5 4 |
| Duplex II classis | 2 2 2 4 4 4 4 4 5 3 4 |
| Dies Octava privilegiata | 4 4 4 4 4 4 4 4 3 3 4 |
| Dies Octava communis | 4 4 4 4 4 4 4 5 3 1 3 |
| Duplex majus | 4 4 4 4 4 4 5 3 3 1 3 |
| Duplex minus | 4 4 4 4 4 5 3 3 3 1 3 |
| Semiduplex | 4 4 4 4 5 3 3 3 1 1 3 |
| Dies infra Octavam privilegiatam | 4 0 0 0 3 3 3 3 3 3 3 |
| Dies infra Octavam communem | 4 0 0 0 3 3 3 3 1 1 3 |

- [ ] **Step 4: Check both tables cell by cell** against `occurrence.gif` and `concurrence.gif`. Report any cell that differs; do not pick one silently.

- [ ] **Step 5: Write `tables.md`** with both tables and the rule codes (occurrence 0-8, concurrence 0-5, Latin and English), `occurrence.md` (what the rules require, which function applies each, what is missing), and `README.md` (index, citation forms, source precedence).

- [ ] **Step 6: Write the tests**

```python
def test_tables_match_the_docs():
    assert parse_table("Occurrence") == OCCURRENCE
    assert parse_table("Concurrence") == CONCURRENCE


def test_every_cited_id_exists():
    missing = [c for c in cited_in("ordotools") if not citation_exists(c)]
    assert missing == []


def test_unknown_ids_are_rejected():
    assert citation_exists("DA.4.1")
    assert not citation_exists("DA.4.99")
    assert not citation_exists("OCC[Simplex, Nemo]")
```

`parse_table(heading)` reads the Markdown table under that heading in `tables.md`; `cited_in(dir)` regex-scans its `.py` files for the citation forms, skipping f-string templates (no `{` or `}` inside a match).

- [ ] **Step 7: Run.** `python3 -m pytest tests/test_citations.py tests/test_snapshot.py` — expected: all pass.

- [ ] **Step 8: Commit.** `git add docs/rubrics ordotools/tools/tables.py ordotools/tools/rank.py tests/test_citations.py && git commit -m "DOCS: vendor rubric sources and tables, with an ID check"`

---

### Task 3: Record every occurrence and transfer decision

**Files:**
- Create: `ordotools/tools/trace.py`, `tests/test_trace.py`
- Modify: `ordotools/tools/rank.py`, `ordotools/tools/main.py`, `docs/rubrics/occurrence.md`

**Interfaces:**
- Consumes: `tables.OCCURRENCE`, `OCC_ROWS`, `OCC_COLUMNS`; `tests.test_citations.citation_exists`.
- Produces, in `trace.py`:
  - `Decision` (frozen dataclass): `stage: str` (`"occurrence"`, `"transfer"`), `outcome: str` (`"celebrated"`, `"commemorated"`, `"omitted"`, `"transferred"`, `"placed"`, `"unplaced"`), `winner: str | None`, `loser: str | None`, `citations: tuple[str, ...]`, `basis: str`, `moved_from: datetime | None = None`.
  - `basis_for(citations) -> str`: empty → `"undecided"`; every cited ID is in `DAGGER` → `"uncertain"` (a `†` paragraph beside a sound table cell does not downgrade it); all `RG.` → `"Part B only"`; otherwise `"source"`.
  - `DAGGER` is a `frozenset` written into `trace.py` (`docs/` is not packaged, so never read it at runtime). `test_dagger_matches_editorial_notes` asserts it equals the IDs in `editorial_notes.md`.
  - `record(date, stage, outcome, winner, loser, citations=(), moved_from=None, basis=None) -> None` (`basis` overrides `basis_for`; used for `"supplied"`) and `TRACE: dict[datetime, list[Decision]]`.
  - `LiturgicalCalendar.decisions: dict[datetime, list[Decision]]`, a copy of `TRACE` set by `build()`, cleared per build like the Task 1 globals.

- [ ] **Step 1: Write the failing tests** in `tests/test_trace.py`

```python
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
             if d.loser == "commemorationeomniumfideliumdefunctorum" and d.outcome == "transferred"]
    assert moved and "DA.4.6" in moved[0].citations


def test_basis_and_citations_are_honest():
    for year in range(1900, 2101):
        cal, _ = built(year)
        for date, d in everything(cal):
            assert date.year == year
            assert all(citation_exists(c) for c in d.citations)
            if d.basis == "undecided":
                assert not d.citations
            if d.citations:
                assert d.basis != "undecided"


def test_every_transfer_ends_somewhere():
    for year in range(1900, 2101):
        cal, _ = built(year)
        records = [d for _, d in everything(cal)]
        sent = {d.loser for d in records if d.outcome == "transferred"}
        ended = {d.winner or d.loser for d in records if d.outcome in ("placed", "unplaced")}
        assert sent <= ended, (year, sent - ended)


def test_rank_outside_the_table_is_undecided():
    TRACE.clear()
    transferred_feasts.clear()
    date = datetime(2026, 1, 15)
    a = Feast(id="a", date=date, rank_numeric=99, rank_verbose="?", color="white")
    b = Feast(id="b", date=date, rank_numeric=22, rank_verbose="s", color="white")
    rank(a, b)
    assert [d.basis for d in TRACE[date]] == ["undecided"]
```

- [ ] **Step 2: Run.** `python3 -m pytest tests/test_trace.py` — expected: FAIL (no `decisions`).

- [ ] **Step 3: Write `trace.py`**, then record in `rank.py` at each place an outcome is chosen. Do not change any condition or return value. Give each `record()` call a one-line English comment saying what the cited rule requires.

| Branch in `rank()` / helpers | Candidate citations (verify against the text) |
|---|---|
| Table code 1, 2 (one office, nothing of the other) | the `OCC[...]` cell; the loser is `omitted` |
| Table code 3, 4 | cell; `DA.4.4` when the loser is a Double or Semidouble |
| Table code 5, 6 | cell; `DA.4.3` |
| Table code 7, 8 (nobility decides) | cell only; `DA.2.1` is not cited until the meaning of the six `nobility` numbers is documented |
| `nobility` equal, empty, or all zeros on either side (all zeros means no data) | none (`undecided`) |
| Table code 0, or a rank with no row or column | none (`undecided`); the cell is not cited |
| Where the column is Dominica I or II classis, or Dominica minor | add `DA.4.1`, `DA.4.1`, `DA.4.2` |
| Commemorations stored with a feast (`commemorations` column, attached by `_hydrate_feast` or absorbed by `commemorate`) and not already recorded | none; `basis="supplied"` (calendar data, 17 feasts) |
| All Souls on a Sunday | `DA.4.6` |
| Vigil and major feria branches (19) | these only choose row and column; the table result above applies |
| Our Lady on Saturday (21) | `RG.8.1` if the text covers the case, else none |
| Feria (23), either side | `RG.5.1` if the text covers the case, else none |
| Transferred office placed (`cal_merger`, end of `rank`) | `DA.4.3` for a Double I or II class; `DA.4.6` for All Souls; else none |

If a cited paragraph says something other than what the code did, cite only the cell (or nothing) and note the disagreement in `occurrence.md`. Where a rule explains a feast sitting in a class it does not have (Circumcision, `NOT.13`), cite it beside the cell only if it really says so.

`Feast` uses `slots=True`, so keep a transferred office's original date in `trace.py`, keyed by id. Record `transferred` once, on that date; a pending transfer that is offered again and impeded again adds no new record. At the end of `build()`, record `unplaced` with no citations for anything still in `transferred_feasts`.

- [ ] **Step 4: Run.** `python3 -m pytest tests/test_trace.py tests/test_snapshot.py tests/test_citations.py tests/test_determinism.py` — expected: all pass, snapshot included.

- [ ] **Step 5: Write the work queue.** In `occurrence.md`, list every distinct `undecided` situation and every disagreement over 1900-2100: the two ranks, the outcome, one example date, and a count. Also list:
- every code 7/8 decision where a side has all-zero `nobility` (today 64 of 236; 311 of 1053 feasts have no data);
- each `rank_numeric` whose feasts do not fit its table label (for example 3 holds Circumcision, `d II cl`, under "Feria privilegiata, Vigilia I cl.").

This list drives the next plan.

- [ ] **Step 6: Commit.** `git add ordotools/tools tests/test_trace.py docs/rubrics/occurrence.md && git commit -m "FEAT: record the rubric behind each occurrence and transfer"`
