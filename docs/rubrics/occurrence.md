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
| The nobler office | `nobility()` in `rank.py`, from the six `nobility` numbers |
| Transfer to a later day | `transfer()` in `rank.py`; offered again in `cal_merger()` in `main.py` and at the end of `rank()` |
| Octaves of sanctoral feasts | `find_octave()` in `main.py` |

## Not implemented, or not checked

- `DA.4.7` (same Person), `DA.4.8`, `DA.5` (perpetual impediment), `DA.3.5`.
- The `NOT` entries, except where the table itself gives their result.
- The meaning of the six `nobility` numbers is undocumented, so `DA.2.1` cannot
  be cited for a tie-break yet.
