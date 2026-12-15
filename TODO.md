# TODO

Breviary rubrics and a cited ordo. Regime: after *Divino Afflatu*, before 1955.

Background:

- Design: [docs/superpowers/specs/2026-12-12-breviary-rubrics-design.md](docs/superpowers/specs/2026-12-12-breviary-rubrics-design.md)
- Cases with examples and counts: [docs/rubrics/occurrence.md](docs/rubrics/occurrence.md)

Done: repeatable builds, rubric sources in `docs/rubrics/`, a recorded citation
behind each occurrence and transfer decision (`LiturgicalCalendar.decisions`).

Done 2026-12-13: `nobility` numbers documented; values filled for the Precious
Blood and corrected for the Sacred Heart and John the Baptist; the Corpus Christi
part of `NOT.13`. Sample years: 29 clean, 35 with mismatches (60 days).

Done 2026-12-13: a transferred feast now skips Sundays, I and II class Doubles
and privileged vigils (`DA.4.3`). Sample years: 49 mismatched days, was 60.

Done 2026-12-13: the Wednesday of the Rogations is ranked as the Vigil of the
Ascension; the Tuesday's omission cites `RG.5.1`. Sample years: 44 days.

Done 2026-12-13: every universal office has `nobility` values, and the marked
rite digits are renumbered. Sample years: 42 days.

Done 2026-12-14: days within the Ascension and Christmas octaves are rank 17,
which the table now reads as a row and as a column; 644 decisions gained a
citation and no day's result changed. Sample years: 42 days.

Done 2026-12-14: the Sacred Heart octave days are rank 17 too; 168 days in
1900-2100 gain their commemoration. Sample years: 42 days.

Done 2026-12-14: primary or secondary is compared before personal dignity
(`DA.2.1` c, d), so St Benedict and St Gabriel take the day from the Seven
Sorrows of Passiontide (12 days). Sample years: 46 days, the 4 new ones expected.

Done 2026-12-14: a transferred feast's octave is counted from its proper day
(`DA.4.8`): 63 days in 1900-2100 are renumbered. Sample years: 46 days.

Done 2026-12-14: the octave day of a common octave is rank 13, a greater double
(`DA.3.3`), with its own rite digit (`DA.2.1` a). 911 days in 1900-2100 change,
8 of them in the office said (6 July, over a day within the Sacred Heart
octave); the rest gain the octave day's commemoration or lose the seasonal
orations. Sample years: 42 days (6 July now agrees in 1905, 1916, 1943, 2011).

Done 2026-12-14: All Souls commemorates nothing (`DA.7.3`): a day within the All
Saints octave is dropped from it in all 201 years, on the 2nd or the 3rd. Sample
years: 42 days.

Done 2026-12-14: the Friday after the Ascension octave is rank 18, as a day within
a common octave (`NOT.9`). A Simple is now commemorated on it (21 days in
1900-2100), a Double or Semidouble commemorates it (124 days), and on 50 days it
stands alone, no longer with the Fidelium oration (which moves to a later feria
on 10 days). Sample years: 34 days, was 42.

Done 2026-12-14: a commemoration stays with its day when the office holding it
is omitted or moved (`RG.9.1`, `RG.9.2`), ranked again against the office
kept. 86 days in 1900-2100 in every calendar gain a Simple displaced with
Our Lady on Saturday; in Rennes a transferred feast leaves the Ascension octave
and Rogation commemorations behind. Sample years: 34 days (unchanged).

Done 2026-12-14: the local feasts have `nobility` values, and a proper feast is
preferred to a universal one, other things equal (`DA.2.2` e). Persons below
the Evangelists compare as equal (`DA.2.1` d). Only Rennes changes: Our Lady
Mediatrix, proper to the diocese, keeps 31 May in all 201 years and the
Queenship is transferred; on 6 July the Sacred Heart octave day takes the day
from the patron's on 5 (`DA.2.1` b, the octave digit). Sample years: 34 days
(unchanged).

Done 2026-12-14: the Circumcision is rank 10 (`TAB.duplicia-ii-classis-primaria`;
no result changes, nothing else falls on 1 January; `RG.10.1` may still protect
the day against a I class Double, see `occurrence.md`), St Philip Benizi
is a Double at rank 15, the rank 23 weekdays are labelled `feria`, and a vigil
is the word `v`, not the letter. In all calendars only 22 and 23 August change:
on a Sunday St Philip is commemorated that day (not on the Saturday), and on a
weekday they lose the seasonal orations. Their decisions are now cited. Sample
years: 34 days (unchanged).

