from datetime import datetime
import threading

from ordotools.tools.commemorations import seasonal_commemorations, MONTH
from ordotools.tools.feast import Feast, Commemoration
# from ordotools.tools.fasting import friday_abstinence, Fasting
from ordotools.tools.helpers import days, easter, leap_year
from ordotools.tools.rank import commemorate, is_vigil, precedence, rank
from ordotools.tools.rank import transferred_feasts as transfers
from ordotools.tools.temporal import Temporal
from ordotools.tools import trace
from ordotools.tools.repositories.feasts_repo import FeastsRepository
from ordotools.tools.repositories.translations_repo import TranslationsRepository

# DA.4.8: octaves counted from the feast as kept, not from its proper day. No
# calendar has either octave (no data, and find_octave skips temporal ids)
FROM_THE_FEAST = ("SNameJesus", "SNameJesu_8_Ste", "HolyFamily", "D_HolyFamily")


# The transfer queue, the Fidelium list and the decision trace are module
# globals, reset at the start of a build. One build at a time, so threads
# cannot mix them up.
# ponytail: builds are serialised, not parallel; per-build state on the
# instance would allow parallel builds.
_BUILD_LOCK = threading.RLock()


class LiturgicalCalendar:

    def __init__(self, year, diocese="Roman", language="la", country=""):
        self.year = year
        self.diocese = diocese
        self.language = language
        temporal = Temporal(self.year)
        self.temporal_map = temporal.get_temporal_calendar
        # date -> id of the Sunday a feast of the Lord displaces (Trinity, Christ the King)
        self.displaced_sundays = temporal.displaced_sundays
        # date -> [trace.Decision], filled by build()
        self.decisions = {}

    def _hydrate_feast(self, date, feast_data: dict) -> Feast:
        commemorations = []
        if feast_data["commemorations"]:
            for c in feast_data["commemorations"]:
                commemorations.append(Commemoration(
                    id=str(c["id"])
                ))
            feast_data["commemorations"] = commemorations

        return Feast(
            id=str(feast_data['id']),
            date=date,
            rank_numeric=feast_data['rank'][0],
            rank_verbose=feast_data['rank'][1],
            color=feast_data['color'],
            office_type=feast_data['office_type'],
            mass_properties=feast_data['mass_properties'],
            alt_mass_properties=feast_data['alt_mass_properties'],
            nobility=feast_data['nobility'],
            commemorations=feast_data["commemorations"],
            hours={},
            matins={}, lauds={}, prime={}, little_hours={},
            vespers={}, compline={}
        )

    def expand_octaves(self, feast: Feast, perpetual_local: bool = False) -> tuple:
        octave = ()
        # DA.4.8: the octave day of a transferred feast stays on its own day;
        # the days within are counted with it (the paragraph does not say so)
        # ...except the octaves of the Holy Name and the Holy Family, "per octo
        # dies ab ipso Festo computandos", from the day it is kept
        # DA.5.6: a local feast perpetually impeded and re-placed takes its
        # octave with it, "octavo die post celebratum Festum"
        start = feast.date if feast.id in FROM_THE_FEAST or perpetual_local else (
            feast.proper_date or feast.date)
        for i in range(1, 8):
            new_date = start + days(i)
            if new_date <= feast.date:  # no octave before or on the feast
                continue
            nobility = feast.nobility
            if "communi" in feast.rank_verbose:
                # DA.3.3: semidouble on the days within a common octave,
                # greater double on the octave day
                new_rank_n, new_rank_v = (13, "dm") if i == 7 else (18, "sd")
                # DA.2.1 a, b: the octave day has its own rite (3, dm) and is
                # not a day of rest, whatever the feast is. All zeros: unknown
                if i == 7 and any(nobility):
                    nobility = (3, 2, *nobility[2:])
                # DA.3.3: a day within is semidouble (5). DA.2.1(b): the octave
                # counts on the feast and octave day only, "non vero in diebus
                # infra Octavam" (6, none). Not a day of rest, as above
                elif any(nobility):
                    nobility = (5, 2, 6, *nobility[3:])
            else:
                # DA.3.4: a simple octave (of a Double of the II class) is
                # kept on the octave day only, "nil autem fit de eis infra
                # Octavam", under simple rite: rank 20 (TAB.octavae-simplices)
                if i < 7:
                    continue
                new_rank_n, new_rank_v = 20, "s"
                # rite 6 (s), not a day of rest, octave digit 5 (simple)
                if any(nobility):
                    nobility = (6, 2, 5, *nobility[3:])

            new_feast = Feast(
                id=f"{feast.id}_oct_{i}",
                date=new_date,
                rank_numeric=new_rank_n,
                rank_verbose=new_rank_v,
                color=feast.color,
                mass_properties=feast.mass_properties,
                vespers=feast.vespers,
                nobility=nobility,
                office_type=feast.office_type,
                infra_octave_name=feast.infra_octave_name,
                day_in_octave=i,
                commemorations=[]
            )
            octave += (new_feast,)
        return octave

    def octave_omitted(self, date) -> bool:
        """DA.3.5: from 17 December to Christmas, from Ash Wednesday to Low
        Sunday and from the Vigil of Pentecost to Trinity, all inclusive."""
        pentecost = easter(self.year) + days(49)
        return ((date.month == 12 and 17 <= date.day <= 25)
                or easter(self.year) - days(46) <= date <= easter(self.year) + days(7)
                or pentecost - days(1) <= date <= pentecost + days(7))

    def find_octave(self, calendar: list) -> list:
        repo = FeastsRepository()
        temporal_ids = list(self.temporal_map.values())
        calendar_map = {f.date: f for f in calendar}
        for feast in calendar:
            # if it has an octave and is not in the termporal cycle
            if feast.is_octave and feast.id not in temporal_ids:
                # DA.5.6: proper to a nation, diocese or order (not in the
                # Roman Breviary); a universal feast keeps its octave day
                octave_days = self.expand_octaves(
                    feast, feast.perpetual and not repo.in_roman_breviary(feast.id))
                # DA.3.5: nothing is done of an octave outside the Roman
                # Breviary in those seasons
                if not repo.in_roman_breviary(feast.id):
                    octave_days = tuple(d for d in octave_days
                                        if not self.octave_omitted(d.date))
                for oct_day in octave_days:
                    if oct_day.date in calendar_map:
                        winner = rank(oct_day, calendar_map[oct_day.date])
                        calendar_map[oct_day.date] = winner
                    else:
                        calendar_map[oct_day.date] = oct_day
        return sorted(calendar_map.values(), key=lambda x: x.date)

    def _trace_leftovers(self, calendar: list, stored: set) -> None:
        """Record what no rank() decision accounts for."""
        for feast in transfers:  # transferred but never given a day
            moved_from = trace.PENDING.pop(feast.id, None)
            if moved_from:
                trace.record(moved_from, "transfer", "unplaced", None, feast.id,
                             moved_from=moved_from)
        for feast in calendar:
            # rank() ranks a displaced holder's commemorations again, except
            # where no rule displaced it: those vanish, so say so, with no rule
            records = trace.TRACE.get(feast.date, [])
            kept = {str(c.id) for c in feast.commemorations} | {feast.id}
            lost = [d.loser for i, d in enumerate(records)
                    if d.outcome == "commemorated" and d.loser not in kept
                    and not any(x.loser == d.loser and x.outcome in ("omitted", "transferred")
                                for x in records[i + 1:])]
            for cid in dict.fromkeys(lost):
                trace.record(feast.date, "occurrence", "omitted", feast.id, cid)
            done = {d.loser for d in trace.TRACE.get(feast.date, ())
                    if d.outcome == "commemorated"}
            for com in feast.commemorations:
                cid = str(com.id)
                if cid.startswith("999") or cid in done:  # 999xx: Mass orations
                    continue
                # "supplied": it came with the calendar data. Otherwise it was
                # carried here with a transferred office, and no rule says so.
                trace.record(feast.date, "occurrence", "commemorated", feast.id,
                             cid, basis="supplied" if cid in stored else None)

    def octave_day_commemorations(self, calendar: list) -> list:
        """The days within the Christmas and Epiphany octaves are temporal, so
        find_octave() does not make them; when another office keeps the day, the
        day within the octave is commemorated: a privileged octave (DA.7.1,
        DA.7.2 "de die infra Octavam privilegiatam"; RG.7 for the Doubles and
        Semidoubles below the II class). The Holy Family, which keeps the Sunday
        within the Epiphany octave, commemorates the Sunday too (RG.9.3, DA.7.1).
        Which days are commemorated was read from Divinum Officium, not from a
        paragraph that says so (docs/rubrics/crosscheck_do.md)."""
        repo = FeastsRepository()
        epiphany = datetime(self.year, 1, 6)
        try:
            for feast in calendar:
                d = feast.date
                if d.month == 12 and 26 <= d.day <= 31:
                    own = f"8_Chritmas_f{d.day - 24}"
                    others = [own]
                elif feast.id == "HolyFamily":
                    own = f"8_Epiph_f{(d - epiphany).days + 1}"
                    others = (["D_Epiph_1"] if d.weekday() == 6 else []) + [own]  # DA.7.5: Sunday first
                else:
                    continue
                if feast.id == own or feast.id.startswith("8_Chritmas"):
                    continue
                for other in others:
                    data = repo.get_feast(other)
                    if data is None:
                        continue
                    octave_day = self._hydrate_feast(d, data)
                    trace.record(d, "occurrence", "commemorated", feast.id,
                                 octave_day.id, ("DA.7.1",) if other == "D_Epiph_1" else ())
                    commemorate(feast, octave_day)
        finally:
            repo.conn.close()
        return calendar

    def build(self) -> list:
        with _BUILD_LOCK:
            return self._build()

    def _build(self) -> list:
        transfers.clear()
        MONTH.clear()
        trace.reset()
        stored = set()  # commemorations that come with a feast's own data
        repo = FeastsRepository()
        full_calendar_map = {}
        temporal_ids = set(self.temporal_map.values())
        for date, feast_id in self.temporal_map.items():
            data = repo.get_feast(feast_id)
            if data:
                stored.update(str(c["id"]) for c in data["commemorations"] or ())
                full_calendar_map[date] = self._hydrate_feast(date, data)
        # DA.7.1: "In occurrentia fit Commemoratio de Dominica qualibet", also on
        # a primary feast of the Lord of the I class (Trinity, Christ the King)
        for date, sunday_id in self.displaced_sundays.items():
            holder = full_calendar_map[date]
            sunday = self._hydrate_feast(date, repo.get_feast(sunday_id))
            holder.commemorations.append(Commemoration(sunday.id, feast=sunday))
            trace.record(date, "occurrence", "commemorated", holder.id,
                         sunday.id, ("DA.7.1",))

        def cal_merger():
            for date in sorted(full_calendar_map):
                # in a leap year the bissextile day is Feb 24, so the fixed
                # feasts of Feb 24-28 are kept one day later (Matthias on 25th)
                lookup = date
                if leap_year(self.year) and date.month == 2 and date.day >= 24:
                    lookup = date - days(1) if date.day > 24 else None
                sanctoral_data_list = repo.get_feasts_for_date(
                    lookup.month, lookup.day, self.diocese
                ) if lookup else []
                for s_data in sanctoral_data_list:
                    stored.update(str(c["id"]) for c in s_data["commemorations"] or ())
                    s_feast = self._hydrate_feast(date, s_data)
                    # a vigil falling on a Sunday is anticipated to the Saturday
                    if (s_feast.rank_numeric == 19
                            and is_vigil(s_feast)
                            and date.weekday() == 6):
                        s_feast.date = date - days(1)
                    yield [s_feast, s_feast.date]
                if transfers:
                    # offer the oldest pending transfer to this day; rank()
                    # re-queues it if the day impedes it
                    transfers.sort(key=lambda f: (f.rank_numeric, precedence(f)))
                    transferred = transfers.pop(0)
                    transferred.date = date
                    yield [transferred, date]
        for sanctoral, date in cal_merger():
            # print(f"\r[Processing] {date}".ljust(10), end="", flush=True)
            static = full_calendar_map[date]
            winner = rank(dynamic=sanctoral, static=static)
            # DA.5: first moved by a fixed office on its own day (not a Sunday
            # or other temporal office, nor a feast already moved here) is
            # impeded in every year. A fixed temporal office such as Christmas
            # is not counted (no local feast meets one)
            for moved, held in ((sanctoral, static), (static, sanctoral)):
                if (moved.proper_date == date and held.id not in temporal_ids
                        and not held.proper_date):
                    moved.perpetual = True
            if isinstance(winner, list):
                anticipated = winner[1]
                last_feast = next(reversed(full_calendar_map.values()))
                new_last_feast = rank(
                    dynamic=anticipated,
                    static=last_feast
                )
                full_calendar_map[-1] = new_last_feast
                full_calendar_map[date] = winner[0]
            else:
                full_calendar_map[date] = winner
        repo.conn.close()

        calendar_list = sorted(
            full_calendar_map.values(), key=lambda x: x.date
        )
        calendar_list = self.octave_day_commemorations(calendar_list)
        calendar_list = self.find_octave(calendar_list)
        calendar_list = seasonal_commemorations(calendar_list, self.year)
        names = TranslationsRepository().get_translations(self.language)

        self._trace_leftovers(calendar_list, stored)
        self.decisions = {d: list(records) for d, records in trace.TRACE.items()}

        # TODO: add the translations for the commemorations
        for feast in calendar_list:
            if names.get(feast.id):
                feast.name = names[feast.id]
            for com in feast.commemorations:
                # seasonal commemorations carry int ids
                if names.get(str(com.id)):
                    com.name = names[str(com.id)]

        return calendar_list
