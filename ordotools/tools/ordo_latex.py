"""The ordo as LaTeX, in the layout of ~/ordo-sisters/main.tex (docs/rubrics/ordo_latex.md).

ordo_latex(calendar, proof=False) returns the document. With proof=True each
line is followed by its citations and basis (`[RG.1.5; Part B only]`), so the
copy can be checked against the rubrics; the clean copy omits them. The lines
come from office_lines(); nothing here decides a rubric.
"""
import re
import sys
from typing import Iterable

from ordotools.tools.commemorations import office_commemorations
from ordotools.tools.office_lines import Line, office_lines

PREAMBLE = r"""\documentclass[a5paper, extrafontsizes, 10pt]{memoir}
\title{Ordo}
\date{\today}
\usepackage{fontspec}
\IfFontExistsTF{Minion3}{\setmainfont{Minion3}}{\usepackage{lmodern}}
\usepackage{parskip}
\usepackage{xcolor}
\newcommand\feast[1]{\hspace{1em}{\bfseries\scshape #1} \vspace{0.5em}}
\newcommand\office[1]{{\bfseries #1}}
\newcommand\newfeast[0]{\vspace{1.5em}}
\newcommand\proofnote[1]{\hspace{0.5em}{\scriptsize\color{gray}[#1]}}
\newcommand\atline[1]{\vspace{0.25em}\textbf{#1\hspace{1 em}}}
\newcommand\sunday[1]{{#1 Dom}}
\newcommand\monday[1]{{#1 Fer 2}}
\newcommand\tuesday[1]{{#1 Fer 3}}
\newcommand\wednesday[1]{{#1 Fer 4}}
\newcommand\thursday[1]{{#1 Fer 5}}
\newcommand\friday[1]{{#1 Fer 6}}
\newcommand\saturday[1]{{#1 Sab}}
\setlength{\parindent}{0pt}
\begin{document}
\maketitle
\thispagestyle{empty}
\bookblankpage
\newpage
\pagenumbering{arabic}
"""
WEEKDAY = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]
COLORS = {"white": "Alb", "red": "Rub", "green": "Vir", "violet": "Viol",
          "purple": "Viol", "black": "Nig", "rose": "Ros"}
_SPECIAL = {"\\": r"\textbackslash{}", "&": r"\&", "%": r"\%", "$": r"\$", "#": r"\#",
            "_": r"\_", "{": r"\{", "}": r"\}", "~": r"\~{}", "^": r"\^{}"}


def tex(s) -> str:
    return re.sub(r"[\\&%$#_{}~^]", lambda m: _SPECIAL[m.group()], str(s))


def _note(l: Line, proof: bool) -> str:
    if not proof:
        return ""
    cites = "; ".join(l.citations)
    return r"\proofnote{%s}" % tex(f"{cites}; {l.basis}" if cites else l.basis)


def _entry(label: str, l: Line, proof: bool) -> str:
    """One `\\atline` entry; empty when the line has no text (no Suffrages...)."""
    if not l or not l.text:
        return ""
    return f"\\atline{{{label}}} {tex(l.text)}{_note(l, proof)}\n\n"


def day_block(day, following, proof=False) -> str:
    o = office_lines(day, following)
    coms = ", ".join(c.name for c in office_commemorations(day))
    colour = COLORS.get(str(day.color).lower(), tex(day.color))
    head = (f"\\{WEEKDAY[day.date.weekday()]}{{{day.date.day}}} "
            f"\\feast{{{tex(day.name)}}}\n\n")
    left = ("\\begin{minipage}{0.2\\textwidth}\n\n"
            f"{tex(day.rank_verbose)}{_note(o.rank, proof)} \\\\\n"
            f"\\textbf{{{colour}}}\n\n\\end{{minipage}}\\hfill\n")
    body = f"\\office{{Officium {tex(o.scheme.text)}}}{_note(o.scheme, proof)}\n\n"
    body += _entry("Matut", o.matins, proof)
    body += _entry("IX lect", o.ninth, proof) if o.ninth else ""
    for label, l in (("Laud", o.lauds), ("Pr", o.prime), ("Suff", o.suffrages),
                     ("Vesp", o.vespers), ("Cpl", o.compline)):
        body += _entry(label, l, proof)
    body += _entry("Dox", o.doxology, proof) if o.doxology else ""
    body += _entry("", o.mtv, proof) if o.mtv else ""
    if coms:
        body += f"\\atline{{Com}} {tex(coms)}\n\n"
    right = ("\\begin{minipage}{0.75\\textwidth}\n\n" + body
             + "\\end{minipage}\n\n\\newfeast\n\n")
    return head + left + right


def ordo_latex(calendar: Iterable, proof: bool = False) -> str:
    days = list(calendar)
    blocks = [day_block(d, n, proof) for d, n in zip(days, days[1:])]
    return PREAMBLE + "\n".join(blocks) + "\\end{document}\n"


if __name__ == "__main__":  # python -m ordotools.tools.ordo_latex YEAR OUT.tex [--proof]
    from ordotools import LiturgicalCalendar
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    with open(args[1], "w", encoding="utf-8") as out:
        out.write(ordo_latex(LiturgicalCalendar(int(args[0])).build(),
                             proof="--proof" in sys.argv))