Done 2026-12-14: the days within the Ascension and Corpus Christi octaves have
rite digit 5 (`sd`, `RG.2.1`) instead of the old 9. No result changes in any
calendar, 1900-2100. Sample years: 34 days (unchanged).

Done 2026-12-15: a local feast can name the universal one it replaces
(`replaces`), which then leaves that calendar with its octave. In the six
Australian calendars `patricii` is no longer commemorated on 17 March (201 days
each). In Rennes the universal Peter and Paul no longer doubles the local one,
nor is transferred beside it; 1164 days in 1900-2100 change:

- 205 change office: 151 on 30 June (St Paul is back), 38 on 3 July (St Leo II),
  8 on 30 June (Sacred Heart octave day), 4 on 30 June (Corpus Christi octave
  and its octave day), 4 on 29 June (`2100` instead of `petripauli`).
- 197 change only their rank number (29 June).
- 762 only lose a duplicate `petripauli_oct_*` commemoration.

The local entry takes rank 2 (still the universal primary I class, `NOT.13`)
and gains `infra_oct_name`, so its octave stays named (839 unnamed days before,
526 now, all from other octaves). From 28 June to 7 July Rennes now matches the
Roman calendar except 29-30 June in years like 1962, where its Peter and Paul
keeps the day from the Sacred Heart, as before. Roman and Hispaniae are
unchanged. Sample years: 34 days (unchanged).

Done 2026-12-15: `nobility` values agree with their definitions (230 digits on
172 entries; `tests/test_nobility.py`). Only Rennes changes: the Sacred Heart
takes 29 June from Ss. Peter and Paul (`DA.2.1` b), which move to the 30th
(10 days in 1900-2100: 29 and 30 June in 5 years). Sample years: 34 days
(unchanged). Left open in `nobility.md`.

Done 2026-12-15: the generated days within a sanctoral octave have their own
`nobility`: rite 5 (`DA.3.3`), not a day of rest, no octave (`DA.2.1` b). No
day's result changes in any of the 9 calendars, 1900-2100. Sample years: 34 days
(unchanged).

Done 2026-12-15: the caution of `DA.2.1` is enforced where the table asks which
office is nobler (`caution()` in `rank.py`). No day or decision changes in any of
the 9 calendars, 1900-2100: no real meeting needs it, so it is tested with
offices built by hand. St Melanius (rank 6) is not yet counted as a principal
Patron. Sample years: 34 days (unchanged).

