"""Each office's `rank_numeric` against the class of docs/rubrics/tabellae.md.

The rank picks the row and the column of the table (docs/rubrics/tables.md and
`_rank()` in ordotools/tools/rank.py), so a feast is in the right cell only if
its rank is in the right class. Classes are listed by id, in the order of the
Tabellae. A known wrong rank whose repair waits for a rule that is not yet
implemented is in EXCEPTIONS, with the rank it has today: fixing it makes the
test fail, so the entry must then be removed.
"""
import re
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]

FEASTS = {
    str(f["id"]): f
    for path in ROOT.glob("data/*/*.yaml")
    for f in yaml.safe_load(path.read_text("utf-8"))["feasts"]
    if f.get("id") is not None and "999" not in str(f["id"])
}

# rank: ids of the class (TAB.*). Anything unlisted here is matched by pattern
# below, or by its `rank_verbose` in `test_the_rest_follow_their_rite`
CLASSES = {
    # TAB.dominicae-i-classis; WhitSunday is the Sunday in Albis
    1: """D_Advent_1 D_Lent_1 D_Lent_2 D_Lent_3 D_Lent_4 D_Palm_6 D_Passion_5
          WhitSunday Easter Pentecost""",
    # TAB.duplicia-i-classis-primaria of the universal Church; Ss. Peter and
    # Paul in Rennes (2100) keeps rank 2 (NOT.13); the Precious Blood is the
    # secondary one, TAB.duplex-i-classis-secundarium
    2: """Christmas Epiphany Ascension Trinity CorpusChristi SacredHeart
          ChristKing conceptioneimmaculata annuntiatione assumptione
          dedicationemichaelisarch nativitatejoannisbaptistae josephisponsi
          StJoseph petripauli omniumsanctorum 2100 pretiosissimisanguinis""",
    # TAB.feriae-privilegiatae, TAB.vigiliae-i-classis, TAB.octavae-i-ordinis:
    # the column "Feria privilegiata, Vigilia I cl. vel dies infra Oct. I ord."
    3: """de_AshWed de_Palm_f2 de_Palm_f3 de_Palm_f4 8Easter_f4 8Easter_f5
          8Easter_f6 WhitSaturday Ember_Pent_4 Ember_Pent_6 Ember_Pent_s
          8Pent_f2 8Pent_f3 8Pent_f5 V_Christmas DV_Christmas V_Pentecost""",
    # TAB.octavae-ii-ordinis: the octave day
    4: "8_CorpusChristi 8_Epiphany",
    # DA.9: Dedication and Title of one's own church, principal Patron
    5: "1400 300 4500 australiapatricii bathpatricii lismorenpatricii "
       "melbournenpatricii rockpatricii",
    # TAB.dominicae-ii-classis
    8: "D_Advent_2 D_Advent_3 D_Advent_4 Septuagesima Sexagesima Quinquagesima",
    # TAB.octavae-ii-ordinis: days within
    9: """2_in_8_CorpusChristi 3_in_8_CorpusChristi 4_in_8_CorpusChristi
          5_in_8_CorpusChristi 6_in_8_CorpusChristi 7_in_8_CorpusChristi
          8_in_8_CorpusChristi 8_Epiph_f2 8_Epiph_f3 8_Epiph_f4 8_Epiph_f5
          8_Epiph_f6 8_Epiph_f7 D_Pent_2""",
    # TAB.duplicia-ii-classis-primaria and -secundaria, and the Circumcision
    # (TAB.duplicia-ii-classis-primaria)
    10: """Circumcision SNameJesus SNameJesu_8_Ste StJohn StStephan StsInnocents
           andreae annaematris bartholomaei dedicationesalvatoris
           inventionecrucis jacobi joachimpatrisbvm laurentii lucae marci
           maternitatebmv matthaei matthiae nativitatebmv philippijacobi
           purificatione sacratissimirosarii septemdolorum simonisjudae
           thomae transfiguratione visitatione immaculaticordis
           mariaevirginisreginae 1700 1800""",
    # TAB.duplicia-majora-primaria, of the Lord
    11: "HolyFamily",
    # NOT.9: the Friday after the Ascension octave is read with the days within
    # a common octave (18); vigils of Epiphany are read as a minor Sunday
    12: "V_Epiphany",
    # TAB.duplicia-majora-primaria and -secundaria: octave days of a III order
    # or common octave (greater doubles, DA.3.3)
    13: "8_Ascension 8_SacredHeart 8_StJoseph",
    # TAB.duplicia-majora-primaria and -secundaria, not of the Lord
    14: """angelorum gabrielisarch raphaelis dedicationemariaenives
           praesentatione decollationejoannisbaptistae petrivincula barnabae
           benedicti dominici francisci ignatii franciscixaverii
           apparitioneimmaculatae SevenSorrows commemorationemontecarmelo
           nominisbmv mbvmercede apparitionemichaelisarch cathedraepetri
           cathedrapetri conversiopauli commemorationepauli
           joannisanteportamlatinam 1600 200""",
    # TAB.octavae-iii-ordinis: days within
    17: """2_in_8_SacredHeart 3_in_8_SacredHeart 4_in_8_SacredHeart
           5_in_8_SacredHeart 6_in_8_SacredHeart 7_in_8_SacredHeart
           8_in_8_SacredHeart 8_Chritmas_f6 S_8_Ascension in_8_Ascension_1
           in_8_Ascension_2 in_8_Ascension_3 in_8_Ascension_4 in_8_Ascension_5
           in_8_Ascension_6 in_8_Ascension_7""",
    # TAB.octavae-communes: days within; NOT.9 for the Friday
    18: """2_in_8_StJoseph 3_in_8_StJoseph 4_in_8_StJoseph 5_in_8_StJoseph
           6_in_8_StJoseph 7_in_8_StJoseph de_Easter_6_f6""",
    # TAB.octavae-simplices: octave day
    20: "8_Stephen 8_John 8_Innocents 8_Innocents_Vig_Epiph",
    21: "lady_saturday",
}
CLASSES = {rank: ids.split() for rank, ids in CLASSES.items()}

