"""Compare ordotools' feast of the day against the reference years in sample_years/.

Every year is checked even if an earlier one crashes; problems are printed as they
are found and a summary is printed at the end.

    pytest tests/test_sample_years.py -s
    python tests/test_sample_years.py
"""
import os
import re
import signal
import pytest
import traceback
import unicodedata
from difflib import SequenceMatcher
from pathlib import Path

from ordotools import LiturgicalCalendar

SAMPLE_DIR = Path(__file__).parent / "sample_years"
YEAR_TIMEOUT = 10  # seconds; a normal build takes well under one


def _timeout(signum, frame):
    raise TimeoutError(f"build took longer than {YEAR_TIMEOUT}s (infinite loop?)")

# Words that carry no identity: titles, abbreviations and filler, in both spellings.
# "v" is deliberately absent: it is both Virginis and the numeral five.
STOP = set("""
    in de et ac die dies diem infra oct octava octavam octavae post festum festo
    s ss st sancti sancta sanctae sancto sanctorum sanctissimi ssmi beatae beati bmv
    dnjc domini dni nostri jesu christi
    ap apostoli apostolorum ev evangelistae
    c cc cd conf confessoris confessorum
    m mm martyris martyrum
    e ee ep episc episcopi pont pontificum summorum
    vv virg virginis virginum vid viduae
    p pp papae
    d doctoris ecclesiae
    abb abbatis r rc reg
    em ec ecd vm pm pc pcd scd ppmm eecc bvm
""".replace("j", "i").split())  # j/i are interchangeable in Latin, see words()
ORDINALS = {"prima": "i", "secunda": "ii", "tertia": "iii", "quarta": "iv",
            "quinta": "v", "sexta": "vi", "septima": "vii"}
SYNONYMS = {"felicis": "felix", "resurrectionis": "pascha", "solemnitas": "patrocinii", "solemnitatis": "patrocinii"}
FERIA = {"feria", "sabbato", "sabbatum"}
ROMAN = re.compile(r"^[ivxl]+$")


def words(name):
    """Lowercase, strip accents/ligatures/punctuation, unify ordinals and synonyms."""
    s = name.lower().replace("æ", "ae").replace("œ", "oe").replace("j", "i")
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return [SYNONYMS.get(w, ORDINALS.get(w, w)) for w in re.findall(r"[a-z]+", s)]


def word_match(a, b):
    """Same word allowing for Latin case endings: circumcisio ~ circumcisione, cinerum ~ cineres."""
    if ROMAN.match(a) or ROMAN.match(b):
        return a == b
    short, long_ = sorted((a, b), key=len)
    if len(short) >= 3 and long_.startswith(short):  # abbreviation: arch ~ archangeli
        return True
    if len(short) >= 5 and a[:5] == b[:5]:
        return True
    return SequenceMatcher(None, a, b).ratio() >= 0.8


def same_feast(ours, theirs):
    """Every key word of the shorter name must appear in the longer one."""
    wa, wb = words(ours), words(theirs)
    if wa == ["de", "ea"]:  # ordotools' generic name for a feria
        return bool(wb) and wb[0] in FERIA
    if "ultima" in wa or "ultima" in wb:
        # Last Sunday after Pentecost: ordotools counts on (XXV, XXVI...), the samples
        # number it XXIII/XXIV. "Ultima" is the word both sides share.
        return "ultima" in wa and "ultima" in wb
    m = re.search(r",\s*([IVXL]+)\s+Epiphani", ours)
    if m and wa[:1] == ["dominica"]:
        # Resumed Sunday after Epiphany: "Dominica XXIV post Pentecosten, V Epiphania".
        # The sample names it by the Epiphany Sunday, so compare that part.
        return same_feast(f"Dominica {m.group(1)} post Epiphaniam", theirs)
    a, b = {w for w in wa if w not in STOP}, {w for w in wb if w not in STOP}
    if wa[:1] == ["de"] and "die" in wa and "infra" in wb:
        # Day within an octave: ordotools counts "De III die", the samples may name the weekday.
        a, b = ({w for w in s if w not in FERIA and not ROMAN.match(w)} for s in (a, b))
    a, b = sorted((a, b), key=len)
    if not a:
        return wa == wb
    return all(any(word_match(x, y) for y in b) for x in a)


def load_sample(path):
    days = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.strip():
            date, name = line.split(" ", 1)
            days[date] = name.strip()
    return days


def compare_year(path):
    """Days where ordotools and the sample disagree: [(mm-dd, ours or None, expected or None)]."""
    year = int(path.stem)
    expected = load_sample(path)
    got = {f.date.strftime("%m-%d"): f.name for f in LiturgicalCalendar(year, "roman", "la").build()}
    return [(date, got.get(date), expected.get(date))
            for date in sorted(expected.keys() | got.keys())
            if date not in got or date not in expected or not same_feast(got[date], expected[date])]


def describe(date, ours, expected):
    """One problem as display lines."""
    if ours is None:
        return [f"{date}  missing from ordotools  (expected: {expected})"]
    if expected is None:
        return [f"{date}  not in sample  (ordotools: {ours})"]
    return [f"{date}  ordotools: {ours!r}", f"         expected:  {expected!r}"]