Done 2026-12-15: every office's rank checked against the class lists of
`tabellae.md` (`tests/test_ranks.py`; [occurrence.md](docs/rubrics/occurrence.md)).
Two ranks corrected, no day's result changes in any of the 9 calendars,
1900-2100 (only the number itself: 201 days of `8_Epiphany` in each, and St
Melanius's day in Rennes): the octave day of the Epiphany is rank 4 (a II order
octave, as Corpus Christi's), not 13, and St Melanius, principal Patron, is rank
5, not 6. Sample years: 34 days (unchanged). Left wrong, since the right rank
gives a wrong result until a rule is implemented: see the `NOT` and `DA.3.5`
items below.

**Start here:** the unchecked items below are in order of execution: take the
first `- [ ]` from the top. If it cannot be done (it needs the author, or a
source that cannot be found), leave it unchecked, add an indented `Blocked:` line
saying why, and take the next one without such a line.

## How to check

- Tests: `env/bin/python -m pytest tests` (all should pass; the sample-year test is dormant: `SAMPLE_YEARS=1` runs it, and it fails).
- After editing `data/*.yaml`: `env/bin/python build_database.py`, and commit the database.
- Before `python -m tests.snapshot write`: compare `dump YEAR` for every changed year.

## Rules for all of this work

- A wrong result needs its rule checked against the Latin first.
- Very detailed documentation: Markdown, and a comment citing the rule where the code applies it.
- A citation is recorded when the code decides. No supporting rule means `undecided`; never borrow a nearby one.
- A change to results gets its own test, then `python -m tests.snapshot write`. Read the differences first (`dump YEAR` before and after).

## 1. Make overnight runs safe

Test noise and stray files stay out of commits, and citing an omission stops changing results.

- [x] Running the tests rewrites `tests/performance_history.json`.
  The file is still written locally, but is now untracked and ignored.
- [x] Stray files: `]` in the repository root and `ordotools/.fuse_hidden*`.
  Deleted and ignored: `]` and 13,553 `.fuse_hidden` files (424 MB), all
  committed in `9e4025f`, which still holds them in history.
- [x] A holder omitted by an uncited decision keeps its commemorations
  (`omitted_without_rule`), so citing an omission can change a result: diff all
  calendars after adding such a citation.
  Now `displaced_by_no_rule`: the empty table cell marks the decision
  (`Decision.no_rule`) and citations are not read. All 9 calendars are unchanged
  for 1900-2100. The only such holders are Holy Week ferias (`DA.3.5`, below).

## 2. Correct the data that decides precedence

Everything after this reads rank and `nobility`.

- [x] **Ranks in the wrong class:** Circumcision at rank 3 (the wiki rank list puts it there; no rubric checked), Doubles at rank 19, weekdays labelled `sd` at rank 23. A vigil test (`"v" in rank_verbose`) also matches `d, mtv`, so such a Double is anticipated from Sunday as if a vigil.
- [x] **Renumber rite digits:** 14 `sd` entries still marked `check`; the rest are done.
- [x] **A local feast does not replace the universal one:** in Rennes Ss. Peter
  and Paul (and its octave) commemorates itself, and every Australian calendar
  commemorates `patricii` under its own St Patrick. Needs a way to name the
  replaced feast (replacing by date would drop St Gregory under another feast).
  Do it before correcting Peter and Paul's rest digit or primary/secondary: the
  two copies would then tie, and argument order would decide 29 June.
  Local entries now say `replaces: <id>` (see `occurrence.md`).
- [x] **Correct `nobility` values** that differ from their definitions (listed in `nobility.md`), including the rest digit of Peter and Paul, the Baptist, St Joseph and the Sacred Heart (`TAB.festa-feriata`), and primary/secondary 3 on older entries.
- [x] **Days within a sanctoral octave keep the feast's `nobility`:** `DA.3.3`
  makes them `sd` (rite 5), and `DA.2.1`(b) does not count the octave there.
  Done in `expand_octaves()`; the temporal Sacred Heart days are still open
  (`nobility.md`).
- [x] **A principal Patron or Dedication yields to the universal primary I class**
  (`DA.2.1`, the caution): not enforced. In Rennes, Ss. Peter and Paul keep the
  day from the Sacred Heart (29 June 1962).
  Re-check this example: Rennes' Peter and Paul is now rank 2, so
  `is_primary_double_i_universal` treats it as the universal feast.
  Since 2026-12-15 the Sacred Heart takes that day (`DA.2.1` b, rest and octave
  digits), so another example is needed.
- [x] **Audit rank numbers against [tabellae.md](docs/rubrics/tabellae.md)**: whether each feast reaches the right table cell has not been checked.
  Done 2026-12-15, see Done above. Two Greater Doubles (the Exaltation of the
  Cross, the Dedication of the Basilicas of Peter and Paul) and the Easter and
  Triduum days are left at a wrong rank: `tests/test_ranks.py` `EXCEPTIONS`.

## 3. Cite what the corrected data decides

- [x] **Cite `DA.2.1` on tie-breaks**, once the data agrees with it. Concurrence also needs "of the Lord" and "same Person".
  Done 2026-12-15: `nobility()` cites `DA.2.1` (digits 1-5) or `DA.2.2` (digit 6
  only) beside the cell; no day's result changes (snapshot unchanged). Concurrence
  has no code yet; noted in `nobility.md`.
- [x] **Vigil over weekday:** verify `RG.6.1` and cite it (about 700 `undecided` records).
  Done 2026-12-15: 727 records cite `RG.6.1`; no result changes (snapshot
  unchanged); `tests/test_trace.py`. The "fasted" qualifier is not checked
  (see `occurrence.md`).
- [x] **Order of two waiting transfers:** the nobler is placed first (`DA.2.1`); the sample ordo has St Mark before Ss. Philip and James. Explain the sample.
  Done 2026-12-15: the code follows `RG.10.7` (more solemn first; Philip and
  James keep a day of rest, Mark does not). The sample uses the "equal" order
  (the day impeded first); no rule supports that. No result changes;
  `test_two_waiting_transfers_the_more_solemn_goes_first`; see `occurrence.md`.

## 4. Add missing data

Before the rules, so that each rule is checked against the whole calendar.

- [ ] **Missing data:** the one feast of Hispaniae (31 July) has no id and is not built.
  Blocked: the entry is an unnamed placeholder (empty name, `dm` rank 14, a copy of the
  template) and no source here says which feast it is: nothing on Hispaniae in
  `docs/rubrics/`, nor in Divinum Officium's `Kalendaria`, `Tempora` or `Transfer`
  tables (31 July is St Ignatius, already `ignatii`). It needs the author to name the feast.
- [x] **Missing data:** the Vigil of St Bartholomew (23 August, with St Philip
  Benizi). Divinum Officium's 1888 calendar has it; check it under this regime.
  Added `vigiliabartholomaei` (`v`, rank 19, as the other common vigils):
  commemorated under St Philip Benizi on weekdays, anticipated to the Saturday
  when 23 August is a Sunday. Sample years: 34 days (unchanged).
- [x] **Missing data:** Ss. Gordian and Epimachus (10 May) are not in the database. St Boniface (14 May) is dropped on Ascension 2026, and the sample ordo mentions him.
  Added `gordianiepimachi` (`s`, rank 22, as St Boniface): commemorated after St
  Antoninus, as in the sample. St Boniface needed no change: a Simple gives way to
  a Double of the I class and the sample ordo only names him in the heading, with
  no commemoration (tested). Only 10 May changed in the snapshot.
- [x] **The Queenship of Our Lady (31 May) is in the calendar** but was
  instituted in 1954, and St Angela Merici is on 1 June, her later date.
  Removed `mariaevirginisreginae` and moved St Angela Merici to 31 May (as
  Divinum Officium's 1888 calendar, which also commemorates St Petronilla there;
  she is not in the database yet). Test `test_angela_merici_is_on_31_may...`.
  Sample years: 114 days (was 34): the sample ordo is of the later calendar,
  with the Queenship on 31 May and Angela on 1 June, so it disagrees on those days.
  Results not forced.

## 5. Finish occurrence and transfer

`DA.3.5` comes before the Holy Week feria; the trace fixes come before anything prints citations.

- [x] `DA.3.5` octaves omitted in certain seasons
  - Then `8Easter_f2`, `8Easter_f3` and `de_Palm_f5`, `_f6`, `_fs` can move from
    rank 1 to 3 (the privileged column, not the Sunday of the I class); see
    `EXCEPTIONS` in `tests/test_ranks.py`.
  - Done 2026-12-15: `octave_omitted()` in `main.py`; an octave not in the Roman
    Breviary (`FeastsRepository.in_roman_breviary`: a local feast that replaces
    one without an octave, as St Patrick) loses its days from 17-25 December,
    Ash Wednesday to Low Sunday, Vigil of Pentecost to Trinity.
    Only `Australiae` changes (1169 days: St Patrick's octave in Lent, 18-24
    March, all 201 years); the 5 Holy Week and Easter days are rank 3, only the
    number changes (`tests/test_octave_seasons.py`). Sample years: 114 days
    (unchanged). The Holy Week feria item below no longer arises with current
    data, but the table cell is still empty.
- [x] **A day within an octave displaces a Holy Week feria** with no rule (local
  calendars: St Patrick, St Hermenegild in Rennes). The feria is lost and so is
  its commemoration (St Gabriel). Needs `DA.3.5`.
  Done 2026-12-15 by `DA.3.5` above: no calendar, 1900-2100, has a decision with
  no rule now (`tests/test_octave_seasons.py`). Roman octaves never reach Holy
  Week and local ones are omitted, so the empty table cell is never met.
- [x] **All Souls can still be displaced** (`DA.4.6`, it excludes occurring and
  transferred feasts of any rite): as rank 15 it loses to a greater Double in the
  table, and `free_for_transfer()` lets a transferred feast land on it. No
  universal feast does this; local calendars are untested.
  Done: `_rank()` omits any occurring office (a Sunday excepted) and
  `free_for_transfer()` refuses All Souls; tested in `tests/test_trace.py`. No
  calendar's result changed; the 2 Nov / 3 Nov omission of the All Saints octave
  now cites `DA.4.6` rather than `DA.7.3`.
- [x] `DA.4.7` two feasts of the same Person
  - Done 2026-12-15 for Our Lady only (`same_person()` in `rank.py`; the data
    names a kind of person, not the Person): her commemoration is omitted
    under another of her feasts. 208 days in 1900-2100 change (Roman): 22 Aug,
    Immaculate Heart no longer commemorates the octave day of the Assumption
    (201), and 25 March on a Friday of Passion Week no longer commemorates the
    Seven Sorrows (7). Sample years: 114 days (unchanged). Left open, in
    `occurrence.md`: Ss. Peter and Paul with St Paul; the lower-rite feast taking
    the octave's rite. `tests/test_same_person.py`.
- [x] `DA.4.8` octave days of the Holy Name and Holy Family
  Done 2026-12-15: counted from the feast as kept (`FROM_THE_FEAST`); no calendar
  has either octave, so no result changes. Sample years: 114 days (unchanged).
- [x] `DA.5` perpetual impediment (`DA.5.6`: a local feast moved this way takes its octave with it; today it would stay on the proper days)
  Done 2026-12-15 for `DA.5.6`: `Feast.perpetual` is set when a fixed office
  first moves a feast on its own day; a local one (not in the Roman Breviary)
  then counts its octave from the day kept. No calendar has such a feast, so no
  result changes (sample years: 114 days, unchanged). `tests/test_perpetual_octave.py`.
- [x] The `NOT` entries, except where the table already gives their result
  - `DA.4.2`, `NOT.10`: a feast of nine lessons of the Lord (not its octave day)
    keeps a minor Sunday. Then `exaltationecrucis` and `dedicationesetripauli`
    can move from rank 10 `d II cl` to rank 11 `dm` (rite digit 3 in
    `nobility`; both are Greater Doubles in the Tabellae, and the Dedication is
    a feast of the Lord, `DA.9.1`). Remove them from `EXCEPTIONS` in
    `tests/test_ranks.py`. Check the Dedication of St Mary ad Nives (person 2)
    again too.
  - Done 2026-12-15: `is_greater_feast_of_the_lord()` in `rank.py`; both feasts
    are rank 11 `dm`, `EXCEPTIONS` is empty. Only the rank number changes (201
    days each, in all 8 calendars); office and commemorations are as before.
    St Mary ad Nives is not of the Lord, so it stays. Sample years: 114 days
    (unchanged). `tests/test_lord_on_sunday.py`; see `occurrence.md`.
- [x] **It is preferred to those days** (`NOT.9`, *haec illis praefertur*): not
  implemented. Against a common octave day `nobility` would decide, and for the
  octave. No calendar in the data has an octave that reaches the Friday.
  - Done 2026-12-15: `_rank()` keeps the Friday and commemorates the octave day
    (`NOT.9`); tested with made-up offices, `tests/test_friday_after_ascension_octave.py`.
    No result changes; sample years: 114 days (unchanged).
- [x] **Simple octaves** (`DA.3.4`): `expand_octaves` now gives nothing within
  the octave and an octave day of rank 20, rite `s`, nobility (6, 2, 5, ...)
  (`tests/test_octave_simple.py`). No calendar has one, no result changes
  (sample years still 114 days).
- [x] **A commemoration noted in a feast's own data** still travels with a
  transferred feast (`RG.10.9`); no current data reaches it.
  Done: `transfer()` leaves it with the office that impeded the feast
  (`tests/test_transfer_commemoration.py`); no calendar result changes.
- [x] **Commemorations absorbed from a commemorated office** are copied to the
  holder without being ranked against it (`commemorate()`).
  Done: each is now ranked against the holder for `DA.4.7` (same Person
  omitted and recorded), and the holder itself or one already held is not
  repeated (`tests/test_same_person.py`); no calendar result changes (snapshots
  and the 114 sample-year days unchanged). Other rules of occurrence are not
  applied to them.
- [x] Some in-between decision records name an office that is not the day's final one.
  Done: when a transferred office takes the day from the one that had won it,
  `handed_over()` (`rank.py`) gives that office's earlier records to the final
  one. RG.5.1 (a feria yields) is kept; a table cell for the first office is
  dropped, so the carried commemoration has no citation (`undecided`)
  (`tests/test_in_between_records.py`). No day's result changes (snapshots and
  the 114 sample-year days unchanged).
