# Rubrics of the Roman Breviary (after Divino Afflatu, before 1955)

The sources the calendar and the ordo are built on, and how they are cited.

| Cite as | What | File |
|---|---|---|
| `DA.t.p` | Additiones et Variationes (1911), title and paragraph | [part_A_additiones_DA.md](part_A_additiones_DA.md) |
| `RG.t.p` | Rubricae Generales | [part_B_rubricae_generales_RG.md](part_B_rubricae_generales_RG.md) |
| `OCC[{row}, {column}]` | Table of occurrence | [tables.md](tables.md) |
| `CONC[{row}, {column}]` | Table of concurrence | [tables.md](tables.md) |
| `NOT.n` | Notes on the tables | [notanda.md](notanda.md) |
| `TAB.slug` | Which offices belong to each class | [tabellae.md](tabellae.md) |

`†` marks a correction of a scanning error. Corrections in the `DA`/`RG` files
are explained in [editorial_notes.md](editorial_notes.md).

Per stage: [occurrence.md](occurrence.md) (occurrence and transfer),
[concurrence.md](concurrence.md) (Vespers of one day against the next),
[commemorations.md](commemorations.md) (their order and Hours),
[office_lines.md](office_lines.md) (the lines of the ordo),
[ordo_latex.md](ordo_latex.md) (the LaTeX output).

## Which source wins

Special rules first (the `NOT` entries and the cases `DA` names), then the table
cell; both are cited. `DA` overrides `RG`.

## Where the text comes from

The `DA`/`RG` files and editorial notes are copied from the
`divine-office-rubric-checker` skill, so its IDs are the canonical ones. The
tables, notes and class lists come from the Divinum Officium project
([MIT licence](LICENSE-divinum-officium)). Before a `DA` or `RG` ID is first
cited, its Latin is compared with Divinum Officium's `N*.txt` or `R*.txt`.
Divinum Officium leaves some opening paragraphs unnumbered (in `N1`, `N7`, `R6`,
`R7`, `R16`, `R19`, `R22`, `R28`, `R29`, `R32`), so numbers there may be off by one.

The rank numbers and the six `nobility` digits are defined in [nobility.md](nobility.md).
