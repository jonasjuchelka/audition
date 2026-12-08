# Audition brand guide

Audition borrows its look from film casting. Every audition is a **take**. The report is the **slate**, the board that names a take. The red **tally light** means recording. The brand blue is **chroma-key blue**, the color a film set puts behind the actor. These four things give the identity its parts, so nothing here is decoration for its own sake.

The tokens live in `assets/app.css` (`:root`) and, for canvas and SVG drawing, in `js/brand.js`. Change both together.

## Principles

1. **One primary action per view.** It is solid chroma blue. Everything else is a black outline (secondary) or a grey outline (quiet).
2. **Color means state.** Blue is the brand, the primary action and "looking at the screen". Red means recording or "needs review". Orange means looking away. Grey means no face or no data. No color is used only to look nice.
3. **Square, flat and ruled.** 2 px corners, no shadows, no gradients. Hierarchy comes from type size, weight and rules, not from boxes inside boxes.
4. **Show where people are.** The candidate room has a step indicator. Every moment that can be found again has a timecode.
5. **Plain words.** Buttons are verbs that say what happens ("Share screen and begin"). Sentence case everywhere.

## Logo

![Logo mark](../assets/logo-mark.svg)

- **Mark:** a chroma-blue square with a white strip that has one gap (a take with one look-away) and a red tally light in a white ring. File: `assets/logo-mark.svg`, favicon: `assets/favicon.svg`.
- **Wordmark:** `audition`, always lowercase, Archivo ExtraBold (800) at width 125%, letter spacing −2.5%.
- **Lockup:** mark left, wordmark right, gap = one third of the mark's height. Mark height ≈ 1.25 × the wordmark's cap height.
- **Clear space:** at least half the mark's height on every side.
- **Minimum size:** mark 16 px, wordmark 18 px.
- **Do not** recolor the mark, put it on a busy photo, add shadows or outlines, rotate it, capitalize the wordmark or set it in another font.

## Color

| Token | Hex | Use |
|---|---|---|
| `--paper` | `#ffffff` | Page background. |
| `--ink` | `#000000` | Text, secondary button outlines, the slate, the code editor. Pure black, not a tinted near-black. |
| `--ink-2` | `#3d4250` | Supporting text (10.0:1 on paper). |
| `--ink-3` | `#626877` | Meta text, field labels, axis labels (5.6:1). |
| `--rule` | `#d6d9e0` | Hairlines and quiet borders. Never for text. |
| `--field` | `#8a909c` | Input and checkbox borders (3.2:1, meets the 3:1 rule for controls). |
| `--fill` | `#f3f4f6` | Quiet surfaces: answers, the empty timeline track, the gaze map. |
| `--chroma` | `#0047bb` | Brand, primary buttons, links, focus ring, "on screen" (8.0:1 with white). |
| `--chroma-deep` | `#00308a` | Hover and pressed for chroma; text on `--chroma-wash`. |
| `--chroma-wash` | `#e8efff` | Info notices, the checked consent box, "on screen" chip. |
| `--chroma-light` | `#7fa7ff` | Marks drawn on top of dark video (eye rings, calibration dot). |
| `--tally` | `#e4002b` | REC chip and "Review" flags only (4.9:1 with white text). |
| `--tally-wash` | `#fdeaee` | Error notices. |
| `--away` | `#f29900` | Looking away, in the timeline, chip and gaze map. |
| `--away-wash` / `--away-ink` | `#fff2d6` / `#7a4300` | Warning notices and the "looking away" chip (7.2:1). |
| `--no-face` | `#a3a9b4` | Face not visible. |

**Gaze states in charts.** On screen is blue, every look-away direction is orange, a missing face is grey. Blue and orange stay apart for protanopia, deuteranopia and tritanopia (worst neighbouring pair ΔE 16.6 in a color-blindness simulation). Orange and grey are under 3:1 against white, so a gaze chart always has a legend, a hover readout and the events table next to it.

## Type

Two families, both under the SIL Open Font License and self-hosted in `assets/fonts` (licenses included).

- **Archivo** (variable: weight 100–900, width 62–125%) for everything people read. Its expanded widths give the headings their character; the normal width keeps body text easy to read.
- **IBM Plex Mono** (400, 500, 600) only for the timer, timecodes and code. Not for labels.