- [x] `unplaced` records do not carry `moved_from`.
  Now they do (`_trace_leftovers`, `main.py`); no result changes
  (`test_unplaced_record_carries_moved_from`, `tests/test_trace.py`).
- [x] `rank()` returns nothing, and records nothing, for Our Lady on Saturday against a rank of 22 or more (not reached with real data).
  Now kept with the Simple commemorated (`RG.8.1`), or the feria omitted (`RG.5.1`),
  whichever side is `dynamic` (`tests/test_lady_saturday.py`); no calendar result changes.
- [x] **Look again at the Seven Sorrows of Passiontide.** It yields to St Benedict and St Gabriel by `DA.2.1`(c), but a special rubric may make it outrank them (though not a feast like St Joseph, 19 March 2027). None found yet; Divinum Officium and the sample years keep the Seven Sorrows (1902, 1961, 1972, 2092 mismatch for this reason).
  Searched `docs/rubrics` (DA, RG, NOT, TAB) again on 2026-12-15: the Seven Sorrows is named only in `TAB` (secondary Greater Double) and in the RG Prime responsory verse; no special rubric lets it outrank St Benedict or St Gabriel. Kept as `DA.2.1`(c) reads (`test_seven_sorrows_loses_only_by_cited_rule_no_special_rubric`); no result changes. Sample years: 114 days (unchanged).
