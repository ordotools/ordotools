# Cross-check against Divinum Officium

`python -m ordotools.tools.crosscheck_do YEAR` compares the Roman calendar with a
local Divinum Officium (*Divino Afflatu - 1954*, `localhost:8080`): the class of
each day's rank, and the number of commemorations at Lauds. DO is a reference,
not an authority.

## 2027 (first run, 2026-12-15): 6 rank and 84 commemoration differences

**Rank**
- 25-27 March (Triduum), 15 May (Vigil of Pentecost): only the label differs
  (DO: "Feria privilegiata", "Semiduplex Vigilia I. classis").
- 5 June: DO has the Queenship of Our Lady (1954), removed here on purpose.
- **20 May, Thursday within the Pentecost octave (`8Pent_f5`): ours is `d I cl`,
  DO has a Semiduplex.** Only Monday and Tuesday are Doubles of the I class
  (`tabellae.md`: "Feria II et III Pentecostes"). Open; the Ember days are `sd`.

**Commemorations ours has and DO lacks (9)**
- Holy Saturday, Easter, Ascension, Pentecost with its Monday and Tuesday, Corpus
  Christi: we commemorate a saint (St John Damascene, Capistrano, John before the
  Latin Gate, Ubaldus, Paschal Baylon, Venantius, Bede). These are primary feasts
  of the Lord of the I class (`DA.7.1`: none; `RG.9.5`). **Probably our error**;
  not yet checked against the Latin of every case.
- 15 August: we commemorate the Sunday; `RG.9.4`/`RG.9.5` and `DA.7.1` seem to
  agree with us. Left as it is.
- 23 August: we commemorate the Vigil of St Bartholomew under St Philip Benizi;
  DO none. Added deliberately (TODO section 4).

**Commemorations DO has and ours lacks (75)**
- About 55: a Simple or minor saint missing from the database (St Maurus,
  15 January; St Priscilla; St Canute; St Dorothy; St Apollonia; Ss. Processus and
  Martinian; and so on through the year). `RG.9.7` and `DA.7.2` commemorate a
  Simple at Lauds. The sample ordos print none of these, so they may be left out
  on purpose: **the author decides**.
- The rest: an octave day or day within an octave under a Sunday or feast (the
  Christmas octave on 26-31 December, the All Saints, Epiphany and Assumption
  octaves, the Sacred Heart and Corpus Christi octaves), and Sundays commemorated
  under a feast (31 October, 23 May). Not yet adjudicated one by one.

## Fixed 2026-12-15

- 20 May 2027: `8Pent_f5` is `sd`, not `d I cl` (`tests/test_pentecost_thursday.py`).
  No day's result changes (the rank number is the same).
- A primary feast of the Lord of the I class commemorates no Double, Semidouble or
  Simple (`DA.7.1`; `PRIMARY_LORD` in `rank.py`, cited in the decisions;
  `tests/test_primary_lord_commemorations.py`). 1410 days in 1900-2100 lose
  such a commemoration (Easter and the three days before and two after, Ascension,
  Pentecost and two days after, Trinity, Corpus Christi, Sacred Heart); nothing
  else changes. 2027 now has 83 differences, was 90.

## Fixed 2026-12-15 (second)

- Trinity and Christ the King commemorate the Sunday they displace (`DA.7.1`,
  "In occurrentia fit Commemoratio de Dominica qualibet", before the exception
  "extra Festa primaria"). `Temporal.displaced_sundays` names it; the Sunday I
  after Pentecost (`D_Pent_1`) is new data. For Christ the King it is the Sunday
  resumed from Epiphany when there is one (31 October 2027: `D_Epiph_4_24`).
  402 days in 1900-2100 gain it (201 each), nothing else changes. 2027: 81
  differences. `tests/test_displaced_sunday.py`.

## Fixed 2026-12-15 (third)

- A day within the Christmas octave is commemorated by the office that keeps 26-31
  December (St Stephen, St John, the Innocents, St Thomas, the Sunday reposita on
  the 30th, St Sylvester): `DA.7.2` names "de die infra Octavam privilegiatam" for
  a Double of the II class, `RG.7` the commemoration of the octave under a
  Double. New data `8_Chritmas_f2-f5`, `f7` (the existing `f6` keeps its spelling).
- The Holy Family (the Sunday within the Epiphany octave) commemorates that
  Sunday (`RG.9.3`, `DA.7.1`) and the day within the octave, in that order
  (`DA.7.5`).
- `LiturgicalCalendar.octave_day_commemorations()` does both. Which days it
  commemorates was taken from Divinum Officium, not from a paragraph saying so:
  the Hours it is said at are undecided. Changes 1350 days in 1900-2100 (26-31
  December and the Holy Family, nothing else); 2027: 74 differences, was 81.
  `tests/test_octave_day_commemorations.py`.

## Still open after the fix

