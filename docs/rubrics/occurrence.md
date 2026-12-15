# Occurrence and transfer

What happens when two or more offices fall on the same day.

## What the rubrics require

Apply in this order. The first two are exceptions to the table.

1. **Named cases.** `DA.4.1` (major Sundays), `DA.4.2` (minor Sundays),
   `DA.4.6` (All Souls), `DA.4.7` (two feasts of the same Person), `DA.4.8`
   (octave days not transferred), `DA.5` (perpetual impediment).
2. **Notes on the tables.** `NOT.2`-`NOT.10`, `NOT.13`, `NOT.15`.
3. **The table.** `OCC[{row}, {column}]` in [tables.md](tables.md). Which feasts
   belong to which class is in [tabellae.md](tabellae.md).
4. **The nobler office** (table codes 7 and 8): the characters of precedence in
   `DA.2.1` and `DA.2.2`.

The loser is then transferred (`DA.4.3`: Doubles of the I and II class),
commemorated or omitted (`DA.4.4`; `RG.9`, `RG.10`; `DA.7`).

## Days within the III order octaves of Christmas, the Sacred Heart and the Ascension

Rank 17 (`*_in_8_SacredHeart`, `in_8_Ascension_*`, `S_8_Ascension`,
`8_Chritmas_f6`).

- Against a feast, the day is the **column** `infra III ordinis`: a Double of
  the I or II class commemorates it, where it would omit a common octave day.
- Against an office that has no row (a Sunday), it is the **row** `Dies infra
  Oct. communem`, as `TAB.octavae-iii-ordinis` prefers it only to what a common
  octave is preferred to. In 1900-2100 the universal calendar never does this.

## What applies each rule

| Rule | Code |
|---|---|
| The table | `rank()` in `ordotools/tools/rank.py` |
| All Souls on a Sunday (`DA.4.6`) | `rank()` |
| All Souls commemorates nothing (`DA.7.3`) | `rank()` |
| A commemoration stays with its day when the office holding it is omitted or moved, and is ranked again against the office kept (`RG.9.1`, `RG.9.2`, the table) | `release()` |
| The Friday after the Ascension octave (`NOT.9`) | its `rank_numeric` 18 in `temporal_cycle.yaml`; cited by `supporting()` |
| The octave day of Corpus Christi (`NOT.13`, `DA.3.2`) | `rank()` |
| The nobler office | `nobility()` in `rank.py`, from the six `nobility` numbers |
| Transfer to a later day | `transfer()` in `rank.py`; offered again in `cal_merger()` in `main.py` and at the end of `rank()` |
| Days a transfer must skip (`DA.4.3`) | `free_for_transfer()` in `rank.py`, checked by `rank()` before the table: a Sunday, a I or II class Double, a privileged vigil. The other excluding offices are left to the table, which sends the feast on. All Souls goes to the 3rd regardless (`DA.4.6`) |
| Octaves of sanctoral feasts | `find_octave()` in `main.py` |
| Rank of a common octave's days (`DA.3.3`) | `expand_octaves()`: days within are semidouble (rank 18), the octave day greater double (rank 13) |
| Octave of a transferred feast (`DA.4.8`) | `find_octave()`, from `Feast.proper_date`: the octave day stays put, and the days within are counted with it (the paragraph names only the octave day). Nothing of the octave is made before the feast is celebrated. Divinum Officium (Divino Afflatu) places the octave days the same way (checked 1 July 1943, 6 July 2068); a witness, not a citation |

## The Rogation days

- **Monday** (`Rogation_1`, a major feria) is commemorated under a feast:
  `RG.5.1`, `RG.9.2`, `TAB.feriae-non-privilegiatae`, all of which name the
  Monday only.
- **Tuesday** (`Rogation_2`) is an ordinary feria and is omitted under a feast
  (`RG.5.1`). Its procession and Mass commemoration are not part of the Office.
- **Wednesday** (`Rogation_3`) is the Vigil of the Ascension, a common vigil:
  commemorated under Doubles and Semidoubles (table row `Vigilia`, `DA.7.2`),
  and the Office itself when only a Simple occurs (`RG.9.2`). It is not fasted,
  so `RG.6.1` does not apply to it (`RG.6.5`).
- Not yet implemented: that the Monday is commemorated at Lauds only, with the
  ninth lesson of the homily (`NOT.15`).