- [x] **Sample-year test** is dormant (skipped unless `SAMPLE_YEARS=1`): it fails
  in 64 of 64 years, 114 days, because the sample ordo is of the later calendar.
  Re-enable it as a real test after concurrence, with an allowlist of known
  mismatches.

## 6. Build the Office

- [x] **Concurrence** (Vespers of one day against the next): `CONC`, `DA.6`, `RG.11`, `NOT`. The table is transcribed; no code uses it.
  - `NOT.9` also gives the Friday after the Ascension octave, and the Vigil of Pentecost, the privileges of a day within a common octave.
  Done 2026-12-15: `concurrence(preceding, following)` in `concurrence.py`, with
  `NOT.9`, `DA.6.2`/`NOT.10`, `DA.6.4`, `RG.11.2/3/8/9`, `NOT.12`, `NOT.15`;
  `tests/test_concurrence.py`. Not called by the calendar, so no result changes
  (snapshot unchanged). Left out (`NOT.11`, `NOT.13`, `NOT.14`, `RG.11.6`,
  `RG.11.7`, the Triduum) and undecided cases: see
  [concurrence.md](docs/rubrics/concurrence.md).
- [x] **Commemorations:** order per `DA.7.5`; which Hours per `DA.7` and `RG.9`.
  Done 2026-12-15: `order()` and `hours()` in `commemoration_order.py`;
  `tests/test_commemoration_order.py`. Not called by the calendar, so no result
  changes. Undecided cases (a Simple or vigil on a Double II class, a major
  Sunday on one, the Circumcision) and what is left: see
  [commemorations.md](docs/rubrics/commemorations.md).
