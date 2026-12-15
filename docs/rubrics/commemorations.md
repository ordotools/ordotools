# Commemorations

Order (`DA.7.5`) and Hours (`DA.7.1`, `DA.7.2`, `RG.9.7`).
`ordotools/tools/commemoration_order.py` holds the code and
`tests/test_commemoration_order.py` checks it with made-up offices. Like
`concurrence()`, nothing calls it yet (the Lauds and Vespers lines of the ordo
are later items in `TODO.md`), so no day's result changes and nothing is
written to the trace.

## Order: `order_number()`, `order()`

Sorted by, in turn: the concurring office first at Vespers (`DA.7.5`, "cujusvis
ritus et dignitatis"); the number 1-13; within number 1 a major Sunday, then a
feast of the Lord that beats a minor Sunday (`DA.4.5`: the Doubles of the Lord,
by rank), then the minor Sunday and the Vigil of Epiphany; the nobler by
`precedence()` (`DA.2.1`); I Vespers before II Vespers if still equal.

| No. | Rank |
|---|---|
| 1 | Sundays (1, 8, 12; rank 9 with a `D_` id), `V_Epiphany`, a Double of the Lord (2, 5-7, 10, 11, 14, 15 with person 1) |
| 2 | days within the Epiphany and Corpus Christi octaves, with their octave days (rank 9, and 4) |
| 3 | octave day, greater double (13) |
| 4 | Greater Doubles (14, 11), and the Doubles of the I and II class, which the list does not name |
| 5, 6 | Doubles (15), Semidoubles (16) |
| 7 | days within the Christmas, Ascension and Sacred Heart octaves (17) |
| 8 | days within a common octave (18) |
| 9 | the Friday after the Ascension octave (`NOT.9`) |
| 10 | a major feria (19, not a vigil) |
| 11 | a common vigil (19 `v`) |
| 12, 13 | a simple octave day (20), a Simple (22) |

Not in the list, so `None` and last: Our Lady on Saturday (21), an ordinary
feria (23), the octave days of Easter and Pentecost (never commemorated).
The paragraph says "simplificatis" of the I/II Vespers tie-break; it is
applied to every equal pair here.

## Hours: `hours(day, other, relation)`

`relation` is `preceding` (at I Vespers of the day), `following` (II Vespers) or
`occurring` (`other` was impeded by the day).

- `day` a Double I class: `DA.7.1`. Preceding: a Sunday (not an anticipated
  one, nor at I Vespers of Christmas or Epiphany), a privileged octave, a
  Double I or II class, an Advent or Lent feria. Following: always, except a day
  within a common octave and a Simple. Occurring: Sunday, privileged octave,
  Vigil of Epiphany, major feria: all Hours; Doubles and Semidoubles at Lauds
  only (all Hours if of the Lord, on a Sunday or the Vigil of Epiphany), none on
  a primary feast of the Lord of the I class.
- `day` a Double II class: `DA.7.2`, the same with its own exceptions
  (a Semidouble, a day within a common octave and a non-Lenten feria are not
  commemorated as preceding).
- Ferias: Advent and Lent at both Vespers and Lauds, the Ember days and Rogation
  Monday at Lauds only (`RG.9.7`, cited beside the `DA` paragraph).
- `day` below the II class, occurring only (`RG.9.7`): Sundays and octaves
  at both Vespers and Lauds, a Simple at I Vespers and Lauds.
- An anticipated Sunday has no II Vespers (`DA.7.1`); `DA.7.2` names the XXIII
  Sunday after Pentecost, as `†` (the source reads XXII).

## Undecided (`basis` is `undecided`, no `Hours`)

- Preceding or following a day below the II class: whose Vespers it is, is the
  question of `concurrence()`, `RG.11`.
- A Simple or a vigil occurring on a Double II class: `DA.7.2` commemorates
  them, "not at I Vespers" for a Simple, and says no more; `RG.9.6` says Lauds
  only. `DA` overrides `RG`, but a silence is not a rule.
- A major Sunday occurring on a Double II class (`DA.7.2` names the minor
  Sunday; `RG.9.6` says no commemoration).
- The Circumcision: "etiam de Dominica et de Duplici majori aut minori" reads as
  an exception (not commemorated) or an addition; `DA.7.2` is `†` too.

## Not done

- `DA.7.3` (All Souls) is in `rank()` already. `DA.7.4` (antiphon and versicle)
  and `RG.9.8` (how a commemoration is said) belong to the Office lines.
- `RG.9.3`-`RG.9.6`: the solemn feasts of a place, and the I Vespers and Lauds
  of the second-order feasts, beyond what is above.
- A day within an octave other than the above commemorated by a day below the
  Doubles; reduced Doubles and Semidoubles (`RG.9.7`, the Translation rubric).
