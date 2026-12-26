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

## A local feast that replaces a universal one

Some local feasts are not a second office but the universal feast kept at a
higher rank or with local titles: Ss. Peter and Paul in Rennes, St Patrick in
Australia. The local entry names the universal one in its data:

```yaml
- id: 2100
  replaces: petripauli
```

`get_feasts_for_date()` (`repositories/feasts_repo.py`) then leaves the named
feast, and so its octave, out of that diocese's calendar. It is named by id and
not found by date: St Paul of Leon shares 12 March with St Gregory, who stays.
This is how the data is modelled, not an occurrence decision, so nothing is
recorded or cited.

The replacing entry carries its own rank. Where the feast replaced is a primary
Double of the I class of the universal Church it keeps `rank_numeric` 2
(`NOT.13` and `DA.2.2` e read that rank), as Peter and Paul does in Rennes.

A country's entries are not merged into its dioceses, so each Australian
calendar names the replacement itself.

## What applies each rule

| Rule | Code |
|---|---|
| The table | `rank()` in `ordotools/tools/rank.py` |
| All Souls on a Sunday (`DA.4.6`) | `rank()` |
| All Souls commemorates nothing (`DA.7.3`) | `rank()` |
| A commemoration stays with its day when the office holding it is omitted or moved, and is ranked again against the office kept (`RG.9.1`, `RG.9.2`, the table) | `release()` |
| The Friday after the Ascension octave (`NOT.9`) | its `rank_numeric` 18 in `temporal_cycle.yaml`; cited by `supporting()` |
| The octave day of Corpus Christi (`NOT.13`, `DA.3.2`) | `rank()` |
| The Friday after the Ascension octave is preferred to a day within a common octave (`NOT.9`): the Friday is kept, the octave commemorated. No calendar reaches it | `_rank()` |
| The nobler office | `nobility()` in `rank.py`, from the six `nobility` numbers |
| The universal primary I class before any particular feast; a Dedication, Title or principal Patron yields only to it (`DA.2.1`, the caution) | `caution()` in `rank.py`, ahead of the numbers ([nobility.md](nobility.md)) |
| Two feasts, or a feast and an octave, of the same Person: the commemoration of the other is omitted (`DA.4.7`). Read as: whenever the table would commemorate one office under the other, both of Our Lady (`same_person()`; Our Lady on Saturday is not a feast of hers). Changes 22 August (Immaculate Heart over the octave day of the Assumption, all calendars) and 25 March on the Friday of Passion Week (the Annunciation no longer commemorates the Seven Sorrows). `DA.4.7` says the two feasts "cannot be transferred", which the Annunciation can; read here as the case where one is commemorated, since the other is then not transferred | `commemorate()` in `rank.py` |
| Transfer to a later day | `transfer()` in `rank.py`; offered again in `cal_merger()` in `main.py` and at the end of `rank()` |
| Days a transfer must skip (`DA.4.3`) | `free_for_transfer()` in `rank.py`, checked by `rank()` before the table: a Sunday, a I or II class Double, a privileged vigil. The other excluding offices are left to the table, which sends the feast on. All Souls goes to the 3rd regardless (`DA.4.6`) |
| Octaves of the Holy Name and the Holy Family (`DA.4.8`) | `FROM_THE_FEAST` in `main.py`: counted from the day the feast is kept, not its proper day, "even if that is observed outside a Sunday". No calendar has either octave (neither is in the data, and `find_octave()` skips temporal feasts), so no day changes; `tests/test_octave_holy_name.py` |
| A local feast perpetually impeded takes its octave with it (`DA.5.6`, last sentence) | `build()` in `main.py` sets `Feast.perpetual` when a feast is first moved by a fixed (sanctoral) office on its own day, not by a Sunday or other temporal office, and not on a day already holding a moved feast. `find_octave()` then counts the octave from the day the feast is kept, as for `DA.4.8`'s Holy Name, when the feast is not in the Roman Breviary (`in_roman_breviary()`). A universal feast keeps its octave day on its proper day (first sentences of `DA.5.6`). No calendar has such a feast, so no result changes; `tests/test_perpetual_octave.py` uses made-up data. Not done: a fixed temporal office (Christmas) as the impediment; the rest of `DA.5` (`DA.5.1`-`DA.5.4`: re-placing, `DA.5.5` is `DA.4.7`) |
| Octaves of sanctoral feasts | `find_octave()` in `main.py` |
| Rank of a common octave's days (`DA.3.3`) | `expand_octaves()`: days within are semidouble (rank 18), the octave day greater double (rank 13). `nobility`: days within have rite 5, no day of rest and no octave (`DA.2.1` b) |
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

