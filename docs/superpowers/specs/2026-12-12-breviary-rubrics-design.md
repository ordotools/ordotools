# Breviary rubrics and a cited ordo: design

Branch: `breviary-rubrics`. Regime: Roman Breviary after *Divino Afflatu*, before the 1955 simplification.

## Intent

Build the Divine Office rubrics on top of the existing calendar and produce an ordo in which every decision shows the exact rubric used to reach it.

Two hard requirements:

1. Very detailed documentation: Markdown documents for the rubrics, and code comments citing the rule wherever it is used.
2. The ordo can show, beside each decision, the rubric(s) that produced it.

## Scope

In: the Office only (occurrence, transfer, concurrence, commemorations, the Office lines of the ordo), universal Roman calendar.

Later, not now: the Mass; Dedication, Title, Patron and other local propers.

The target layout is `~/ordo-sisters/main.tex` without its `Miss` lines. In that sample the Lauds commemorations appear only on the `Miss` line, so the Office ordo has its own `Matins` line (Nocturns and lessons, ninth lesson) and its own `Laud` line (psalm scheme, commemorations).

## Sources

| Cite as | What | Where it comes from |
|---|---|---|
| `DA.t.p` | Additiones et Variationes (1911) | checker skill `part_A`; Latin also in Divinum Officium `N1-N9.txt` |
| `RG.t.p` | Rubricae Generales | checker skill `part_B`; Divinum Officium `R01-R37.txt` |
| `OCC[row, column]` | Table of occurrence, with its rule number | Breviary table (`occurrence.gif`) |
| `CONC[row, column]` | Table of concurrence, with its rule number | Breviary table (`concurrence.gif`) |
| `NOT.n` | Notes on the two tables | `Notanda.txt` |
| `TAB.section` | Which feasts, Sundays, ferias, vigils and octaves belong to each class | `Tabellae.txt` |

Divinum Officium is MIT-licensed; its notice travels with the copied text.

The checker skill's IDs are the canonical ones, so the skill can audit the ordo; its bilingual files are copied in. Some titles have one more numbered paragraph there than in Divinum Officium (N1, N7, R6, R7, R16, R19, R22, R28, R29, R32), so each rule's Latin is checked against the Divinum Officium paragraph before it is first cited.

`Tabellae.txt` outranks outside knowledge on class lists. It puts the Sundays of Lent in class I (III is missing, apparently a scanning error), as the database does, while the checker skill's supplied list puts II-IV in class II.

All of it is copied into `docs/rubrics/`, so the repository does not depend on the plugin or on a second checkout. The text is scanned and has errors (for example `DA.4.1` reads "I classis" for "II classis", and the Sunday lists in `Tabellae.txt` appear to have gaps). Corrections are marked `†` with the original reading kept.

In both tables, **rows are the first or preceding office, columns the second or following** (stated in the preface to `Tabellae.txt`).

## Citations

A decision record is made at the moment the code decides, never reconstructed afterwards:

- stage (occurrence, transfer, concurrence, commemoration, hour)
- the offices involved, including the loser
- the outcome (celebrated, commemorated, omitted, transferred from and to, split at the chapter)
- the citations
- basis: `source`, `Part B only`, `uncertain` (rests on a `†` reading), `supplied` (outside knowledge), or `undecided` (no rule found)

Records are attached to the **day**, so that an omitted or transferred office, which is no longer in the calendar, still shows with its reason (the sample prints `De S Bonifatio M` on Ascension). Code that picks an outcome without a rule must record `undecided`; it may not borrow a nearby citation.

Order of application (builder's call): first the special rules (the `NOT` entries and the cases `DA` names, such as `DA.4.6`), which are exceptions to the tables; otherwise the table cell. Cite both, plus the agreeing `DA`/`RG` paragraph. `DA` overrides `RG`. `uncertain` is only for results resting on a `†` reading.

## Documentation

`docs/rubrics/`:

- the source texts above, each rule addressable by its ID
- the two tables transcribed in Markdown, rule codes and notes included
- one document per stage, saying in plain English what the rules require, which function applies each, and what is not yet implemented

There is one copy of each table in code, and a test that it equals the Markdown transcription. The concurrence table is checked cell by cell (10 rows, 11 columns) against the image.

Code comments name the rule at the line that applies it. One test fails if the code or a built ordo cites an ID that does not exist in `docs/rubrics/`.

## What exists, and its problems

- `tools/rank.py` already holds the occurrence table, matching the Breviary table cell for cell. It has no citations.
- It silently picks a winner for empty cells (code 0), and treats an unlisted rank as row 0 (Double I class) or column 0.
- Several cases (All Souls, ferias, Our Lady on Saturday, vigils) bypass the table.
- `transferred_feasts` (`rank.py`) and `MONTH` (`commemorations.py`) are module globals, so one year's build changes the next.
- `seasonal_commemorations` puts Mass orations into the same list as Office commemorations. The Office must not print them.
- There is no concurrence, and the Hours fields are empty.
- The meaning of the six `nobility` numbers is undocumented.
- `tests/test_sample_years.py` currently fails: 28 years clean, 36 with mismatches (73 days).

## Order of work

Each step ends with tests passing as well as before, and is its own commit.

1. **Fix the shared state** so a year builds the same every time. Record the new sample-year baseline.
2. **Documentation base**: copy the sources, transcribe the tables, add the ID test.
3. **Cite occurrence and transfer** without changing results. Before starting, save a snapshot of every day of many years (date, feast, rank, commemorations); the output must be identical after each commit. The sample-year test alone compares only names. Then list every `undecided` record as a work queue.
4. **Fix occurrence** where a rule shows the current result is wrong (missing Rogation, vigil and simple commemorations are known cases), one rule at a time, each with a test.
5. **Concurrence**: a pass over consecutive days using `CONC`, `DA.6`, `RG.11` and the `NOT` entries. Requires decoding `nobility` and knowing whether a feast is of the Lord and whether two offices are of the same Person; add explicit data where the numbers do not say.
6. **Commemorations**: order per `DA.7.5`, Lauds-only and Vespers rules per `DA.7` and `RG.9`.
7. **Office lines of the ordo**: rank and colour; which psalm scheme (A/B); Preces and Suffrages; a Matins line and a separate Lauds line; Vespers; Compline; seasonal doxology notes.
8. **Ordo output**: LaTeX in the sample layout, with a switch for the proof copy that prints citations and basis beside each line.

Steps 1-3 are the first implementation plan. Later steps get their own.

## Checking

- The sample shows layout, not the universal calendar: nearly every day in it depends on the Dedication, so it cannot test correctness until local propers exist.
- Correctness is checked against local Divinum Officium (Divino Afflatu, universal calendar) and the checker skill. A disagreement is something to resolve from the text, not an automatic correction.

## Confirmed conventions

- "A" means the festal (Sunday) psalms of `DA.1.2`; "B" means the weekday psalms of `DA.1.3`. Likewise for Compline.
- `(mtv)` means *mutatur tertius versus* (the changed third verse of the hymn *Iste Confessor*). It stays in the ordo; the database already flags it. No rule in the sources above was found for it, so it is cited as `supplied`.
- Martyrology notes (`In Mart in 1 loco`) are left out of the first ordo, since the sources above do not govern them.
