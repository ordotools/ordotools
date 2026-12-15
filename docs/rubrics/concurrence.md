# Concurrence

Whose Vespers are said on the evening of a day: II Vespers of the preceding
office against I Vespers of the following one (`RG.11.1`).
`concurrence(preceding, following)` in `ordotools/tools/concurrence.py`
answers it, and `tests/test_concurrence.py` checks it. The calendar does not
call it yet (the Vespers line of the ordo is a later item in `TODO.md`), so no
day's result changes and nothing is written to the trace.

The answer is a `Concurrence`: the `code` (of the cell or rule), `of` (the
office whose Vespers are said, `None` if undecided), the `commemoration`,
`from_chapter` (of the following *a Capitulo*: the psalms of the preceding),
the `citations` and the `basis` (as in [README](README.md)).

## Order of the sources

1. Offices with no row of the table: `RG.11.8` (a Simple has no II Vespers),
   `RG.11.9` (a feria neither concurs nor has I Vespers), `NOT.12` (a Sunday
   anticipated on the Saturday has no II Vespers).
2. A feria following: `RG.11.3`; commemorated in Advent and Lent
   (`NOT.15`), not after a Sunday, and not on the Ember days or the Rogations.
3. `DA.6.2` with `NOT.10`: a minor Sunday (rank 12) yields to a feast of the
   Lord (digit 4 of `nobility` is 1) and to a privileged octave day. The cell is
   cited with it only if it says the same (it says 4, so it is not).
4. The cell `CONC[row, column]`, with `NOT.9` when the Friday after the
   Ascension octave or the Vigil of Pentecost is one of the two.
5. Code 5: the nobler by `DA.2.1`, the first five digits of `precedence()`;
   `DA.2.2` (e) is left out in concurrence. When equal, `RG.11.2`.
6. `DA.6.4` and `NOT.8`: of one Person (`same_person()`, so only Our Lady), the
   commemoration is omitted, and when equal the preceding alone is kept. The
   Lord's different mysteries keep it.

## From rank to row and column

`classify()` reads `rank_numeric`, `rank_verbose` and the id.

| Kind | Rank and id | Row | Column |
|---|---|---|---|
| Sunday | 1, 8, 12 `sd`; 9 with `D_` id; `V_Epiphany` | Dominica | Dominica vel Vigilia Epiphaniae |
| Double I class | 1 (Easter, Pentecost), 2, 5, 6, 7, 3 `d` | Duplex I classis | Duplici I classis |
| Double II class | 10 | Duplex II classis | Duplici II classis |
| Octave day, privileged | 4 | Dies Octava privilegiata | Die Octava duplici majori |
| Octave day, common | 13 | Dies Octava communis | Die Octava duplici majori |
| Greater Double | 11, 14 | Duplex majus | Duplici majori |
| Double | 15 | Duplex minus | Duplici minori |
| Semidouble | 16 | Semiduplex | Semiduplici |
| Day within a privileged octave | 3 `sd`, 9, 17 | Dies infra Octavam privilegiatam | Die infra Oct. privilegiatam |
| Day within a common octave | 18, `NOT.9` | Dies infra Octavam communem | Die infra Oct. communem |
| Simple, simple octave day | 20, 22 | none (`RG.11.8`) | Die Octava vel Festo simplici |
| Our Lady on Saturday | 21 | none | S. Maria in Sabbato |
| Feria, other vigils | 19, 23, 3 `s`, vigils | none (`RG.11.9`) | none (`RG.11.3`) |

The octave day of an octave of the II order has no column of its own; it is read
in "Die Octava duplici majori".

## Cases left undecided (`of` is `None`, or no citation)

- **Friday after the Ascension octave against the Vigil of Pentecost**: both are
  read as a day within a common octave (`NOT.9`), and that cell is 0. This meets
  every year. `NOT.9` says only that they have the privileges of such a day, so
  nothing decides whose Vespers are said.
- **Days of the same octave**: the cell is 0 (no concurrence); the octave goes
  on, so the preceding day's Vespers are kept (cited with the cell only). The
  octave is read from the id (`octave_of()`); two octaves meeting are undecided.
- **Our Lady on Saturday before a Sunday**: the Vespers go to the Sunday, but no
  paragraph says so. Nothing is cited.
- Another vigil as the following office, a Sunday after a Lent feria, and the
  Vigil of Christmas have no paragraph here.

## Not done

- `NOT.11` (the seventh day within an octave), `NOT.13` (the Circumcision, the
  Holy Name, Epiphany, Christmas and the Octave of Corpus Christi), `NOT.14`
  (the Vespers within the octave of Christmas, also `DA.6.3`), the Triduum.
- `RG.11.6` and `RG.11.7`: an octave day against a Double, the Octave of
  Corpus Christi against that of the Baptist, the octaves of Our Lady and
  of Epiphany, Easter, the Ascension and Corpus Christi. The table is used alone.
- Which commemorations the day already holds (`DA.7`, next item) and the
  "dimidiari" of Vespers.
- `RG.11.10`: a Simple on an Ember Wednesday, a fasted vigil or Ash Wednesday.
- Local calendars: the "unless otherwise noted in proper places" of `RG.11.2`.
- Octave days of the Lord that are not privileged (`DA.6.2`), apart from the
  minor Sunday's keeping its Vespers.

Counted over the Roman, Rhendon and Melbourne calendars, 1900-2100 every
eleventh year, all consecutive days have an answer; only Friday after the
Ascension octave against the Vigil of Pentecost is `None`.
