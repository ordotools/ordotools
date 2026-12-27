---
name: Ordotools
description: The working pages of the traditional Roman Ordo generator, set like a rubricated pre-1955 Missal.
colors:
  vellum: "#f7f3ea"
  page: "#fffdf8"
  ink: "#1c1814"
  ink-soft: "#6b6255"
  hairline: "#e3d9c6"
  rubric: "#a3172a"
  rubric-wash: "#f6e3e3"
  gilt: "#a8822a"
  gilt-deep: "#7a5c14"
  vellum-night: "#15120f"
  page-night: "#1d1915"
  ink-night: "#ece5d6"
  ink-soft-night: "#a69d8c"
  hairline-night: "#352e25"
  rubric-night: "#e46a74"
  rubric-wash-night: "#3a1c1f"
  gilt-night: "#d4ad55"
  vestment-white: "#fbf8f0"
  vestment-red: "#b3192b"
  vestment-green: "#2f6b3f"
  vestment-violet: "#5b3a86"
  vestment-rose: "#d48aa3"
  vestment-black: "#1a1715"
  vestment-edge: "#cdbfa3"
  state-good: "#2f6b4f"
  state-error: "#b3261e"
  selection: "#2a6fd6"
  edited-mark: "#c99a2e"
  sheet-paper: "#ffffff"
  sheet-red: "#ff0000"
  sheet-green: "#008000"
  sheet-blue: "#004d7f"
  sheet-black: "#000000"
  sheet-rose: "#d56480"
  sheet-grey: "#333333"
  sheet-fast: "#fcbdfd"
typography:
  blackletter:
    fontFamily: "UnifrakturMaguntia, EB Garamond, Georgia, serif"
    fontSize: "2.3rem"
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: "0.01em"
  headline:
    fontFamily: "EB Garamond, Garamond, Georgia, Times New Roman, serif"
    fontSize: "1.6rem"
    fontWeight: 500
    lineHeight: 1.2
  title:
    fontFamily: "EB Garamond, Garamond, Georgia, Times New Roman, serif"
    fontSize: "1.1rem"
    fontWeight: 500
    lineHeight: 1.2
  prose:
    fontFamily: "EB Garamond, Garamond, Georgia, Times New Roman, serif"
    fontSize: "1.05rem"
    fontWeight: 400
    lineHeight: 1.6
  body:
    fontFamily: "IBM Plex Sans, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "IBM Plex Sans, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.74rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0.09em"
  typeset:
    fontFamily: "IM Fell English, IM Fell English SC, EB Garamond, Georgia, serif"
    fontSize: "1.06rem"
    fontWeight: 400
    lineHeight: 1.5
  code:
    fontFamily: "IBM Plex Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "0.86rem"
    fontWeight: 400
    lineHeight: 1.55
  sheet-body:
    fontFamily: "Didot, Bodoni 72, Bodoni Moda, Libre Bodoni, Georgia, Times New Roman, serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.2
  sheet-title:
    fontFamily: "Throhand Ink, IM Fell English, Cormorant Garamond, Georgia, serif"
    fontSize: "30px"
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: "0.08em"
rounded:
  hair: "2px"
  sm: "4px"
  md: "6px"
  lg: "10px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "40px"
  page-gutter: "16px"
components:
  button:
    backgroundColor: "{colors.page}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "5px 10px"
  button-primary:
    backgroundColor: "{colors.rubric}"
    textColor: "{colors.page}"
    rounded: "{rounded.sm}"
    padding: "5px 10px"
  tab:
    textColor: "{colors.ink-soft}"
    typography: "{typography.body}"
    padding: "0 12px"
  tab-selected:
    textColor: "{colors.ink}"
  input:
    backgroundColor: "{colors.vellum}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "6px 8px"
  eyebrow:
    textColor: "{colors.rubric}"
    typography: "{typography.label}"
  callout:
    backgroundColor: "{colors.page}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "16px"
  status-pill:
    backgroundColor: "{colors.page}"
    textColor: "{colors.state-good}"
    rounded: "{rounded.pill}"
    padding: "3px 10px"
  sheet-day:
    backgroundColor: "{colors.sheet-paper}"
    textColor: "{colors.sheet-black}"
    typography: "{typography.sheet-body}"
    rounded: "0"
