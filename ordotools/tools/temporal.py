from functools import cached_property
import functools
from ordotools.tools.helpers import (
    day, days, easter, findsunday, last_sunday,
    weekday, weeks
)
from ordotools.tools.helpers import LiturgicalYearMarks



class Temporal:
    """
    Calculates the liturgical calendar structure.
    Returns a map of {datetime: feast_id_string}.
    Decoupled from data fetching.
    """
    _instances = {}

    def __new__(cls, year):
        if year in cls._instances:
            return cls._instances[year]
        instance = super(Temporal, cls).__new__(cls)
        cls._instances[year] = instance
        return instance

    def __init__(self, year):
        if hasattr(self, 'year') and self.year == year:
            return
        self.year = year
        self._easter_date = easter(self.year)
        self._christmas_date = day(year=self.year, month=12, day=25)
        self._epiphany_date = day(self.year, 1, 6)

        self.easter = self._easter_date
        self.septuagesima = self._easter_date - weeks(9)
        self.christmas = self._christmas_date
        self.epiphany = self._epiphany_date
        # Advent IV is the Sunday strictly before Christmas (a Sunday Christmas gives offset 0, so use 7)
        self.lastadvent = self._christmas_date - (findsunday(self._christmas_date) or weeks(1))

    @cached_property
    def advent(self) -> dict:
        """ Advent Season """
        y = {}
        for x in range(4):
            if x == 0 and self.christmas-days(1) == self.lastadvent:
                y |= {self.lastadvent: "DV_Christmas"}
            else:
                advent_sunday = self.lastadvent-weeks(x)
                y |= {advent_sunday: f"D_Advent_{4-x}"}
                for fer in range(2, 8):
                    feria_date = advent_sunday+days(fer-1)
                    if x == 1 and fer in [4, 6, 7]:
                        y |= {
                            feria_date:
                            f"Ember_Advent_{fer if fer != 7 else 's'}"
                        }
                    else:
                        y |= {
                            feria_date:
                            f"de_Advent_{4-x}_f{fer if fer != 7 else 's'}"
                        }
        return y

    @cached_property
    def christmas_time(self) -> dict:
        """ Christmas and the following days to the end of the year. """
        y = {}

        # Pre-calculate dates and store in a list to avoid repeated calculations
        christmas_days = [self.christmas+days(a) for a in range(7)]

        feasts = [
            "Christmas", "StStephan", "StJohn", "StsInnocents",
            "StThomas",  "8_Chritmas_f6", "StSylvester"
        ]

        # FIX: we are missing Christmas Eve

        # The Sunday within the octave: on Dec 29-31 it takes the day over
        # (Thomas / Sylvester are commemorated); on Dec 26-28 the feast of
        # Stephen/John/Innocents wins and the Sunday is "reposita" on Dec 30.
        sunday_in_octave = any(
            weekday(d) == "Sun" for d in christmas_days[4:]
        )
        for x, feast in enumerate(feasts):
            date = christmas_days[x]
            if x >= 4 and weekday(date) == "Sun":
                feast = "D_Christmas"
            elif x == 5 and not sunday_in_octave:
                feast = "D_Christmas_r"
            y |= {date: feast}
            # NOTE: just a little hack, might break
            y |= {self.christmas-days(1): "V_Christmas"}
        return y

    @cached_property
    def start_year(self) -> dict:
        """ Circumcision up to Septuagesima, excluding Epiphany """
        circumcision = day(self.year, 1, 1)

        # Pre-calculate common dates
        january_days = [circumcision+days(i) for i in range(4)]

        y = {
            january_days[0]: "Circumcision",
            january_days[1]: "8_Stephen",
            january_days[2]: "8_John",
            january_days[3]: "8_Innocents",
        }

        circumcision_weekday = weekday(circumcision)
        if (circumcision_weekday == "Sun" or
            circumcision_weekday == "Mon" or
            circumcision_weekday == "Tue"):
            y |= {day(self.year, 1, 2): "SNameJesu_8_Ste"}
        else:
            y |= {circumcision-findsunday(circumcision)+weeks(1): "SNameJesus"}
        return y

    @cached_property
    def epiphany_octave(self) -> dict:
        """ Epiphany and its Sundays """

        # Anticipation of the Vigil of the Epiphany
        # - we have to add this as a commemoration of the Holy Innocents?
        if weekday(self.epiphany-days(1)) == "Sun":
            vigil_epiphany_date = self.epiphany-days(2)
            feast_vigil_epiphany = "8_Innocents_Vig_Epiph"
        else:
            vigil_epiphany_date = self.epiphany-days(1)
            feast_vigil_epiphany = "V_Epiphany"

        y = {
            vigil_epiphany_date: feast_vigil_epiphany,
            self.epiphany: "Epiphany",
            self.epiphany+days(7): "8_Epiphany",
        }

        # Pre-calculate epiphany dates
        epiphany_dates = [self.epiphany+days(x) for x in range(1, 7)]
        octave_counter = 1
        for x in range(6):
            the_date = epiphany_dates[x]
            date_weekday = weekday(the_date)

            if date_weekday != "Sun":
                # if date_weekday == "Sat":
                #     y |= {the_date: "8_Epiph_fs"}
                # else:
                y |= {the_date: f"8_Epiph_f{octave_counter+1}"}
            else:
                y |= {the_date: "D_Epiphany"}

            octave_counter += 1

        return y

    @cached_property
    def post_epiphany(self) -> list:
        """ All of the Sundays and ferias after Epiphany """
        sunday_after_epiphany = self.epiphany-findsunday(self.epiphany)+weeks(1)
        epiphany_plus_one_week = self.epiphany+weeks(1)

        # Function to calculate date with memoization
        @functools.lru_cache(maxsize=128)
        def calc_date(w, f):
            return sunday_after_epiphany+weeks(w)+days(f)

        i = 0
        # TODO: add D_HolyFamily as an option
        if weekday(self.epiphany) == "Sun":
            # no Sunday within the octave: Holy Family is held on the Saturday
            # (Jan 12) and the following Sunday is the Octave Day itself
            y = {self.epiphany+days(6): "HolyFamily"}
        else:
            y = {sunday_after_epiphany: "HolyFamily"}

        while calc_date(i, 0) != self.septuagesima and i+1 < 7:
            sunday_date = calc_date(i, 0)
            if sunday_date != sunday_after_epiphany:
                y |= {sunday_date: f"D_Epiph_{i+1}"}
            elif weekday(self.epiphany) == "Sun":
                pass  # the Octave Day keeps this Sunday

            for j in range(6):
                feria_date = calc_date(i, j+1)
                if feria_date > epiphany_plus_one_week:
                    # y |= {
                    #     feria_date:
                    #     f"de_Epiph_{i+1}_{j+2 if j != 5 else 's'}"
                    # }
                    if j == 5:
                        y |= {feria_date: "lady_saturday"}
                    else:
                        y |= {
                            feria_date:
                            f"de_Epiph_{i+1}_{j+2}"
                        }
            i += 1

        # A Sunday after Epiphany crowded out by Septuagesima is anticipated
        # on the Saturday before it
        if i+1 <= 6:
            y |= {self.septuagesima-days(1): f"D_Epiph_{i+1}"}

        return [y, i+1]

    # TODO: Christ the King is on the last Sunday of October

    @cached_property
    def gesimas(self) -> dict:
        """ Septuagesima to Quinquagesima """
        y = {}
        gesima_names = ["Septuagesima", "Sexagesima", "Quinquagesima"]
        ash_wednesday = self.easter-weeks(6)-days(4)

        for i, gesima_name in enumerate(gesima_names):
            pre_lent_week = self.easter - weeks(9-i)
            y |= {pre_lent_week: gesima_name}

            # Pre-calculate prefix and weekday dates
            prefix = gesima_name[0:4]
            weekday_dates = [pre_lent_week+days(feria+1) for feria in range(6)]

            for feria, date in enumerate(weekday_dates):
                if date >= ash_wednesday:
                    break
                else:
                    # y |= {
                    #     date:
                    #     f"de_{prefix}_f{feria+2 if feria != 5 else 's'}"
                    # }
                    if feria == 5:
                        y |= {date: "lady_saturday"}
                    else:
                        y |= {
                            date:
                            f"de_{prefix}_f{feria+2}"
                        }
        return y

    @cached_property
    def lent(self) -> dict:
        """ All of the Sundays and Ferias of Lent, up to Easter """
        y = {}

        # Pre-calculate common date calculations
        ash_wednesday = self.easter - weeks(6) - days(4)

        # First week (Ash Wednesday and days after)
        ash_week_dates = [ash_wednesday + days(c) for c in range(4)]
        for c, date in enumerate(ash_week_dates):
            if c == 0:
                y[date] = "de_AshWed"
            else:
                y[date] = f"AshWed_f{c+4 if c != 3 else 's'}"

        # Remaining weeks of Lent
        for i in range(1, 7):
            lent_sunday = self.easter - weeks(7-i)

            # Pre-calculate all dates for this week
            week_dates = [lent_sunday + days(j) for j in range(7)]

            for j, date in enumerate(week_dates):
                if i == 1 and j in [3, 5, 6]:
                    y[date] = f"Ember_Lent_{j+1 if j != 6 else 's'}"
                elif i == 5 and j == 5:
                    y[date] = "SevenSorrows"
                else:
                    # Determine season name
                    if i < 5:
                        season = "Lent"
                    elif i == 5:
                        season = "Passion"
                    else:
                        season = "Palm"

                    # Create entry name
                    prefix = "D" if j == 0 else "de"
                    suffix = f"_{i}" if j == 0 else f"_f{j+1 if j != 6 else 's'}"

                    y[date] = f"{prefix}_{season}{suffix}"

        return y

    @cached_property
    def post_easter(self) -> dict:
        """ Easter Week """
        y = {self.easter: "Easter"}

        # Pre-calculate Easter week dates
        easter_weekdays = [self.easter + days(i) for i in range(1, 7)]

        # Monday through Friday
        for i, date in enumerate(easter_weekdays[:-1]):
            y[date] = f"8Easter_f{i+2}"

        # Saturday
        y[easter_weekdays[-1]] = "WhitSaturday"

        return y

    @cached_property
    def paschaltime(self) -> dict:
        """
        From Whit Sunday to Pentecost
        There is probably a better way to implement this,
        but this works for now. Not too easy to debug.
        """
        y = {}
        ascension_counter = 1
        solemnity_counter = 1

        # Pre-calculate common dates
        easter_weeks = [self.easter + weeks(i) for i in range(1, 7)]

        for i in range(1, 7):
            week_index = i - 1  # For accessing pre-calculated weeks

            # Determine Sunday name
            if i == 1:
                the_sunday = "WhitSunday"
            elif i == 6:
                the_sunday = "D_Ascension"
                ascension_counter += 1
            else:
                the_sunday = f"D_Easter_{i}"

            # Add Sunday
            sunday_date = easter_weeks[week_index]
            y[sunday_date] = the_sunday

            # Pre-calculate weekday dates for this week
            weekday_dates = [sunday_date + days(d) for d in range(1, 7)]

            # Process each weekday
            for d, date in enumerate(weekday_dates, 1):  # d starts at 1
                if i == 2 and d >= 3:
                    if d == 3:
                        y[date] = "StJoseph"
                        y[easter_weeks[i] + days(3)] = "8_StJoseph"
                        solemnity_counter += 1
                    else:
                        y[date] = f"{solemnity_counter}_in_8_StJoseph"
                        solemnity_counter += 1
                elif i == 3 and d <= 3:
                    if d == 3:
                        pass  # Skip this date
                    else:
                        y[date] = f"{solemnity_counter}_in_8_StJoseph"
                        solemnity_counter += 1
                elif i == 5:  # the whole week is special
                    # TODO: clean up the Ascension days
                    if d <= 3:  # rogations
                        y[date] = f"Rogation_{d}"
                    elif d == 4:
                        y[date] = "Ascension"
                        ascension_counter += 1
                    elif 4 < d < 6:
                        y[date] = f"in_8_Ascension_{ascension_counter}"
                        ascension_counter += 1
                    elif d == 6:
                        y[date] = f"S_8_Ascension"
                        ascension_counter += 1
                elif i == 6 and d < 5:
                    if d == 4:
                        y[date] = "8_Ascension"
                    else:
                        y[date] = f"in_8_Ascension_{ascension_counter}"
                    ascension_counter += 1
                elif i == 6 and d == 6:
                    y[date] = "V_Pentecost"
                else:
                    # y[date] = f"de_Easter_{i}_f{d+1 if d != 6 else 's'}"
                    if d == 6:
                        y[date] = "lady_saturday"
                    else:
                        y[date] = f"de_Easter_{i}_f{d+1}"

            solemnity_counter += 1 if solemnity_counter > 1 else 0

        return y

    @cached_property
    def pentecost(self) -> dict:
        """
        All of the days after Pentecost, including the feasts
        and octaves of Corpus Christi and the Sacred Heart.
        """
        pentecost_date = self.easter + weeks(7)
        last_pent = self.lastadvent - weeks(4)
        y = {pentecost_date: 'Pentecost'}
        self.displaced_sundays = {}

        # Pre-calculate pentecost week dates
        pentecost_weekdays = [pentecost_date + days(fer-1) for fer in range(2, 8)]

        # Process pentecost week
        for i, (fer, date) in enumerate(zip(range(2, 8), pentecost_weekdays)):
            if fer in [4, 6, 7]:
                y[date] = f"Ember_Pent_{fer if fer != 7 else 's'}"
            else:
                y[date] = f"8Pent_f{fer if fer != 7 else 's'}"

        # Process remaining Sundays after Pentecost
        x = 1
        # September Ember days: the Wednesday after the Exaltation of the Cross
        # (Sept 14), with the Friday and Saturday following
        sept_14 = day(self.year, 9, 14)
        ember_wed = sept_14 + days((2 - sept_14.weekday()) % 7 or 7)
        ember_sept = {ember_wed: 3, ember_wed+days(2): 5, ember_wed+days(3): 6}
        corpuschristi_count = 1
        sacredheart_count = 1

        # The last Sunday is always the 24th after Pentecost; any Sundays beyond
        # that are filled by the *last* Sundays after Epiphany (VI, then V, ...)
        # on the Sundays just before it.
        extras = max(0, (last_pent - pentecost_date).days // 7 - 24)
        resumed = {last_pent - weeks(extras-k): 7-extras+k for k in range(extras)}

        while pentecost_date + weeks(x) != last_pent + weeks(1):  # i.e., until Advent 1
            sunday_date = pentecost_date + weeks(x)
            chK = ""

            # Determine Sunday name
            is_last_sunday_october = (last_sunday(sunday_date) is True and
                                      sunday_date.strftime("%B") == "October")

            if is_last_sunday_october:
                chK = "ChristKing"
                sunday = f'Pent_{x}'
                # the Sunday this feast displaces (DA.7.1 commemorates it)
                shown = (f'Epiph_{resumed[sunday_date]}_{x}'
                         if sunday_date in resumed else sunday)
                self.displaced_sundays[sunday_date] = f"D_{shown}"
            elif sunday_date == last_pent:
                sunday = f"UltPent_{x}"  # TODO: if the final 23rd, 24th anti.
            elif sunday_date in resumed:
                sunday = f'Epiph_{resumed[sunday_date]}_{x}'
            else:
                sunday = f'Pent_{x}'

            # Pre-calculate weekday dates
            week_dates = [sunday_date + days(d) for d in range(7)]

            # Process each day of the week
            for d, date in enumerate(week_dates):
                if x == 1 and d == 0:
                    y[date] = "Trinity"
                    self.displaced_sundays[date] = "D_Pent_1"  # DA.7.1
                elif x == 1 and d >= 4:
                    if d > 4:
                        y[date] = f"{corpuschristi_count}_in_8_CorpusChristi"
                    else:
                        y[date] = "CorpusChristi"
                    corpuschristi_count += 1
                elif x == 2 and 0 < d <= 4:
                    if d < 4:
                        y[date] = f"{corpuschristi_count+1}_in_8_CorpusChristi"
                    else:
                        y[date] = "8_CorpusChristi"
                    corpuschristi_count += 1
                elif x == 2 and d >= 5:
                    if d > 5:
                        y[date] = f"{sacredheart_count}_in_8_SacredHeart"
                    else:
                        y[date] = "SacredHeart"
                    sacredheart_count += 1
                elif x == 3 and 0 < d <= 5:
                    if d < 5:
                        y[date] = f"{sacredheart_count+1}_in_8_SacredHeart"
                    else:
                        y[date] = "8_SacredHeart"
                    sacredheart_count += 1
                elif ember_sept.get(date) == d:
                    y[date] = f"Ember_Sept_{d+1 if d != 6 else 's'}"
                elif chK != "" and d == 0:
                    y[date] = "ChristKing"
                    chK = ""
                else:
                    prefix = "de" if d != 0 else "D"
                    suffix = f"_f{d+1 if d != 6 else 's'}" if d != 0 else ""
                    if d == 6:
                        y[date] = "lady_saturday"
                    else:
                        y[date] = f"{prefix}_{sunday}{suffix}"

            x += 1

        # With only 23 Sundays the missing XXIII is anticipated on the Saturday
        # before the last one
        if x - 1 == 23:
            y[last_pent - days(1)] = "D_Pent_23"

        return y

    @cached_property
    def get_temporal_calendar(self) -> dict:
        """
        Returns a dictionary of the entire temporal cycle: {date: feast_id}
        """
        y = {}
        y.update(self.advent)
        y.update(self.christmas_time)
        y.update(self.start_year)
        y.update(self.epiphany_octave)
        y.update(self.post_epiphany[0])
        y.update(self.gesimas)
        y.update(self.lent)
        y.update(self.paschaltime)
        y.update(self.post_easter)
        y.update(self.pentecost)

        # Ensure ID values are strings for the new DB schema
        return {k: str(v) for k, v in sorted(y.items())}