## Not implemented, or not checked

- `DA.4.7` (same Person), `DA.4.8`, `DA.5` (perpetual impediment), `DA.3.5`.
- The `NOT` entries, except where the table itself gives their result, and the
  octave day of Corpus Christi in `NOT.13`.
- `DA.2.1` is not yet cited for a tie-break: the six `nobility` numbers are
  defined in [nobility.md](nobility.md), which lists where code and data differ
  from the rubric.

## Work queue (years 1900-2100, universal calendar)

Every case below is what the code does today. None of it has been changed.

### Suspected wrong results

These are recorded with no citation where no rule supports them.

- **Order of two waiting transfers**: `cal_merger()` offers the nobler first, so
  in 1943 and 2011 Ss. Philip and James (a day of rest, `TAB.festa-feriata`) are
  placed before St Mark, whose day was impeded first. `DA.2.1` names the order
  of transfer among its uses, which supports the code; the sample ordo places
  St Mark first.
- **Seven Sorrows of Passiontide** now yields to St Benedict and St Gabriel, as
  `DA.2.1`(c) reads; the sample years and Divinum Officium keep it. A special
  rubric may exist (see [nobility.md](nobility.md)).
- **A day within an octave displaces a Holy Week feria** (local calendars, St
  Patrick and others): the table has no cell, so nothing is cited, and the
  feria and whatever it commemorated (St Gabriel, 1902-03-24) stay as they
  fall. `DA.3.5` (octaves omitted in certain seasons) is not implemented. This
  is the exception to the release of commemorations: where the cell is empty and
  no named rule fills it, the decision is marked `no_rule` and the loser keeps
  what it holds. The mark does not depend on citations. A loser omitted for any
  other reason releases what it holds, cited or not (no current data has such an
  uncited case with anything to release).
- **The Fidelium oration replaces** the second entry of a feria's list
  (`seasonal_commemorations` / `fidelium`). In all 7 calendars, 1900-2100, that
  entry is always a seasonal Mass oration, never a real commemoration.

### Decisions with no rule

Ranks are the `rank_numeric` and `rank_verbose` of each office.

| Winner | Loser | Outcome | Count | Example |
|---|---|---|---|---|
| 19 `v` | 23 `sd` | omitted | 639 | 1900-07-24: `vigiliajacobi` / `de_Pent_7_f3` |
| 19 `d, mtv` | 23 `sd` | omitted | 143 | 1900-08-23: `philippibenitii` / `de_Pent_11_f5` |
| 19 `v` | 23 `feria` | omitted | 88 | 1900-11-29: `bigiliaandreae` / `de_UltPent_25_f5` |
| 19 `v` | 22 `s` | omitted | 57 | 1901-10-26: `vigiliasimonisjudae` / `evaristi` |
| 18 `sd` | 22 `s` | omitted | 29 | 1900-08-18: `assumptione_oct_3` / `agapiti` |
| 10 `d II cl` | 19 `d, mtv` | commemorated | 29 | 1903-08-22: `immaculaticordis` / `philippibenitii` |

Notes on the table:

- A vigil or a rank-19 office over an ordinary weekday: `RG.6.1` looks like the
  rule, but it has not been verified and the code does not cite it. Rank 19 with
  `d, mtv` is a data oddity (a Double in the vigil class).
- Equal ranks are settled by the [nobility](nobility.md) numbers or by nothing
  at all. `DA.2.1` is never cited.
- Some weekdays with rank 23 are labelled `sd` in the data (150 of them).

### Ranks that do not fit their table label

A cell citation names the class of the rank number, which is not always the
class of the feast:

- Rank 3 (table: privileged feria, I class vigil, day in a I order octave) also
  holds the Circumcision (`d II cl`). The rank list in
  [nobility.md](nobility.md) puts it there; no rubric has been checked for it.
- Rank 19 (major feria or vigil) also holds Doubles labelled `d, mtv`.
- Rank 23 (ferias) also holds offices labelled `sd`.

### What the check does not cover

Paragraphs were compared with outcomes only where the code cites them
(`DA.4.1`-`DA.4.4`, `DA.4.6`, `RG.5.1`, `RG.8.1`,
`TAB.octavae-iii-ordinis`). The table cell is
cited as the code applies it; whether the rank numbers put each feast in the
right cell has not been audited.
