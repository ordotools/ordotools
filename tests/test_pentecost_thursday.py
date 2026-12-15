"""Only Monday and Tuesday in the Pentecost octave are Doubles of the I class
(TAB.duplicia-i-classis-primaria: "Pentecostes cum duobus sequentibus diebus");
Thursday is a Semidouble, as Divinum Officium has it (crosscheck_do.md)."""
from ordotools import LiturgicalCalendar


def test_thursday_in_pentecost_octave_is_semidouble():
    days = {f.id: f for f in LiturgicalCalendar(2027, "Roman", "la").build()}
    assert days["8Pent_f5"].rank_verbose == "sd"
    assert days["8Pent_f3"].rank_verbose == "d I cl"