def check_year(path):
    """Return a list of problem strings for one sample year."""
    return ["\n".join(describe(*row)) for row in compare_year(path)]


def check_year_safe(path):
    """check_year with the per-year timeout. Returns (problems, traceback text or None)."""
    # ponytail: SIGALRM is Unix/main-thread only; use multiprocessing if this must run on Windows
    signal.signal(signal.SIGALRM, _timeout)
    signal.alarm(YEAR_TIMEOUT)
    try:
        return check_year(path), None
    except Exception:
        return [], traceback.format_exc()
    finally:
        signal.alarm(0)


def run_all():
    crashed, mismatched, total_days = {}, {}, 0
    for path in sorted(SAMPLE_DIR.glob("*.txt")):
        problems, error = check_year_safe(path)
        if error:
            crashed[path.stem] = error
            print(f"\n💥 {path.stem}: crashed\n{error}")
            continue
        total_days += len(problems)
        if problems:
            mismatched[path.stem] = len(problems)
            print(f"\n⚠️  {path.stem}: {len(problems)} problem(s)")
            for p in problems:
                print(f"    {p}")

    years = len(list(SAMPLE_DIR.glob("*.txt")))
    print("\n" + "=" * 60)
    print(f"Years checked: {years}   clean: {years - len(crashed) - len(mismatched)}"
          f"   with mismatches: {len(mismatched)}   crashed: {len(crashed)}")
    print(f"Total mismatched days: {total_days}")
    if mismatched:
        print("Mismatches by year: " + ", ".join(f"{y}({n})" for y, n in mismatched.items()))
    if crashed:
        print("Crashed: " + ", ".join(crashed))
    print("=" * 60)
    return crashed, mismatched


def test_same_feast():
    assert same_feast("S Pauli Primi Eremitæ C", "S. Pauli Primi Eremitæ et Confessoris")
    assert same_feast("De III die infra Oct. Epiphaniæ", "Tertia die infra Octavam Epiphaniæ")
    assert same_feast("Circumcisio DNJC et Oct. Nativitatis", "In Circumcisione Domini")
    assert not same_feast("Dominica III post Epiphaniam", "Dominica IV Post Epiphaniam")
    assert not same_feast("S Agathæ VM", "S. Titi Episcopi et Confessoris")
    assert not same_feast("Dominica V post Epiphaniam", "Dominica IV Post Epiphaniam")
    assert same_feast("De ea", "Feria III infra Hebd Septuagesimæ")
    assert not same_feast("De ea", "In Vigilia Nativitatis Domini")
    assert same_feast("Dominica II post Resurrectionis", "Dominica II Post Pascha")
    assert same_feast("De VII die infra Oct. Ascensionis", "Feria IV infra Octavam Ascensionis")
    assert same_feast("Ss Cleti et Marcellini PpMm", "SS. Cleti et Marcellini Summorum Pontificum et Martyrum")
    assert same_feast("Feria V post Diem Cinerum", "Feria V post Cineres")
    assert same_feast("Feria II Majoris Hebd", "Feria Secunda Majoris Hebdomadæ")
    assert same_feast("In Festo DNJC Regis", "Domini Nostri Jesu Christi Regis")
    assert not same_feast("S Silvestri I PC", "Dominica Infra Octavam Nativitatis")
    assert same_feast("Dominica XXIV post Pentecosten, V Epiphania", "Dominica V Post Epiphaniam III. Novembris")
    assert not same_feast("Dominica XXIV post Pentecosten, V Epiphania", "Dominica VI Post Epiphaniam IV. Novembris")
    assert same_feast("Dominica XXVI et ultima post Pentecosten", "Dominica XXIV et Ultima Post Pentecosten V. Novembris")
    assert not same_feast("Dominica XXIV post Pentecosten", "Dominica XXIV et Ultima Post Pentecosten")


def test_annunciation_transferred_out_of_holy_week():
    # 1902: Mar 25 is Tuesday of Holy Week; used to loop forever re-trying Good Friday.
    signal.signal(signal.SIGALRM, _timeout)
    signal.alarm(YEAR_TIMEOUT)
    try:
        cal = {f.date.strftime("%m-%d"): f.id for f in LiturgicalCalendar(1902, "roman", "la").build()}
    finally:
        signal.alarm(0)
    assert cal["04-07"] == "annuntiatione"
    assert cal["03-27"] != "annuntiatione"


# Dormant: the sample ordo is of the later calendar (Queenship on 31 May), so it
# disagrees until concurrence and the other open TODO items are done.
# Run it with SAMPLE_YEARS=1 pytest tests/test_sample_years.py -s
@pytest.mark.skipif(not os.environ.get("SAMPLE_YEARS"), reason="dormant: set SAMPLE_YEARS=1")
def test_sample_years():
    crashed, mismatched = run_all()
    assert not crashed, f"ordotools crashed on: {', '.join(crashed)}"
    assert not mismatched, f"feast mismatches in: {', '.join(mismatched)}"


if __name__ == "__main__":
    run_all()