| Role | Setting |
|---|---|
| Hero headline | Archivo 800, width 125%, 37–60 px, line height 0.98, tracking −3% |
| Page title (h1) | Archivo 800, width 125%, 30–44 px, line height 1.02, tracking −2.2% |
| Section title (h2) | Archivo 750, width 112%, 22 px, line height 1.15 |
| Sub-title (h3) | Archivo 700, 18 px |
| Body | Archivo 400, 16 px, line height 1.55, lines under 75 characters |
| Small / meta | Archivo 400, 14 px, `--ink-2` or `--ink-3` |
| Button | Archivo 650, width 106%, 16 px |
| Figures | Archivo 800, width 125%, 32–44 px, tabular numbers |
| Timer | Plex Mono 600, 24 px (19 px on phones) |
| Timecode, code | Plex Mono 400, 13–16 px |

Rules: sentence case for everything; no all-caps labels (the literal `REC` is the one exception); numbers in tables, timers and figures use tabular figures.

## Shape, lines and space

- **Corners:** 2 px on every control and surface (buttons, inputs, chips, panels). Round only for dots that stand for lights (tally, status, calibration target).
- **Lines:** 1 px `--rule` for quiet separation; 2 px `--ink` around the things that are the record (the report slate, the gaze timeline, the example take); 4 px bars for the step indicator.
- **No shadows, no gradients, no glows.**
- **Spacing:** 4, 8, 12, 16, 20, 24, 32, 56, 64 px. Panels have 24 px padding (16 px on phones); sections sit 20 px apart.
- **Width:** content up to 1120 px; text columns up to about 75 characters.
- **Touch:** every tap target is at least 44 × 44 px; inputs use 16 px text so iPhones do not zoom.
- **Focus:** a 2 px chroma-blue outline, 2 px away from the element, on everything that takes keyboard focus.

## Components

- **Buttons.** Primary: chroma fill, white text, darker on hover. Secondary: black 2 px outline, turns black on hover. Quiet: grey outline, black on hover. Disabled: grey fill and grey text (not just faded). Height 44 px, padding 0 18 px. No arrows or icons appended to the label.
- **Text fields.** 1 px `--field` border, 2 px blue outline on focus, label above in 600 weight. The code editor is black with light text and a blue caret.
- **Consent box.** A full-width checkbox row; it turns chroma-wash with a blue border once checked, so the state is visible at a glance.
- **Notices.** Info (chroma wash), warning (orange wash), error (red wash). One sentence that says what happened and what to do.
- **Step indicator** (candidate room). Six steps: Consent, Camera, Calibrate, Questions, Code, Done. Done steps have a blue bar, the current step a black bar and bold name, later steps a grey bar. On phones only the current step shows its name.
- **Room bar.** Sticky, separated by one black rule: timer (Plex Mono), look-away count, Sam chip (black outline), REC chip (tally red, white text), gaze chip (blue, orange or grey).
- **Slate** (report header). Black 2 px frame. Role as the title, company below, then a grid of fields with 1 px black hairlines: Candidate, Date, Duration, Submitted, Camera, Calibration.
- **Figures row.** Four numbers in a row under a black rule, separated by hairlines. No cards.
- **Gaze timeline.** The hero of the report: 44 px bar in the gaze colors, black ticks for integrity events, a black line where the coding task starts, timecodes underneath, a readout on hover.
- **Transcript line.** Timecode (clickable, jumps the recording) in a fixed column, then the speaker in bold (Sam in blue, candidate in black) and the words.
- **Flags.** A small square label (Review in tally red, Info in grey, OK in chroma wash) and one sentence.

## Words

- Name things by what people do: "Set up an audition", "Share screen and begin", "Download recording".
- Keep the same word through a flow: the button "Submit audition" leads to "Finishing" and then the report.
- Errors say what went wrong and what to do next, without apologizing: "Camera access was blocked. Allow the camera for this site in your browser settings, or continue with the simulated camera."
- The report never sounds like a verdict. It shows signals for a human reviewer.

## What we avoid

These look generated rather than designed, or make the product harder to use:

- Small all-caps labels above headings ("eyebrows").
- Meta strings joined with middle dots ("A · B · C"). Use the slate, a short sentence or commas.
- Arrows appended to buttons and links.
- Every section in an identical rounded card with a soft shadow.
- Gradients, glows, emoji and color used for decoration.
- Highlighting one word of a headline in another color or style.
- Monospace for anything that is not a time or code.

## Files

| What | Where |
|---|---|
| Tokens and components | `assets/app.css` |
| Colors for canvas and SVG | `js/brand.js` |
| Fonts and licenses | `assets/fonts/` |
| Logo mark and favicon | `assets/logo-mark.svg`, `assets/favicon.svg` |
| Screenshots | `docs/*.png` (made by `tests/e2e/screens.mjs`) |
