# Open questions (dubia) for the seminary calendar builder

The builder is being built ahead of these answers. Each question below has a **provisional
answer** that the code uses today, and says exactly what to change once Daniel gives the
definitive answer. Answered questions move to the table at the end with the date and the
answer, so the history of each decision stays in the branch.

Source of the questions: the "Seminary Calendar Builder: Draft Plan" doc, *Risks, limits and
open questions*.

| Id | Question | Provisional answer in the code | Where to change it |
| --- | --- | --- | --- |
| D1 | Which base calendar: Roman alone, or a diocese or country proper? | Roman calendar, with the holy days of obligation of the 1917 Code (can. 1247). | `config.json` → `calendar.base` (any id in `data/dioceses/`, e.g. `rhendonensis`) and `holy_days`; rebuild with `build_years.py --calendar <id>`. A new seminary proper goes in `data/dioceses/<id>.yaml` (phase 12). |
| D2 | Which ordotools.org view should the grid follow? | The layout of the four seminary PDFs: one month, seven columns Dominica to Sabbatum, a strip under each week. | `builder.css` (grid) once a screenshot or link is given. |
| D3 | Who may edit, and who may see birthdays? | Served by `web/server/server.py`: everyone who opens the page sees the same edits and birthdays, and the server's editors (`ORDO_EDITORS`, default everyone with a name) may change them. Opened any other way: that browser only (and exported files). | `web/server/server.py` settings (`ORDO_EDITORS`, a sign-in proxy); a separate visibility rule for birthdays would go in `builder.js` → storage. |
| D4 | Should the builder be its own page, linked from the dashboard, or a tab inside it? | Its own page, `web/builder/index.html`, linked from the start page `web/index.html`. | `web/index.html`, `web/dashboard/index.html` links. |
| D5 | Does the unboxed fish mean partial abstinence (Ember Wednesdays and Saturdays)? | Yes: Ember Wednesdays and Saturdays get the unboxed fish (partial abstinence); Fridays and full-abstinence days the boxed fish. | `config.json` → `fasting.ember_abstinence`. |
| D6 | What does "mtv" before a rank mean? | Shown exactly as the engine gives it (it comes from `rank_verbose` in `data/dioceses/roman.yaml`, on about 30 feasts such as St Paul the Hermit, St Pius V and St Augustine); no meaning assumed. | Nothing to change unless it should be hidden or expanded: `builder.js` → `rankLabel()`. |
| D7 | Verify the star rule, including Holy Saturday 2023 with two stars. | One star greater double, two stars 2nd class, three stars 1st class (Daniel, 10 Nov 2026), set from the rank and changeable on any day. | `config.json` → `stars`. |
| D8 | One red, one green and one blue for every use, or keep the slight variations found in the PDFs (e.g. olive #4f7a28 on a few 2nd-class feasts)? | One of each: red #ff0000, green #008000, blue #004d7f. The variants are listed in `palette.variants_found`. | `config.json` → `palette.ink`. |
| D9 | Should the builder fill in the weekly priest in the Sunday strip ("Rev. Dñs. …")? | Not filled; a note can be added to any day by hand. | `config.json` → `weekly_priest.enabled` (and a field in the panel). |
| D10 | Which weekdays are class days by default? (Not asked before; the PDFs count class days.) | Monday to Friday, except Sundays, holy days and days inside a vacation, free day, retreat, study-day or exam period. | `config.json` → `class_weekdays.days`. |
| D11 | Which fasting law: the 1917 Code as written, or with a country's indults? (Not asked before; the engine does not mark fasts yet.) | The 1917 Code (can. 1252): fast in Lent, on Ember days and on the vigils of Christmas, Pentecost, the Assumption and All Saints; abstinence on Fridays, Ash Wednesday, the Fridays and Saturdays of Lent and the Ember days. | `config.json` → `fasting`. When the engine's fasting task (R8) lands, the builder takes the engine's marks instead. |

## Answered

| Id | Question | Answer | Date |
| --- | --- | --- | --- |
| A1 | What does the small mitre mean? | A day of fast. | 10 Nov 2026 |
| A2 | Should birthdays be in the printed version? | Yes, printed by default. | 10 Nov 2026 |
| A3 | How is a birthday added and shown? | A closable pop-up with name and year of birth; a cake with the name on the day. | 8 Nov 2026 |
