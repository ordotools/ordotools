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
3. The Circumcision; Ash Wednesday; the ferias of Holy Week; days within the
   octaves of Easter and Pentecost; the Vigils of Christmas and Pentecost
4. Octave day of an octave of the II order
5. Dedication and Title of one's own church; principal Patron of the place;
   Title and holy Founder of the Order or Congregation
6. Other primary Doubles of the I class of the place
7. Secondary Doubles of the I class of the place
8. Sunday of the II class
9. Days within an octave of the II order
10. Doubles of the II class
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
| 6 | Proper | not in use, always 0 |

Common values: feria `(7, 2, 6, 13, 3, 0)`, confessor `(4, 2, 6, 8, 3, 0)`,
martyr `(5, 2, 6, 7, 3, 0)`.

A feast need not have a nobility. In the data this is written as all zeros.

## Compared with `DA.2.1` and `DA.2.2`

`DA.2.1` gives the characters in this order: (a) higher rite; (b) greater
solemnity, by feriation or octave; (c) primary or secondary; (d) personal
dignity. `DA.2.2` adds (e), proper feasts, for occurrence and transfer but not
concurrence.

| Positions | `DA.2.1` | Agreement |
|---|---|---|
| 1 | (a) | Yes. |
| 2, 3 | (b) | Yes, except that the octave counts only on the feast and the octave day, not on days within the octave. The data gives it to days within the octave too (Sacred Heart). |
| 4 | (d) | Yes. The data holds it before (c), so `precedence()` in `rank.py` compares position 5 first. |
| 5 | (c) | Yes; compared before position 4. |
| 6 | (e), `DA.2.2` | Not in use. |

Person: `DA.2.1`(d) lists the Lord, Our Lady, the Angels, St John the Baptist,
St Joseph, the Apostles, the Evangelists. The numbering ties John the Baptist
with Joseph (4) and Apostles with Evangelists (5), where the text puts the first
of each pair higher. Values 6-12 go beyond `DA.2.1` and rest on the wiki alone
(`supplied`).

In 1900-2100 `nobility()` breaks 194 ties (universal calendar): 105 by rite, 2 by
day of rest, 75 by octave, 12 by primary or secondary. The sort of the transfer
queue in `cal_merger()` (`main.py`) uses the same order.

The 12 are the Seven Sorrows of Passiontide (secondary) meeting St Benedict or
St Gabriel (primary): the saint takes the day and the Seven Sorrows is
commemorated (decided 2026-12-14, following the text of `DA.2.1`). Divinum
Officium and the sample years keep the Seven Sorrows. **Open:** a special rubric
may let it outrank them; none has been found.

## How the universal values were set (2026-12-13)

Every office of `roman.yaml` and `temporal_cycle.yaml` that had a 0 in positions
1-5 was filled. No 0 may remain there (`tests/test_trace.py`), because it wins
as noblest.

| Position | Taken from |
|---|---|
| 1 rite | `rank_verbose`; a feria labelled `s` is 7 |
| 2 rest | `TAB.festa-feriata`; Sundays 1. St Mark and St Luke are not listed |
| 3 octave | `cum Oct ...`; octave days and days within an octave take the feast's |
| 1, 2 of a generated octave day | rite 3 (`dm`, `DA.3.3`) and rest 2, whatever the feast has (`expand_octaves()`); days within still keep the feast's, a known gap (`DA.3.3`, `DA.2.1` b; see TODO.md) |
| 4 person | the title; 13 for Sundays, ferias, All Souls and the Vigil of All Saints |
| 5 primary | `TAB.*-secundaria` for 2; Sundays, ferias and vigils 3; otherwise 1 |

Judgement calls, resting on no rubric (`supplied`): St Mary Magdalene and
St Martha are 12, not 6 (disciples); St Timothy is 7 (martyr); the Immaculate
Heart and the Queenship of Our Lady are secondary as special titles
(`TAB.alia-festa-secundaria`); Passiontide Sundays are semidouble, person 13.

## Where the data differs from these definitions

Counts are from `ordotools.sqlite3`, universal and local feasts together.

- **Local dioceses** still have feasts that are all zeros. Their values need
  `DA.2.2`(e) (proper feasts).
- **Rite digits:** 8 and 9 were renumbered to 6 and 7 as marked, except 14
  `sd` offices still marked `# RENUMBER ... check`.
- **Rite digit does not match `rank_verbose`**: for example 4 (`d`) on 16 `sd`.
  The 7 `sd` with 1 are days within an octave, which take the feast's digits.
  150 of the `sd` with 7 are rank 23 weekdays, apparently ferias mislabelled
  `sd`.
- **Rest digit against `TAB.festa-feriata`:** the Nativity of John the Baptist,
  Ss. Peter and Paul, St Joseph (19 March) and the Sacred Heart ("feriatis
  aequiparatum") have 2 where the list gives 1.
- **Primary or secondary** is still 3 (neither) on most offices that already had
  values, including ones `TAB` calls primary or secondary.
- **Person:** `omniumsanctorum` has 3 (Angels).
