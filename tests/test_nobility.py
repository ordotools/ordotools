"""The six `nobility` digits against their definitions, docs/rubrics/nobility.md."""
import re
from pathlib import Path

import pytest
import yaml

ROOT = Path(__file__).resolve().parents[1]

# Hispaniae's one entry has no id and is not built (TODO.md); 999xx are Mass
# orations, which have no office
FEASTS = {
    str(f["id"]): f
    for path in ROOT.glob("data/*/*.yaml")
    for f in yaml.safe_load(path.read_text("utf-8"))["feasts"]
    if f.get("id") is not None and "999" not in str(f["id"])
}

# TAB.festa-feriata, by id. 300 and 2100 are principal Patrons of Rennes
FERIATA = set("""
    Christmas Circumcision Epiphany 8Easter_f2 8Easter_f3 Ascension 8Pent_f2
    8Pent_f3 CorpusChristi ChristKing inventionecrucis conceptioneimmaculata
    purificatione annuntiatione assumptione nativitatebmv
    dedicationemichaelisarch nativitatejoannisbaptistae josephisponsi StJoseph
    andreae thomae StJohn matthiae philippijacobi petripauli jacobi bartholomaei
    matthaei simonisjudae StStephan StsInnocents annaematris laurentii
    joachimpatrisbvm omniumsanctorum SacredHeart 300 2100
""".split())

# TAB.duplex-i-classis-secundarium, TAB.duplicia-ii-classis-secundaria,
# TAB.duplicia-majora-secundaria, TAB.alia-festa-secundaria. The Immaculate
# Heart and the Queenship are special titles (a judgement call)
SECONDARY = set("""
    pretiosissimisanguinis SNameJesus SNameJesu_8_Ste inventionecrucis
    septemdolorum sacratissimirosarii maternitatebmv exaltationecrucis
    apparitioneimmaculatae SevenSorrows commemorationemontecarmelo nominisbmv
    mbvmercede apparitionemichaelisarch cathedraepetri cathedrapetri
    conversiopauli commemorationepauli joannisanteportamlatinam
    impressionestigmatumfrancisci inventionestephani immaculaticordis
    mariaevirginisreginae 200 1800
""".split())

# Sundays, ferias and vigils are neither primary nor secondary. D_Epiphany,
# D_HolyFamily, D_StThomas and D_StSylvester are offices of a feast, and the
# Triduum (de_Palm_f5-fs) is TAB.duplicia-i-classis-primaria
NEITHER = re.compile(
    r"D_(?!Epiphany|HolyFamily|StThomas|StSylvester)|Septuagesima$"
    r"|Sexagesima$|Quinquagesima$|de_(?!Palm_f[56s])|AshWed|Ember_(?!Pent)"
    r"|Rogation|.*igilia|V_|DV_|lady_saturday$")

# the word that opens `rank_verbose`; "sd" and "dm" are tried before "d"
RITES = (("d I cl", 1), ("d II cl", 2), ("dm", 3), ("sd", 5), ("d", 4),
         ("feria", 7), ("s", 6), ("v", 6))

OCTAVES = (("privil I ord", 1), ("privil 2 ord", 2), ("privil 3 ord", 3),
           ("Communi", 4), ("communi", 4), ("simplici", 5))

# octave days and days within an octave do not name it in `rank_verbose`
IN_OCTAVE = re.compile(r"8_|8Easter|8Pent|WhitSaturday|Ember_Pent|p_Ascension"
                       r"|S_8_|.*in_8_|D_Epiphany|D_HolyFamily|SNameJesu_8")


def rite(key, feast):
    label = feast["rank_verbose"]
    # a weekday labelled s is still a feria
    if re.match(r"(de_|AshWed|Ember_(?!Pent)).*", key) and re.match(r"s\b", label):
        return 7
    return next(n for word, n in RITES if re.match(word + r"\b", label))


def wrong(position, expected):
    """Every feast whose digit differs: {id: (found, expected)}."""
    found = {k: (f["nobility"][position], expected(k, f))
             for k, f in FEASTS.items()}
    return {k: v for k, v in found.items() if v[1] is not None and v[0] != v[1]}


def test_rite_digit_matches_rank_verbose():
    assert wrong(0, rite) == {}


def test_rest_digit_matches_festa_feriata():
    # "Dominicae omnes" also; D_StThomas and D_StSylvester are not Sundays
    sunday = re.compile(r"D_(?!StThomas|StSylvester)|.*gesima$|Easter$"
                        r"|WhitSunday|Pentecost$|Trinity")
    assert wrong(1, lambda k, f: 1 if k in FERIATA or sunday.match(k) else 2) == {}


def test_octave_digit_matches_rank_verbose():
    def expected(k, f):
        if IN_OCTAVE.match(k):
            return None
        return next((n for word, n in OCTAVES if word in f["rank_verbose"]), 6)

    assert wrong(2, expected) == {}


def test_primary_or_secondary_matches_tabellae():
    assert wrong(4, lambda k, f: 2 if k in SECONDARY
                 else 3 if NEITHER.match(k) else 1) == {}


@pytest.mark.parametrize("key, person", [
    ("omniumsanctorum", 13),  # no one person (a judgement call)
    ("lady_saturday", 2),
    ("8_Epiphany", 1), ("in_8_Ascension_1", 1), ("2_in_8_CorpusChristi", 1),
    ("8_Epiph_f2", 1), ("2_in_8_StJoseph", 4),
])
def test_person_digit_follows_the_title(key, person):
    assert FEASTS[key]["nobility"][3] == person
