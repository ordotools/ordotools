# The ordo in LaTeX

`ordo_latex(calendar, proof=False)` in `ordotools/tools/ordo_latex.py` turns a
built calendar into a LaTeX document in the layout of `~/ordo-sisters/main.tex`
(memoir, A5; per day: weekday and number, feast name, a left column with rite and
colour, a right column with the office and its lines). Command line:

    env/bin/python -m ordotools.tools.ordo_latex 2026 ordo.tex [--proof]

The lines come from [`office_lines()`](office_lines.md); this file decides no
rubric. The **proof copy** (`proof=True`, `--proof`) prints after each line, in
small grey type, `[citations; basis]`, so a line with basis `undecided` or
`Part B only` is visible. The clean copy has no such notes.

Left out, compared with the sample:

- Mass lines (`\atmass`): the Mass orations are a later item.
- The sample's hand-written forms (`com Rog`, `ant ad Mag`): the lines print as
  `office_lines()` words them (`Vesp de ...`, `Cpl A`), with the commemorations
  of the day on a last `Com` line.
- Sub-feast labels (`\subfeast`, litanies, octave notes): not in the data.
- The last day has no following day, so it is not printed.
- The font is Minion3 as in the sample; where it is missing, Latin Modern.
- Colours are abbreviated Alb, Rub, Vir, Viol, Nig, Ros; an unknown word prints as is.
