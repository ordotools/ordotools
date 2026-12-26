# Office lines of the ordo

`office_lines(day, following)` in `ordotools/tools/office_lines.py` gives, for
one day and the office of the next, each line of the ordo with its citations and
`basis` (as in [README](README.md)); `tests/test_office_lines.py` checks it.
Like `concurrence()` and `order()` nothing calls it yet (the LaTeX output is a
later item in `TODO.md`), so no day's result changes and nothing is written to
the trace. A line no paragraph settles has `basis` `undecided` and says what is
missing; nothing is guessed.

| Line | Source |
|---|---|
| rank and colour | the calendar's data, `supplied` |
| psalm scheme | A festive: Sundays, Doubles of the I and II class, nine-lesson feasts of the Lord, our Lady, Angels, St John the Baptist, St Joseph, Apostles and Evangelists, the octaves of the Lord, the Vigil of Pentecost, the Friday after the Ascension octave (`DA.1.2`; a Sunday is the Psalter's own, `DA.1.1`). B weekday: everything else, a Simple, a feria (`DA.1.3`, `DA.1.1`) |
| Matins | `RG.1.5` (Doubles, 3 Nocturns, 9 psalms, 9 lessons), `RG.2.4` (Semidoubles and days within octaves; Sundays 18 psalms), `RG.3.1`, `RG.3.4` (Simple, feria, our Lady on Saturday: 1 Nocturn, 12 psalms, 3 lessons); Easter, Pentecost and their octaves: 1 Nocturn, 3 psalms (`RG.1.5`, `RG.2.4`) |
| ninth lesson | of a commemorated Simple (`RG.9.10`), of a Sunday's homily (`RG.9.9`), of a Vigil's (`RG.6.1`); the first in the order of `DA.7.5`; only on a day of nine lessons |
| Lauds | the commemorations of the day, kept at Lauds by `hours()` (`DA.7.1`, `DA.7.2`, `RG.9.7`) |
| Prime | Sunday Preces (`RG.34.2`; not in a Double, within an octave, on the Vigil of Epiphany, nor the Friday and Saturday after the Ascension octave), ferial Preces (`RG.34.3`), omitted on a Sunday or feria with a Double or octave commemorated (`DA.8.3`); the Athanasian Creed on the Sundays after Epiphany and Pentecost and Trinity (`DA.8.2`, `RG.33.2`) |
| Suffrages | `RG.35.1` (windows by date), `RG.35.2` (the Cross alone in Paschal time), `DA.8.3` |
| Vespers | `concurrence(day, following)`, with the day's own commemorations at II Vespers by `hours()` |
| Compline | the scheme (A or B) of the office whose Vespers are said (`RG.1.3`, `DA.1.2`, `DA.1.3`) |
| doxology | `RG.20.4` to `RG.20.8`, by season |
| `(mtv)` | in the rite word of the data, so `supplied` |

The doxology of the evening Hours is that of the following day when its Vespers
are said (the sample ordo's Vigil of the Ascension ends "Qui victor").

## Left out or undecided

- Matins of the Vigil of the Nativity, the last three days of Holy Week and All
  Souls; their psalms and Matins are "in their own place" (`DA.1.2`).
- A commemoration the calendar kept that `hours()` cannot decide (a day below
  the II class, other than the kinds of `RG.9.7`) is listed at Lauds with `?`.
- Vespers: only the concurring office and the day's own commemorations at II
  Vespers; the following office's at I Vespers is not looked at.
- Doxologies proper to an office or a commemoration (`DA.8.1`), our Lady's
  (`RG.20.4`), Easter week's own hymns: not decided.
- The Sundays and days of a local octave: they are met through the commemoration
  of the octave (`DA.8.3`), not by date, for Preces and Suffrages.
- A Double of a prophet other than St John the Baptist and St Joseph would read
  as festive (the data gives prophets and patriarchs one digit); none is in the
  calendar.
- The Mass orations (`999xx`) are skipped; printing them separately is a later
  item.