- [x] **Office lines of the ordo:**
  - rank and colour
  - psalm scheme: A festive (Sunday, `DA.1.2`), B weekday (`DA.1.3`)
  - Matins line: Nocturns, lessons, ninth lesson
  - Lauds line, separate from Matins, with its commemorations
  - Prime, Preces, Suffrages
  - Vespers
  - Compline A or B
  - seasonal hymn doxology notes
  - `(mtv)`, *mutatur tertius versus* (cited as `supplied`)

  Done 2026-12-15: `office_lines(day, following)` in `office_lines.py`;
  `tests/test_office_lines.py`. Not called by the calendar, so no result changes
  (sample years: 114 days, unchanged). What is left or undecided: see
  [office_lines.md](docs/rubrics/office_lines.md).
- [x] Keep the Mass orations (ids `999xx`) out of the Office commemorations when printing.
- [x] **Ordo output** in LaTeX, in the layout of `~/ordo-sisters/main.tex`, with a switch for a proof copy that prints citations and basis beside each line.
  `ordo_latex()` / `python -m ordotools.tools.ordo_latex YEAR OUT.tex [--proof]`;
  see [ordo_latex.md](docs/rubrics/ordo_latex.md) (Mass lines left out). No calendar result changes.
- [ ] Cross-check a full year against local Divinum Officium and the rubric-checker skill.
  **Where we left off (2026-12-15):** only 2027, Roman, Lauds and rank. Run
  `env/bin/python -m ordotools.tools.crosscheck_do 2027` (Divinum Officium must answer
  at `localhost:8080`, version *Divino Afflatu - 1954*; it was reachable from the
  shell). 74 differences are left (was 90), in [crosscheck_do.md](docs/rubrics/crosscheck_do.md).
  Fixed so far: the Thursday in the Pentecost octave (`sd`); no saint on a primary
  feast of the Lord (`DA.7.1`); Trinity and Christ the King commemorate their Sunday;
  the Christmas octave days (26-31 December) and the Holy Family commemorate theirs.
  Next, in this order:
  1. The remaining octave cases: the Simple octave day of St John (3 January), the
     octave of St Joseph (18 April), and the Easter, Pentecost, Corpus Christi and
     Sacred Heart octaves under a Sunday (9 May, 30 May, 6 June).
  2. Missing Simples and minor saints (about 55 days, e.g. St Maurus 15 January): the
     sample ordos print none, so **the author decides** whether to add them.
  3. Matins and Vespers (`scrape_do.py` takes `--hours M,L,V`; `crosscheck_do.py`
     reads Lauds only), then other years (2026, 2028, a leap year, a late Easter).
  Open and not a bug: 15 August (we commemorate the Sunday, DO none), 23 August
  (the Vigil of St Bartholomew, added on purpose), 5 June (the 1954 Queenship).