---

# Design System: Ordotools

Applies to every page under `web/`: the start page, the Master IDE (`web/ide/`), the Project Dashboard (`web/dashboard/`) and the Seminary Calendar Builder (`web/builder/`). The Python engine has no interface of its own. Where a page's CSS differs from this file, this file is the target and the page converges to it (see *Converging*).

## Overview

**Creative North Star: "The Rubricated Missal"**

The pages read like a Roman Missal printed before 1955. Black carries the text, red carries the rubrics: what to do, where you are, what matters now. Gilt is kept for ornament, and the page is warm vellum, never cold white. The liturgy is the subject, so its own vocabulary is the decoration: the six vestment colours, Latin headings, the cross pattée (✠), the IHS emblem and ribbon markers. Nothing is ornament for its own sake.

**The Atelier layer (chosen by Daniel, 22 December 2026).** Under the paper lies a faint engraving: an IHS sunburst drawn as guilloché, like the plate of a sacristy certificate. The tools float over it as glass, so the engraving shows through them, softened. The work itself (the calendar sheet, the IDE's reading pages) stays paper. Motion is calm and material: tools unveil like a veil lifted from an altar, and views change by a fine sand dissolve. The aim is a page that rests the eyes: lower contrast at the edges, full contrast where the reading is.

These are tools people work in, so the Missal shows in the paper, the red and the type, while the controls stay familiar. Buttons look like buttons, tabs like tabs, and forms behave as browsers expect. The Missal frames the work; it never makes a control harder to recognise.

The one exception is the seminary calendar sheet in the builder. It reproduces the seminary's own printed calendars, inks included, and follows its own rules (see *The Sheet Is the Seminary's* rule).

