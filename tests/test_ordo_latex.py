"""The LaTeX ordo (ordotools/tools/ordo_latex.py): layout, proof switch, escaping."""
import shutil
import subprocess

import pytest

from ordotools import LiturgicalCalendar
from ordotools.tools.ordo_latex import ordo_latex, tex

CAL = LiturgicalCalendar(2026).build()[:40]


def test_one_block_per_day_in_the_layout_of_the_sample():
    out = ordo_latex(CAL)
    assert out.count("\\newfeast\n") == len(CAL) - 1
    assert out.count("\\begin{minipage}") == 2 * (len(CAL) - 1)
    assert out.count("\\begin{document}") == out.count("\\end{document}") == 1
    assert "\\thursday{1}" in out and "\\atline{Vesp}" in out


def test_proof_copy_prints_citations_and_basis_beside_each_line():
    clean, proof = ordo_latex(CAL), ordo_latex(CAL, proof=True)
    assert "\\proofnote{" not in clean.split("\\begin{document}")[1]
    body = proof.split("\\begin{document}")[1]
    assert "\\proofnote{RG.1.5; Part B only}" in body or "\\proofnote{DA.1.3; source}" in body
    assert "undecided" not in clean or "undecided" in proof  # the proof shows what is open


def test_text_is_escaped():
    assert tex("A & B_c 50%") == r"A \& B\_c 50\%"


@pytest.mark.skipif(not shutil.which("xelatex"), reason="no xelatex")
def test_compiles(tmp_path):
    f = tmp_path / "o.tex"
    f.write_text(ordo_latex(CAL, proof=True), encoding="utf-8")
    r = subprocess.run(["xelatex", "-interaction=nonstopmode", "-halt-on-error",
                        f.name], cwd=tmp_path, capture_output=True, timeout=300)
    assert r.returncode == 0, r.stdout[-800:]