## 7. Later

- [x] The transfer queue, Fidelium list and decision trace are module globals: not safe for concurrent builds.
  `build()` now holds a lock, so builds run one at a time and threads cannot mix the state (`tests/test_concurrent_builds.py`). Not parallel: per-build state on the instance would be needed for that. No calendar results change.
- [ ] **Fidelium oration** (`commemorations.fidelium`, a Mass oration): on the
  first free feria of a month it replaces the second seasonal oration. It never
  replaces a real commemoration (measured in all 7 calendars, 1900-2100);
  whether it is placed rightly needs the Missal rubrics. Also: the Monday branch
  never runs (`strftime("%w") == 1` compares a string with a number), and the
  Friday after the Ascension octave gets no seasonal orations (gap between
  `easter_season_end` and `pentecost_season_start`).
- [ ] **Local propers:** a way to enter a church's Dedication (and its octave), Title and Patron, and the proper of a place (`DA.9`). The sample ordo cannot be reproduced without it.
- [ ] **Martyrology notes** (`In Mart in 1 loco`).
- [ ] **Mass**, as a second stage, from the Missal rubrics.

## Finished

- [x] **Ascension octave ranks:** `in_8_Ascension_*` and `8_Chritmas_f6` are 17.
- [x] **Sacred Heart octave days** are 17, so a I or II class Double commemorates them.
- [x] **`nobility` data** for the universal calendar (sources in `nobility.md`; some values are judgement calls).
- [x] **`nobility` data for the local dioceses**, with `DA.2.2`(e).
- [x] **Persons below the Evangelists** (`nobility` digits 6-12) compare as equal.
- [x] **Document the six `nobility` numbers** against `DA.2.1`-`DA.2.2`: [docs/rubrics/nobility.md](docs/rubrics/nobility.md).
- [x] **Primary/secondary is compared before personal dignity** (`DA.2.1` c, d).
- [x] **Octave day of Corpus Christi** yields to primary Doubles of the I class (`NOT.13`) and is commemorated (`DA.3.2`). The rest of `NOT.13` is not implemented.
- [x] **Transfers (`DA.4.3`)** skip a Sunday, a I or II class Double and a privileged vigil.
- [x] **Rogation days:** the Wednesday (Vigil of the Ascension) is now commemorated; the Monday already was, and the Tuesday is rightly omitted.
- [x] **Octave of a transferred feast** is counted from its proper day (`DA.4.8`).
- [x] **`*_oct_7` is the octave day** of a common octave and is ranked as one.
- [x] **Commemorations gained on the day** stay there when the office is transferred.
- [x] **Commemorations that vanish** when the office holding them is omitted or moved.
- [x] **Friday after the Ascension octave** ranks as a day within a common octave
  (`NOT.9`, occurrence).
- [x] **All Souls** commemorates nothing (`DA.7.3`).

## Not for the loop

- Branch `breviary-rubrics` is not merged or pushed (the author's decision).
