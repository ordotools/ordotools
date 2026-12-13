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
17. Days within the octaves of Christmas and the Ascension (III order)
18. Days within common octaves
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
| 4 | (d) | **Out of order:** the code compares it before primary or secondary (c). |
| 5 | (c) | See above. |
| 6 | (e), `DA.2.2` | Not in use. |

Person: `DA.2.1`(d) lists the Lord, Our Lady, the Angels, St John the Baptist,
St Joseph, the Apostles, the Evangelists. The numbering ties John the Baptist
with Joseph (4) and Apostles with Evangelists (5), where the text puts the first
of each pair higher. Values 6-12 go beyond `DA.2.1` and rest on the wiki alone
(`supplied`).

The wrong order of positions 4 and 5 changes no result today: in 1900-2100 no
tie-break in `nobility()` reaches position 4 (universal calendar; 236
tie-breaks: 75 decided by rite, none by rest, 107 by octave, 54 with one side
having no data). The sort of the transfer queue in `cal_merger()` (`main.py`)
also compares these tuples and was not measured.

## Where the data differs from these definitions

Counts are from `ordotools.sqlite3`, universal and local feasts together.

- **All zeros wins.** Zero is smaller than every real value, so a feast with no
  data beats a feast with data (the 54 tie-breaks above).
- **Rite digits 8 and 9** are still in the data where 6 (`s`, `v`) and 7
  (feria) are meant. No office has 6 or 7. The wiki's feria example had 9.
  Some offices also have the other one's digit: 42 ferias have 8. Each such
  entry in `data/*.yaml` is marked `# RENUMBER` with its intended digit.
- **Rite digit does not match `rank_verbose`**: for example 4 (`d`) on 16 `sd`.
  The 7 `sd` with 1 are days within an octave, which take the feast's digits.
  150 of the `sd` with 9 are rank 23 weekdays, apparently ferias mislabelled
  `sd`.
- **Rest digit 0** is undefined: `Rogation_1`, `Rogation_2`. (The Sacred Heart
  and the Nativity of John the Baptist were set to 2: not days of rest.)
- **Rest digit 2 on days of precept:** `petripauli` has 2 (not a day of rest).
  Which feasts were of precept in this period has not been checked.
- **Primary or secondary** is 3 (neither) on almost every office, including
  ones `TAB` calls primary or secondary.
- **Person:** `omniumsanctorum` has 3 (Angels).
