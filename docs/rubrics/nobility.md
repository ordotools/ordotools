# Ranks and nobility

How the calendar numbers its offices, and how `nobility()` in
`ordotools/tools/rank.py` breaks a tie. The definitions come from the project
wiki (author's own system, supplied 2026-12-12). The comparison with `DA.2.1`
and with the data was added afterwards.

## Ranks (`rank_numeric`, 1-23)

These are the classes of the rows and columns of the tables in
[tables.md](tables.md).

1. Sunday of the I class
2. Primary Doubles of the I class of the universal Church
3. Ash Wednesday; the ferias of Holy Week; days within the
   octaves of Easter and Pentecost; the Vigils of Christmas and Pentecost
4. Octave day of an octave of the II order
5. Dedication and Title of one's own church; principal Patron of the place;
   Title and holy Founder of the Order or Congregation
6. Other primary Doubles of the I class of the place
7. Secondary Doubles of the I class of the place
8. Sunday of the II class
9. Days within an octave of the II order
10. Doubles of the II class, with the Circumcision
    (`TAB.duplicia-ii-classis-primaria`; the wiki list put it in 3)
11. Greater Doubles of Our Lord
12. Minor Sundays, and the Vigil of Epiphany
13. Octave day of a III order or common octave (greater double)
14. Greater Doubles not of Our Lord
15. Doubles
16. Semidoubles
17. Days within the octaves of Christmas, the Sacred Heart and the Ascension
    (III order; the wiki list omits the Sacred Heart, `TAB.octavae-iii-ordinis`
    includes it)
18. Days within common octaves, and the Friday after the Ascension octave
    (`NOT.9`)
19. Major ferias and vigils
20. Octave day of a simple octave (of a Double of the II class)
21. Saturday Office of Our Lady
22. Simples
23. Feria (*de ea*)

## Nobility: six digits, compared left to right, smaller wins

| Position | Quality | Values |
|---|---|---|
| 1 | Rite | 1 `d I cl`, 2 `d II cl`, 3 `dm`, 4 `d`, 5 `sd`, 6 `s` and `v`, 7 feria |
| 2 | Solemnity of rest | 1 day of rest with precept, 2 not a day of rest |
| 3 | Solemnity of octave | 1 I order, 2 II order, 3 III order, 4 common, 5 simple, 6 none |
| 4 | Person | 1 God, 2 Blessed Virgin, 3 Angels, 4 Prophets and Patriarchs, 5 Apostles and Evangelists, 6 Disciples, 7 Martyrs, 8 Bishops and Confessors, 9 Doctors, 10 Priests and Levites, 11 Monks and Hermits, 12 Virgins and Widows, 13 none |
| 5 | Primary or secondary | 1 primary, 2 secondary, 3 neither |
| 6 | Proper (`DA.2.2` e) | 1 proper to the place, 0 the universal Church's, 2 granted to some places by mere indult |

Digit 6 is the one exception to "smaller wins": `precedence()` reads it in the
order 1, 0, 2. Universal primary Doubles of the I class count as proper.

Digit 4 keeps each person, but `precedence()` compares 6 to 12 as equal
(decided 2026-12-14): `DA.2.1`(d) orders persons only down to the Evangelists.
13, no person, stays below them.

Common values: feria `(7, 2, 6, 13, 3, 0)`, confessor (double)
`(4, 2, 6, 8, 1, 0)`, martyr (semidouble) `(5, 2, 6, 7, 1, 0)`.

A feast need not have a nobility. In the data this is written as all zeros.

## Compared with `DA.2.1` and `DA.2.2`

`DA.2.1` gives the characters in this order: (a) higher rite; (b) greater
solemnity, by feriation or octave; (c) primary or secondary; (d) personal
dignity. `DA.2.2` adds (e), proper feasts, for occurrence and transfer but not
concurrence.

| Positions | `DA.2.1` | Agreement |
|---|---|---|
| 1 | (a) | Yes. |
| 2, 3 | (b) | Yes. The octave counts only on the feast and the octave day: generated days within an octave have 6. The data still gives it to some temporal days (Sacred Heart, see Open). |
| 4 | (d) | Yes. The data holds it before (c), so `precedence()` in `rank.py` compares position 5 first. |
| 5 | (c) | Yes; compared before position 4. |
| 6 | (e), `DA.2.2` | Yes. Compared last. It does not apply in concurrence, so concurrence code must leave it out. |

Person: `DA.2.1`(d) lists the Lord, Our Lady, the Angels, St John the Baptist,
St Joseph, the Apostles, the Evangelists. Values 6-12 are compared as equal. The numbering ties John the Baptist
with Joseph (4) and Apostles with Evangelists (5), where the text puts the first
of each pair higher.

In 1900-2100 `nobility()` breaks 33 ties (universal calendar, counted
2026-12-15): 19 by octave, 12 by primary or secondary, 2 by day of rest. The sort of the transfer
queue in `cal_merger()` (`main.py`) uses the same order.

The 12 are the Seven Sorrows of Passiontide (secondary) meeting St Benedict or
St Gabriel (primary): the saint takes the day and the Seven Sorrows is
commemorated (decided 2026-12-14, following the text of `DA.2.1`). Divinum
Officium and the sample years keep the Seven Sorrows. **Open:** a special rubric
may let it outrank them; none has been found.

A tie broken by the characters cites `DA.2.1` (digits 1 to 5), or `DA.2.2` when
only digit 6 differs, beside the table cell (since 2026-12-15). Only feasts with
data are cited. In 1900-2100 the 33 ties (all in the universal calendar) are
decided by digits that agree with the text (rest, octave, primary or secondary).
**Concurrence** has no code yet; when it does, it needs two more things: whether
the office is of the Lord, and whether the two have the same Person, and must
leave digit 6 out.

## The caution that opens `DA.2.1`

Before the characters, `DA.2.1` sets a caution: the primary Doubles of the I
class of the universal Church are preferred to any particular feast, and the
Dedication and Title of one's own church, the principal Patron of the place and
the Title and holy Founder of an Order yield **only** to those. `caution()` in
`rank.py` puts this ahead of the six digits, in `nobility()`:

| Office | Told apart by |
|---|---|
| Universal primary Double of the I class | `is_primary_double_i_universal()`: rank 2, not the Precious Blood |
| Dedication, Title, principal Patron, Founder | `rank_numeric` 5 |
| Everything else | the six digits alone |

It only says which office is nobler, so it acts only where the table asks that
(codes 7 and 8). Sundays and privileged ferias, vigils and octaves keep their
places in the table. A decision it makes between a particular feast and another
office cites `DA.2.1`; between two universal feasts it says nothing and is not
cited.

In 1900-2100 no calendar has a meeting that it changes, so it is tested with
offices built by hand (`tests/test_trace.py`). The Rennes Dedication (6 April)
meets no universal primary Double of the I class on its own day, and a
transferred one skips it (`DA.4.3`). Ss. Peter and Paul in Rennes are still the
universal feast (rank 2), so against the Sacred Heart the caution is silent and
the digits decide.

St Melanius, principal Patron, is rank 5 since 2026-12-15, so the caution now
treats him as a Patron. No meeting in January depends on it.

The caution governs the order of transfer too. The queue in `cal_merger()`
sorts by `rank_numeric` first, which puts 2 before 5 and 5 before 6 and 7. The
one gap is the Precious Blood (rank 2, outside the caution), which would be
placed ahead of a waiting Patron; no data reaches that.

## How the universal values were set (2026-12-13)

Every office of `roman.yaml` and `temporal_cycle.yaml` that had a 0 in positions
1-5 was filled. No 0 may remain there (`tests/test_trace.py`), because it wins
as noblest.

| Position | Taken from |
|---|---|
| 1 rite | `rank_verbose`; a feria labelled `s` is 7 |
| 2 rest | `TAB.festa-feriata`; Sundays 1. St Mark and St Luke are not listed |
| 3 octave | `cum Oct ...`; octave days and days within an octave take the feast's |
| 1, 2 of a generated octave day | rite 3 (`dm`, `DA.3.3`) and rest 2, whatever the feast has (`expand_octaves()`) |
| 1, 2, 3 of a generated day within an octave | rite 5 (`sd`, `DA.3.3`), rest 2 (as the octave day), octave 6 (`DA.2.1` b); digits 4 to 6 are the feast's (`expand_octaves()`) |
| 4 person | the title; 13 for Sundays, ferias, All Souls and the Vigil of All Saints |
| 5 primary | `TAB.*-secundaria` for 2; Sundays, ferias and vigils 3; otherwise 1, octave days and days within an octave included |

Judgement calls, resting on no rubric (`supplied`): All Saints has person 13
(no one person, as its Vigil) and Our Lady on Saturday 2; `D_Epiphany`,
`D_HolyFamily`, `D_StThomas` and `D_StSylvester` are treated as offices of a
feast, not as Sundays (primary 1); St Mary Magdalene and
St Martha are 12, not 6 (disciples); St Timothy is 7 (martyr); the Immaculate
Heart and the Queenship of Our Lady are secondary as special titles
(`TAB.alia-festa-secundaria`); Passiontide Sundays are semidouble, person 13.

## How the local values were set (2026-12-14)

All 27 feasts of the dioceses and countries. Digits 1 to 5 as for the universal
calendar, with these differences.

| Digit | Taken from |
|---|---|
| 2 rest | 1 for St Melanius and Ss. Peter and Paul in Rennes, principal Patrons (`TAB.festa-feriata`). St Patrick is 2: patron of Ireland, not of the dioceses that keep them |
| 4 person | the title: confessors and bishops 8, abbots 11, virgins and widows 12; the Dedication 1 (`DA.9.1`) |
| 5 primary | 2 for Our Lady under a special title (`TAB.alia-festa-secundaria`): Pontmain and Mediatrix; otherwise 1 (the Dedication by `DA.9.1`) |
| 6 proper | 1 for all. Our Lady Mediatrix of All Graces is proper to Rennes (the author, 2026-12-14) |

That these feasts are proper rests on no rubric and no record of the diocese
(`supplied`).

**Open:**

- St Melanius, principal Patron, was `rank_numeric` 6 and is now 5 (2026-12-15,
  [occurrence.md](occurrence.md)). St Patrick has 5, the class of a principal
  Patron or Title, yet rest digit 2: he is patron of Ireland, not of the
  dioceses that keep him. Which of the two is wrong needs the author.
- `8_Epiphany` has octave digit 6 where `8_CorpusChristi` has 2; a II order
  octave day has the feast's octave (`DA.2.1` b). Not changed (rank only).
- `DA.2.2` also counts Sundays, ferias, vigils and privileged octaves as proper
  everywhere. Only the universal primary I class is so treated; no meeting in
  the data reaches the others, which earlier digits decide.

## Where the data differs from these definitions

Corrected 2026-12-15, and held by `tests/test_nobility.py` (digits 1, 2, 3 and 5
of every office in the YAML; digit 4 only for the entries named there):

| Digit | What was wrong |
|---|---|
| 1 rite | did not match `rank_verbose` (`sd` as 4, `s` as 4 or 5, `dm` as 4, `d` as 5); the days within the Sacred Heart octave are 5 (`RG.2.1`); Monday and Tuesday of Holy Week are ferias (7) |
| 2 rest | 2 where `TAB.festa-feriata` gives 1: the Nativity of John the Baptist, Ss. Peter and Paul, St Joseph (19 March and the Solemnity), the Sacred Heart, the Annunciation |
| 3 octave | St Joseph (19 March) had 4: the octave is the Solemnity's (`TAB.octavae-communes`) |
| 4 person | All Saints 3 (Angels); Our Lady on Saturday 13; days within the Epiphany, St Joseph, Ascension and Corpus Christi octaves 13 |
| 5 primary | 3 (neither) on feasts, octave days and days within those octaves; the Stigmata of St Francis is secondary |

In 1900-2100 only Rennes changes: the Sacred Heart now takes 29 June from Ss.
Peter and Paul (`DA.2.1` b), which are transferred (10 days).

**Open:**

- **Days within an octave labelled `feria`** (`8_Epiph_f*`, `*_in_8_StJoseph`):
  their rite digit follows the label (7), not `RG.2.1`.
- **Octave digit of days within the Sacred Heart octave**, and of
  `S_8_Ascension`, is 3, though `DA.2.1`(b) does not count the octave there
  (the other Ascension and the Corpus Christi days have 6).
- **Simple octaves** (`TAB.octavae-simplices`): the Nativity of Our Lady, St
  Lawrence and others have digit 6, as their `rank_verbose` names no octave.
- **Local feasts** that meet a universal one on digit 6 are few. Most are
  decided earlier.