# Known wrong, repair deferred: id -> (rank it has, rank of its class, why).
# Every entry is tested to be still wrong.
EXCEPTIONS = {
    "8Easter_f2": (1, 3, "TAB.octavae-i-ordinis: a day within, not a Sunday. "
                   "At 3 it would be a different column, see de_Palm_f5"),
    "8Easter_f3": (1, 3, "as 8Easter_f2"),
    "de_Palm_f5": (1, 3, "TAB.feriae-privilegiatae. At 3 the table cell for a "
                   "day within an octave (DA.3.5, not implemented) is empty and "
                   "the octave day would take the day"),
    "de_Palm_f6": (1, 3, "as de_Palm_f5"),
    "de_Palm_fs": (1, 3, "as de_Palm_f5"),
    "exaltationecrucis": (10, 11, "TAB.duplicia-majora-secundaria: a Greater "
                          "Double of the Lord, `rank_verbose` `d II cl`. At 11 "
                          "the table gives a minor Sunday the office; DA.4.2 "
                          "and NOT.10 keep the feast. Needs that exception"),
    "dedicationesetripauli": (10, 11, "TAB.duplicia-majora-primaria, and a "
                              "Dedication is a feast of the Lord (DA.9.1): as "
                              "exaltationecrucis"),
}

# In the data but never put on a day by `Temporal()`, so they reach no cell: the
# Sunday within the Epiphany octave is always the Holy Family (`HolyFamily`),
# and the Friday after the Ascension is `in_8_Ascension_*`
UNREACHED = ("D_Epiphany", "D_HolyFamily", "p_Ascension_f6")

# Ferias and vigils of the temporal cycle, by pattern: first match wins
PATTERNS = (
    (r"D_Epiph_|D_Pent_|D_UltPent_|D_Easter_|D_Ascension$|D_Christmas", 12),
    (r"de_(Advent|Lent|Passion)_|AshWed_f|Ember_(Advent|Lent|Sept)_"
     r"|Rogation_[13]$", 19),
    (r"de_|Rogation_2$", 23),
)


def rank(key):
    return int(FEASTS[key]["rank_numeric"])


def listed():
    return {i for ids in CLASSES.values() for i in ids}


def test_every_listed_office_exists():
    assert [i for i in listed() if i not in FEASTS] == []


def test_each_class_has_the_rank_of_its_row_and_column():
    wrong = {i: (rank(i), expected)
             for expected, ids in CLASSES.items() for i in ids
             if rank(i) != expected and i not in EXCEPTIONS}
    assert wrong == {}


def test_known_wrong_ranks_are_still_wrong():
    # an entry that is now right must come out, and its cell be checked
    for key, (has, should, _why) in EXCEPTIONS.items():
        assert rank(key) == has != should, key


def test_unreached_offices_are_never_on_a_day():
    from ordotools.tools.temporal import Temporal
    used = {i for year in range(1900, 2101)
            for i in Temporal(year).get_temporal_calendar.values()}
    assert used.isdisjoint(UNREACHED)


def test_the_rest_follow_their_rite():
    """Doubles 15, Semidoubles 16, Simples 22, vigils 19; ferias by pattern.
    A Greater Double or a Double of the I or II class not listed above, or any
    other rank, is unaccounted for and fails here."""
    unplaced = {}
    for key, feast in FEASTS.items():
        if key in listed() or key in EXCEPTIONS or key in UNREACHED:
            continue
        verbose = feast["rank_verbose"]
        expected = next((n for pattern, n in PATTERNS
                         if re.match(pattern, key)), None)
        if expected is not None:
            pass
        elif re.fullmatch(r"d(, mtv)?", verbose):
            expected = 15
        elif re.fullmatch(r"sd(, mtv)?", verbose):
            expected = 16
        elif verbose == "s":
            expected = 22
        elif verbose == "v":
            expected = 19
        if expected != rank(key):
            unplaced[key] = (verbose, rank(key), expected)
    assert unplaced == {}


def test_octave_day_of_the_second_order_is_rank_4():
    assert rank("8_Epiphany") == rank("8_CorpusChristi") == 4


def test_the_principal_patron_of_rennes_is_rank_5():
    # DA.9, the same class as the Dedication and the Title of one's own church
    assert rank("300") == rank("1400") == 5