**Key Characteristics:**
- Warm vellum ground (`--vellum`) with a lighter page (`--page`) for panels and cards
- One red, the rubric (`--rubric`), for headings' markers, the active state and primary actions
- Gilt (`--gilt`) for ornament only; text that must be read in gold uses `--gilt-deep`
- Blackletter for page titles and the brand, Garamond for reading, a plain sans for controls and data
- Liturgical colours appear as data (a day's vestment), never as decoration
- A matching night version of every colour, chosen by the system setting

## Colors

A rubricated page: warm paper, near-black ink, one liturgical red, a little gold.

### Primary
- **Missal Rubric** (`--rubric`, #a3172a; night #e46a74): eyebrows and section markers, the selected tab's underline, primary buttons, links, the double rule under the top bar. 7.6:1 on `--page`.
- **Rubric Wash** (`--rubric-soft`, #f6e3e3; night #3a1c1f): the background of a highlighted line or note, and of changed lines.

### Neutral
- **Vellum** (`--vellum`, #f7f3ea; night #15120f): the page background.
- **Page** (`--page`, #fffdf8; night #1d1915): panels, cards, code, the top bar.
- **Lamp-black Ink** (`--ink`, #1c1814; night #ece5d6): all body text (15.9:1 on vellum).
- **Faded Ink** (`--ink-2`, #6b6255; night #a69d8c): secondary text, captions, inactive tabs (5.4:1 on vellum).
- **Hairline** (`--hair`, #e3d9c6; night #352e25): borders and rules.

### Tertiary
- **Gilt** (`--gilt`, #a8822a; night #d4ad55): fleurons, the emblem, ornament rules and the edited-day corner. 3.5:1 on page: never for text.
- **Deep Gilt** (`--gilt-deep`, #7a5c14): gold-toned text and tags (6.1:1 on page).

### Liturgical colours (data)
`--lc-white` #fbf8f0, `--lc-red` #b3192b, `--lc-green` #2f6b3f, `--lc-violet` #5b3a86, `--lc-rose` #d48aa3, `--lc-black` #1a1715, each drawn with an `--lc-edge` (#cdbfa3) outline so white and black stay visible. Used for vestment swatches, ribbons and a day's colour.

### State
- **Good** (#2f6b4f) and **Error** (#b3261e) for check results, accuracy and failures, always with a word or icon beside the colour.
- **Selection** (#2a6fd6, with a 14% wash): the builder's selected days and every focus ring in the builder. Interaction only; it never prints.

### The calendar sheet (builder only)
The sheet is printed on white paper (#ffffff) in the inks read from the seminary's own PDFs (D8 in `web/builder/DUBIA.md`): red #ff0000, green #008000, blue #004d7f, black #000000, rose #d56480, grey #333333, and the fast-day fill #fcbdfd. Period bands keep their colours from `web/builder/config.json`.

### Named Rules
**The One Rubric Rule.** There is one red, `--rubric` #a3172a. A second red on a page is a bug, except the vestment red, which is data, and the sheet's inks.

**The Gilt Is Not Text Rule.** `--gilt` decorates. Anything a person must read in gold uses `--gilt-deep`.

**The Colour Is Not the Message Rule.** A state (passed, failed, edited, fasting) is never shown by colour alone: it also has a word, an icon or a mark.

## Typography

Fonts: UnifrakturMaguntia (titles), EB Garamond (reading), IBM Plex Sans (controls and data), IBM Plex Mono (code); IM Fell English for the typeset book only.

**Blackletter:** UnifrakturMaguntia, for the brand and page titles only ("Ordotools", "History of changes").
**Serif:** EB Garamond, for headings, prose and anything read as text (documentation, notes, the glossary).
**Sans:** IBM Plex Sans, for controls, labels, tables, numbers and status.
**Mono:** IBM Plex Mono, for code, paths, commit hashes and rank codes.
**Fell:** IM Fell English (and its small capitals), for the typeset documentation only: the Document and PDF tabs, which are laid out as a printed book.

### Hierarchy
- **Blackletter** (400, 2.3rem, 1.2): one per page, the title; letter-spacing .01em.
- **Headline** (EB Garamond 500, 1.6rem, 1.2): section headings, under a rubric eyebrow.
- **Title** (EB Garamond 500, 1.1rem, 1.2): panel and card titles.
- **Prose** (EB Garamond 400, about 1.05rem, 1.6): reading text, at most 68ch wide.
- **Body** (Plex Sans 400, 15px, 1.55): interface text, the default.
- **Label** (Plex Sans 600, .74rem, uppercase, tracking .09em): eyebrows ("✠ STRUCTURE"), column heads.
- **Code** (Plex Mono, .86rem): code views and inline code.

Each web font has a metric-matched fallback (`web/shared/font-fallbacks.css`: EB Garamond on Times New Roman, IBM Plex Sans on Arial), so text does not move when the font arrives. A new web font gets one too.

### Named Rules
**The Three Voices Rule.** Blackletter names, Garamond reads, Plex works. A button, tab, input or number is never set in Garamond, Fell or blackletter. Fell belongs to the typeset book alone.

**The 14 Pixel Floor.** No running text below 14px. Labels may go to .74rem only in uppercase with tracking.

## Layout

Pages centre a column of at most 1080px (`.wrap`) with 16px side gutters (more where the safe area asks), 40px above and 64px below. Work views (code with notes, the builder's sheet and panel) use the full width, up to 1500px. Spacing steps are 4, 8, 16, 24 and 40px.

Breakpoints are structural, not fluid: at 900px work views stack (code, then notes; sheet, then panel), and at 560px ribbons and ornaments shrink. Text sizes are fixed rem values; nothing scales with the viewport.

The top bar is sticky, made of glass (see *Elevation & Depth*), and closed by a double rule in rubric (3px double, 55% rubric). Content scrolls under it and shows through, blurred.

## Elevation & Depth

The work is flat paper: depth comes from the vellum-to-page step and hairlines. The tools float above it as glass.

**Three layers, back to front:**
1. **The engraving** (`web/shared/atelier.js`): an IHS sunburst guilloché fixed behind the page, drawn as SVG line work in `--gilt` at 5–7% opacity (night: 8%), on screen only. It never moves: no rotation, drift or parallax (a moving full-page background tires the eyes).
2. **The paper**: the calendar sheet, the IDE's documents, cards. Opaque, unchanged.
3. **The glass** (`.atl-glass`): the top bars, the builder's edit panel, menus, the Go to palette, the dock, dialogs and the selection bar. Fill `--page` at 72% (night 70%), `backdrop-filter: blur(18px) saturate(1.5)`, a 1px light top edge (light catching the material), a hairline border and a soft lift `0 10px 30px rgba(60,40,10,.10)`. Bigger surfaces read as thicker: the panel and palette blur 24px, menus 16px. A faint highlight follows the pointer across a glass surface (devices with hover only).

**Shadow vocabulary** (overlays only):
- `0 12px 32px rgba(0,0,0,.2)`: menus, popovers, dialogs, the note editor.
- `0 2px 10px rgba(0,0,0,.18)`: toasts.
- The title page's framed panel: an inset double rubric rule (`inset 0 0 0 17.2px var(--rubric)` between page-coloured bands), the one decorative depth on the site.

**The Paper Has No Shadow Rule.** Cards, panels and sections of the work never cast a shadow; only glass that floats over the page does.

**The Glass Is for Tools Rule.** Glass is only for chrome that floats over the work: bars, panels, menus, palettes, docks, dialogs. Never for the calendar sheet, documents, code, tables or cards, and never glass on glass (a menu over the panel is solid `--page`). Text on glass is Plex Sans at weight 500 or more and must pass WCAG AA against the lightest thing that can show through it. `prefers-reduced-transparency` and `prefers-contrast: more` make every glass surface solid `--page` with a `--hair` border; print shows none of it.

## Shapes

Gentle, small radii: 2px for marks and tags, 4px for buttons and inputs, 6px for panels and menus, 10px for large cards, a full pill for status chips. Glass tools are a little softer, like polished glass: 10px for menus, the selection bar and the module popover, 12px for the edit panel, 14px for dialogs and the Go to palette; bars that span the page stay square. The title page is square-cornered and framed by double rules, like a printed page. The calendar sheet has no radius at all: it is a printed grid with black rules.

## Components

**Buttons.** Quiet, with the rubric for the one primary action. Plex Sans .8rem, 5px 10px, 1px `--hair` border, 4px radius, on `--page`. Primary: `--rubric` fill, `--page` text, 600. Disabled: 45% opacity. Focus: a 2px `--rubric` outline at 2px offset (in the builder, `--sel` blue). One primary button per view.

**Tabs.** Plain words with an underline. Plex Sans 600 .9rem in `--ink-2`; selected: `--ink` with a 2px `--rubric` bottom border; file tabs close with ×. Arrow keys move between tabs.

**Inputs.** Plex Sans .86rem on `--vellum`, 1px `--hair`, 4px radius, 6px 8px. Labels sit above in `--ink-2`.

**Eyebrows and section openings.** A Label in `--rubric` led by ✠, above a Garamond headline and a thin rubric rule.

**Callouts.** `--page` with a `--hair` border, 6px radius, 16px padding. Status shown by a left rule in a state colour plus words.

**Status pill.** Pill-shaped, `--page`, a coloured dot and a word ("Live"), in the top bar.

**Ribbons and colour key (signature).** Vestment-colour ribbons hanging from the top edge of the title panel, and the *Colores liturgici* key in italic Garamond with outlined dots.

**Calendar sheet (signature, builder).** Seven columns Dominica to Sabbatum under a spaced title, 1px black rules, a strip under each week, the day number top left, icons and stars top right, the class count bottom right. The month title is spaced capitals in the title font (30px). Feast names in the sheet inks by rank, commemorations in italic, fast days filled `--fast`. The edited-day corner is gilt and never prints.

**Builder tools.** The toolbar, menus and edit panel take the Missal look: `--vellum` ground, `--page` panels, `--rubric` accents, Plex Sans controls. The sheet keeps its own inks and fonts.

## Motion

Motion follows `.agents/ui-motion.yml` (Preset A with M6, T4, L2, E3, plus D5 limited to the glass tools, chosen 22 December 2026).

- **Unveil (toolkit).** On first load the top bar's tools, and the edit panel whenever it opens, are revealed top-down by a lifting veil: `clip-path: inset(0 0 100% 0 round r)` to `inset(0 round r)`, with the glass materialising (blur 0 → full) and the controls following 30ms apart, 420ms, `cubic-bezier(.22,1,.36,1)`. Closing reverses in 200ms. Opened from the keyboard: instant.
- **Sand dissolve (views).** Changing view (Month, List, Year), month by a click, or IDE tab: the new view appears grain by grain through a fine noise mask that fills over 460ms (9 steps), while the old one settles 4px and fades. A keyboard or repeated action (arrow keys, Page Up/Down) changes at once.
- **Feedback (`web/shared/feedback.css`, `feedback.js`).** Every button sinks to 97% while pressed (60ms down, 140ms back) and its colours answer in 120ms. A finished copy ticks inside its own button. The mark under a chosen tab slides from the last one in 200ms, and the code view's note band glides in 180ms; both move by transform only.
- **Real steps.** Run check lists the steps Python reports, never invented ones.
- **Timing.** Repeated controls stay at 120–200ms; only these two page-level moments may take up to 500ms.
- **Reduced motion.** No unveil, no sand: views cross-fade in 150ms. The engraving and glass stay (they do not move).

## Do's and Don'ts

### Do:
- **Do** take every colour from the tokens above (`--vellum`, `--page`, `--ink`, `--ink-2`, `--hair`, `--rubric`, `--gilt`, `--lc-*`) and give each a night value.
- **Do** keep reading text in EB Garamond at 68ch at most, and controls in IBM Plex Sans.
- **Do** mark state with words or icons as well as colour.
- **Do** keep the sheet faithful to the seminary's printed calendars: inks, fast fill, layout and the fonts chosen in the builder.
- **Do** use Latin where the liturgy does (headings, weekday names, *De ea*), with the English beside it where a reader needs it.

### Don't:
- **Don't** add a second red, or use the vestment colours as decoration.
- **Don't** set gold text in `--gilt` (#a8822a); use `--gilt-deep`.
- **Don't** use blackletter or Garamond for buttons, tabs, inputs or numbers.
- **Don't** give cards or content panels shadows, gradients or glows; glass tools take the one glass lift above.
- **Don't** animate the engraving, or add glass to the work itself.
- **Don't** print interaction marks: selection, focus and the edited corner stay on screen.
- **Don't** apply the site palette or fonts to the calendar sheet.

### Named Rules
**The Sheet Is the Seminary's Rule.** Inside the calendar sheet, the seminary's PDFs decide: their inks, their fast fill, their layout, the builder's chosen fonts. Everywhere else, this file decides. The price is known and accepted: the sheet red is 4.0:1 on white and 2.6:1 on the fast fill, below WCAG AA on screen; the List view and the day's aria-label carry the same facts in readable form.

## Calendar designs (builder)

The seminary's sheet is the default and keeps its own rule above. Nine designs can be chosen instead (Style tab, Design; `web/builder/designs.js` and `designs.css`; added 26 and 27 December 2026). The choice is saved with the edits, so everyone sees and prints the same one, and Undo takes it back. A font chosen under Fonts, and any date box style, wins over the design.

| Design | Ground | Fast day | Inks | Lowest contrast |
|---|---|---|---|---|
| Antiphonale | `#fffefa` | `#f4e6e4` | `#1d1a17`, `#b01e23`, `#57504a`, `#6a625a` | 4.92 |
| Altar card | `#fffefb` | `#f3ece0` | `#23201c`, `#8e1b2c`, `#7a5c14`, `#57504a`, `#6a625a` | 5.09 |
| Cloister | `#ffffff` | `#ececea` | `#1a1a18`, `#55534e`, `#64625d` | 5.15 |
| Orphrey | `#ffffff` | `#f0ebf1` | `#20242c`, `#a3261a`, `#7a5c14`, `#50545c`, `#62656c` | 4.96 |
| Missal | `#fffdf8` | `#f1e4e6` | `#1c1814`, `#a3172a`, `#4f463d` | 6.26 |
| Victorian almanack | `#f3ead7` | `#e6d3d3` | `#2a1e17`, `#6e1423`, `#1e4a3a`, `#4b3a2f` | 6.98 |
| Kalendarium | `#fffdf8` | `#f1e4e6` | `#1c1814`, `#a3172a`, `#4f463d` | 6.26 |
| Book of Hours | `#fbf5e6` | `#ebdfe6` | `#241c10`, `#a3261a`, `#1f3f86`, `#6d4f0f`, `#544733` | 5.70 |
| Wall | `#faf6e9` | `#e3dfeb` | `#1b2a49`, `#a3172a`, `#55561f`, `#4d5260` | 5.85 |

- **Antiphonale:** the weekdays under seven notes on a red four-line staff, do clef on the third line. The notes are a plain scale, one step to a day, not a melody. A quarter bar stands between days in place of a box.
- **Altar card:** everything centred, Roman capitals, one gold hairline frame broken by a small cross. The frame is left off on phones, where the month scrolls sideways.
- **Cloister:** one black ink, so it loses nothing on a black and white printer. Rank shows by capitals and small capitals, Sundays by a heavier rule. Period bands keep their colours.
- **Orphrey:** a band of the day's vestment colour over each week, edged in gold, with the Latin key under the month.
- **Missal:** black and red only. Rank shows by capitals, small capitals and red, not by green or blue. Hairlines, no boxes.
- **Victorian almanack:** the Victorian style's palette and type. The brass frame (`#9a7b3c`) is a fill, never text.
- **Kalendarium:** one day to a line, with the dominical letter, the Roman date and the weekday, as in the old Missal and Breviary. In a leap year *vj Kal.* and the letter *f* serve both 24 and 25 February.
- **Book of Hours:** an illuminated page: a painted initial, a flowering vine round the sheet, Latin month and weekday names. The number tile carries the vestment colour of the day, with a key in Latin under the month (tile contrast at least 6.12). The vine and initial are original drawings (`hours-border.js`, `hours-initial.svg`), not copied from any manuscript. The vine is inline vector, because browsers print a repeating `border-image` as a coarse bitmap. On a phone only the top vine shows.
- **Wall:** Navy / Olive / Ivory, for reading across a room.
- In print the paper is the ground: only fast days, period bands and the Wall heading are filled. Every design prints a month on one 11 × 17 in page and fills it to a 0.25 in margin: the weeks share the height the title leaves, whether there are four, five or six.

## Converging

The pages were built before this file. Brought into line on 22 December 2026:

- Dashboard and start page: vellum, page and ink neutrals, one `--rubric` #a3172a (night #e46a74), the heraldic tokens of the dashboard emblem renamed to `--rubric`, `--gilt`, `--gilt-deep`, `--hair`, `--ink-2`, and IBM Plex Sans, IBM Plex Mono and EB Garamond with blackletter titles.
- Builder tools: vellum, page and rubric, IBM Plex Sans, a blackletter title and the double rubric rule under the top bar. The sheet is unchanged.
- IDE: the History tab's gold tag in `--gilt-deep`; the Push box text in Body at 14px.

Still to converge:

| Page | Now | Target |
| --- | --- | --- |
| IDE | notes and captions in `.small` at .78rem | 14px (The 14 Pixel Floor), checking the layouts that use it |