- `DA.5` (perpetual impediment) beyond `DA.5.6`'s octave of a local feast.
- `DA.4.7` is done only for the Blessed Virgin (below). Not done: the feast
  taking "the rite and privileges of the octave" when it is of a lower rite (no
  such meeting in the data), and any Person but Our Lady: the data holds a kind
  of person, not the Person (`nobility` digit 4), so Ss. Peter and Paul with the
  Commemoration of St Paul (30 June, still commemorating the octave) are not
  told. The Lord's feasts keep their commemoration, as `DA.4.7` excepts
  "mysteria Domini diversa".
- The `NOT` entries, except where the table itself gives their result, and the
  octave day of Corpus Christi in `NOT.13`.
- `DA.2.1` is not yet cited for a tie-break (only for its opening caution): the
  six `nobility` numbers are defined in [nobility.md](nobility.md), which lists where code and data differ
  from the rubric.

## Work queue (years 1900-2100, universal calendar)

Every case below is what the code does today. None of it has been changed.

### Suspected wrong results

These are recorded with no citation where no rule supports them.

- **Order of two waiting transfers** (explained, not a fault): `cal_merger()`
  offers the nobler first, so in 1943 and 2011 Ss. Philip and James (a day of
  rest, `TAB.festa-feriata`; St Mark is not listed) are placed before St Mark,
  whose day was impeded first. `RG.10.7` says the more solemn is transferred
  and celebrated first, and only if they are equal the one whose day came
  first; `DA.2.1`(b) (cessation from work) is what makes Philip and James more
  solemn, and it names the order of transfer among its uses. The sample ordo
  places St Mark first (1943: 4 May Mark, 5 May Philip and James; 2011 likewise
  on 2 and 4 May), which is the "equal" order of `RG.10.7`: it does not count
  the rest day. No rule found supports that, so the code stays and those two
  years stay as differences in the sample-year test.
  `test_two_waiting_transfers_the_more_solemn_goes_first` pins this.
- **Seven Sorrows of Passiontide** now yields to St Benedict and St Gabriel, as
  `DA.2.1`(c) reads; the sample years and Divinum Officium keep it. A special
  rubric may exist (see [nobility.md](nobility.md)).
