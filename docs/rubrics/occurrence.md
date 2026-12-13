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

## What applies each rule

| Rule | Code |
|---|---|
| The table | `rank()` in `ordotools/tools/rank.py` |
| All Souls on a Sunday (`DA.4.6`) | `rank()` |
| The octave day of Corpus Christi (`NOT.13`, `DA.3.2`) | `rank()` |
| The nobler office | `nobility()` in `rank.py`, from the six `nobility` numbers |
| Transfer to a later day | `transfer()` in `rank.py`; offered again in `cal_merger()` in `main.py` and at the end of `rank()` |
| Days a transfer must skip (`DA.4.3`) | `free_for_transfer()` in `rank.py`, checked by `rank()` before the table: a Sunday, a I or II class Double, a privileged vigil. The other excluding offices are left to the table, which sends the feast on. All Souls goes to the 3rd regardless (`DA.4.6`) |
| Octaves of sanctoral feasts | `find_octave()` in `main.py` |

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
  in 1943 and 2011 Ss. Philip and James are placed before St Mark, whose day was
  impeded first. The sample ordo places St Mark first. The rule has not been
  checked against the Latin.
- **Commemorations vanish with their holder**: when Our Lady on Saturday or
  another office is itself omitted or moved after receiving a commemoration,
  that commemoration goes with it.

- **Missing data beats real data.** `nobility()` lets the smaller number win,
  and all zeros means "no data". The Precious Blood had none and moved the Sacred
  Heart (1943, 2011); it now has values, the other all-zero feasts do not.
- **Rogation Monday and Wednesday are dropped** under a feast; `RG.5.1` and
  `RG.6.1` ask for a commemoration.
- **Transferred offices keep their commemorations** when they move (`RG.10.9`
  says a saint's commemoration is not transferred). These are the 54 carried
  commemorations recorded as `undecided`.
- **The Fidelium oration overwrites** the second entry of a feria's
  commemorations (`seasonal_commemorations` / `fidelium`), which can be a real
  commemoration.

### Decisions with no rule

Ranks are the `rank_numeric` and `rank_verbose` of each office.

| Winner | Loser | Outcome | Count | Example |
|---|---|---|---|---|
| 19 `v` | 23 `sd` | omitted | 639 | 1900-07-24: `vigiliajacobi` / `de_Pent_7_f3` |
| 19 `d, mtv` | 23 `sd` | omitted | 143 | 1900-08-23: `philippibenitii` / `de_Pent_11_f5` |
| 15 `d` | 23 `feria` | omitted | 127 | 1902-05-07: `stanislai` / `Rogation_3` |
| 19 `v` | 23 `feria` | omitted | 88 | 1900-11-29: `bigiliaandreae` / `de_UltPent_25_f5` |
| 15 `d, mtv` | 23 `feria` | omitted | 77 | 1901-05-15: `joannisbaptistaedelasalle` / `Rogation_3` |
| 16 `sd` | 23 `feria` | omitted | 51 | 1903-05-20: `bernardinisenensis` / `Rogation_3` |
| 16 `sd` | 16 `sd` | commemorated | 30 | 1900-05-29: `mariaemagdalenaedepazzis` / `in_8_Ascension_6` |
| 14 `dm` | 23 `feria` | omitted | 30 | 1902-05-06: `joannisanteportamlatinam` / `Rogation_2` |
| 10 `d II cl` | 19 `d, mtv` | commemorated | 29 | 1903-08-22: `immaculaticordis` / `philippibenitii` |
| 22 `s` | 23 `feria` | omitted | 24 | 1901-05-14: `bonifatii` / `Rogation_2` |
| 10 `d II cl` | 23 `feria` | omitted | 21 | 1905-05-31: `mariaevirginisreginae` / `Rogation_3` |
| 14 `dm` | 14 `dm` | commemorated | 12 | 1902-03-21: `SevenSorrows` / `benedicti` |
| 2 `d I cl cum Oct privil 2 ord` | 2 `d I cl cum Oct communi` | transferred | 2 | 1943-06-24: `CorpusChristi` / `nativitatejoannisbaptistae` |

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