- **A day within an octave displaces a Holy Week feria** (local calendars, St
  Patrick and others): the table has no cell, so nothing is cited, and the
  feria and whatever it commemorated (St Gabriel, 1902-03-24) stay as they
  fall. `DA.3.5` (octaves omitted in certain seasons) is now implemented for octaves
  outside the Roman Breviary (St Patrick's no longer reaches Lent), so no
  current data meets this case; the rest of this paragraph still holds. This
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
| (none) | | | | The 727 vigils over a feria are now cited (`RG.6.1`). |

Notes on the table:

- A vigil over an ordinary weekday (727 days in 1900-2100, e.g. 1900-07-24
  `vigiliajacobi` over `de_Pent_7_f3`) cites `RG.6.1`, verified 2026-12-15
  against the Latin: "De Vigilia fit Officium in omnibus Vigiliis per annum ...
  ubi in Kalendario adnotatur haec vox Vigilia", so the Office is the vigil's
  (`RG.6.4`: the psalter of the feria, three lessons from the homily) and the
  feria is not said. The table cell is empty, so the code cites the paragraph
  alone, as for `RG.8.1`. The six vigils that meet a per annum feria are those
  of James, the Assumption, All Saints, Simon and Jude, Andrew and the Baptist.
  `RG.6.5` excepts the vigils of Pentecost, the Nativity, the Epiphany and the
  Ascension, which are temporal and never meet such a feria. The qualifier
  "que jejunantur" is not checked: `fasting.py` knows nothing of vigils, and
  the data marks every vigil in the Calendar the same way. No result changes.
- Equal ranks are settled by the [nobility](nobility.md) numbers or by nothing
  at all. `DA.2.1` is never cited.

### Ranks and their table labels

A cell citation names the class of the rank number. Three misplacements were
corrected on 2026-12-14:

- The Circumcision (`d II cl`) was rank 3, the class of privileged ferias and
  vigils. It is rank 10: `TAB.duplicia-ii-classis-primaria` lists it as a
  primary Double of the II class. **Unverified:** `RG.10.1` names 1 January
  among the days from which an occurring Double is transferred, which may be
  why the wiki put it in rank 3. At rank 10 the table would give the day to a
  Double of the I class and move the Circumcision. Whether `DA` and its table
  supersede `RG.10.1` here has not been checked (`DA.4.3` also excludes "other
  Offices that exclude such feasts"). No calendar has a feast on 1 January, so
  no result depends on it.
- St Philip Benizi (`d, mtv`) was rank 19, major feria or vigil, and its cells
  were left uncited. They are a Double, rank 15. The vigil test also read the
  `v` of `mtv`, so on a Sunday they were anticipated to the Saturday; it now
  asks for the word `v` (`is_vigil()` in `rank.py`).
- 150 weekdays after Pentecost were labelled `sd` at rank 23. They are `feria`.

### Rank numbers against the Tabellae (audited 2026-12-15)

Every office of the data (about a thousand entries) was placed in its class by
[tabellae.md](tabellae.md), and its `rank_numeric` compared with the row and the
column that `_rank()` reads for it. `tests/test_ranks.py` holds the lists. The
cells the 9 calendars reach in 1900-2100 were also collected from the decisions
(one row and one column per citation) and read against the same classes: no
feria is read as the `Vigilia` row, no vigil as a feria.

| Class (`TAB.*`) | Rank | Result |
|---|---|---|
| Sundays of the I and II class | 1, 8 | right |
| Primary Doubles of the I class | 2, 5, 6 | right; St Melanius 6 → 5 (principal Patron, DA.9), no day changes |
| Ferias, vigils and days within the I order octaves | 3 | right |
| Octave day of a II order octave | 4 | the Epiphany's was 13 (the common octave day column); now 4 as Corpus Christi's. No day changes: nothing meets it on 13 January in any calendar |
| Days within a II order octave | 9 | right. `D_Pent_2` is the Sunday within the Corpus Christi octave: rank 9, not 12, because `DA.4.2` excepts Sundays within privileged octaves from the feasts those octaves forbid |
| Doubles of the II class | 10 | right, except two (below) |
| Greater Doubles | 11, 13, 14 | right, except two (below) |
| Minor Sundays and the Vigil of Epiphany | 12 | right |
| Days within a III order or common octave | 17, 18 | right |
| Doubles, Semidoubles | 15, 16 | follow `rank_verbose` |
| Major ferias, vigils; simple octave days; Our Lady on Saturday; Simples; ferias | 19, 20, 21, 22, 23 | right |

Not reached: `D_Epiphany`, `D_HolyFamily` and `p_Ascension_f6` are never put on
a day in 1900-2100, so they decide nothing.

**Wrong, and left wrong (the correct rank gives a wrong result today).** Each is
in `EXCEPTIONS` of `tests/test_ranks.py` with the rank it has now:

- **The Exaltation of the Cross and the Dedication of the Basilicas of Peter and
  Paul** (corrected 2026-12-15): `TAB.duplicia-majora-secundaria` and
  `TAB.duplicia-majora-primaria` list them as Greater Doubles, as Divinum
  Officium does (`Duplex majus`); the Dedication is also a feast of the Lord
  (`DA.9.1`). They are now `dm`, rank 11, rite digit 3. At 11 the table would
  give a minor Sunday the office, against `DA.4.2` ("quodvis Festum novem
  Lectionum Domini", not its octave day) and `NOT.10`, so `_rank()` makes an
  exception (`is_greater_feast_of_the_lord()`): the feast keeps the Sunday, which
  is commemorated, citing `DA.4.2` and `NOT.10`. The feasts are named, since the
  data's `nobility` digit 4 names the Apostles for the Dedication. Only the rank
  number changes in the 8 calendars, 1900-2100 (201 days each, both feasts): the
  office and its commemorations were already right. The exception covers only
  rank 11 (Sundays within privileged octaves, rank 9, are excepted by the same
  paragraph). The Dedication of St Mary ad Nives, rank 14 and person 2, is not
  of the Lord (Divinum Officium gives it no `Festum Domini`), so it is left;
  Octave days of the Lord (`NOT.10`, privileged in the universal Church) are
  excluded by `DA.4.2` itself and left to the table.
- **Easter Monday and Tuesday, and the Triduum** are rank 1, the column of a
  Sunday of the I class. `TAB.duplicia-i-classis-primaria` lists them as primary
  Doubles of the I class and `TAB.feriae-privilegiatae` (and the I order octave)
  as privileged days, which is column 14 (rank 3, as `8Pent_f2` already is).
  Rank 1 gives the Sunday column to a Simple (711 uncited commemorations of a
  Simple on Easter Monday and Tuesday, in the 9 calendars together) and, in Rennes, to octave days of the local feasts (a
  commemoration, which is right). At rank 3 the cell for a day within a common
  octave is 0, and an octave day (St Patrick's, Australia) would take Holy
  Thursday: needs `DA.3.5` (below, "A day within an octave displaces a Holy Week
  feria").

### What the check does not cover

Paragraphs were compared with outcomes only where the code cites them
(`DA.4.1`-`DA.4.4`, `DA.4.6`, `RG.5.1`, `RG.8.1`,
`TAB.octavae-iii-ordinis`). The table cell is cited as the code applies it. The
rank numbers were audited against the class lists, not the order in which
`rank_verbose` was written: the rite of each Double, Semidouble and Simple (rank
15, 16, 22) is checked only against its own label.
