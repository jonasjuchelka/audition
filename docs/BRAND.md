# Audition brand guide

Audition should feel calm, friendly and simple: a light page, white panels with soft corners, one strong blue, and as few words as possible. The logo is a brain, because Audition is about how a candidate thinks.

A few ideas come from film casting: every audition is a **take**, the report header is the **slate** (the board that names a take), and the red **tally light** means recording. The brand blue is **chroma-key blue**.

The tokens live in `assets/app.css` (`:root`) and, for canvas and SVG drawing, in `js/brand.js`. Change both together.

## Principles

1. **Less text.** One short sentence where a paragraph would do. Details go behind a "How it works" disclosure, not on the page.
2. **One primary action per view.** It is solid chroma blue. Everything else is a white button with a grey border (secondary) or a blue text button (quiet).
3. **Color means state.** Blue is the brand, the primary action and "looking at the screen". Red means recording or "needs review". Orange means looking away. Grey means no face or no data. No color is used only to look nice.
4. **Soft and flat.** 8 px corners on controls, 16 px on panels, pills for status chips. No shadows, no gradients.
5. **Show where people are.** The candidate room has a step indicator. Every moment that can be found again has a timecode.
6. **Plain words.** Buttons are verbs that say what happens ("Share screen and begin"). Sentence case everywhere.

## Logo

![Logo mark](../assets/logo-mark.svg)

- **Mark:** a white brain (two halves, three folds each) on a chroma-blue tile with 8/32 rounded corners. File: `assets/logo-mark.svg`, favicon: `assets/favicon.svg`.
- **Wordmark:** `audition`, always lowercase, Archivo ExtraBold (800) at width 115%, letter spacing −2.5%.
- **Lockup:** mark left, wordmark right, gap = one third of the mark's height. Mark height ≈ 1.25 × the wordmark's cap height.
- **Clear space:** at least half the mark's height on every side.
- **Minimum size:** mark 16 px, wordmark 18 px.
- **Do not** recolor the mark, put it on a busy photo, add shadows or outlines, rotate it, capitalize the wordmark or set it in another font.

## Color

| Token | Hex | Use |
|---|---|---|
| `--bg` | `#f4f5f8` | Page background. |
| `--paper` | `#ffffff` | Panels, header, inputs. |
| `--ink` | `#000000` | Headings and main text. |
| `--ink-2` | `#3d4250` | Supporting text (10.0:1 on paper). |
| `--ink-3` | `#626877` | Meta text, field labels, axis labels (5.6:1). |
| `--rule` | `#e2e5ea` | Panel borders and hairlines. Never for text. |
| `--field` | `#8a909c` | Input and checkbox borders (3.2:1, meets the 3:1 rule for controls). |
| `--fill` | `#f3f4f6` | Quiet surfaces inside panels: answers, transcript, gaze map. |
| `--chroma` | `#0047bb` | Brand, primary buttons, links, focus ring, "on screen" (8.0:1 with white). |
| `--chroma-deep` | `#00308a` | Hover and pressed for chroma; text on `--chroma-wash`. |
| `--chroma-wash` | `#e8efff` | Info notices, active nav item, the checked consent box, "on screen" chip, step numbers. |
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
| Hero headline | Archivo 800, width 115%, 35–54 px, line height 1.0, tracking −3% |
| Page title (h1) | Archivo 780, width 112%, 29–40 px, line height 1.06, tracking −2% |
| Section title (h2) | Archivo 720, width 108%, 21 px, line height 1.2 |
| Sub-title (h3) | Archivo 680, 17 px |
| Body | Archivo 400, 16 px, line height 1.55, lines under 75 characters |
| Small / meta | Archivo 400, 14 px, `--ink-2` or `--ink-3` |
| Button | Archivo 620, 16 px |
| Figures | Archivo 780, width 112%, 29–38 px, tabular numbers |
| Timer | Plex Mono 600, 22 px (19 px on phones) |
| Timecode, code | Plex Mono 400, 13–16 px |

Rules: sentence case for everything; no all-caps labels (the literal `REC` is the one exception); numbers in tables, timers and figures use tabular figures.

## Shape, lines and space

- **Corners:** 8 px on controls (buttons, inputs, notices, code), 16 px on panels, fully round for status chips, nav items and dots.
- **Lines:** 1 px `--rule` around panels and between list rows. No heavy black frames.
- **No shadows, no gradients, no glows.** Panels sit on the light grey page and need nothing else.
- **Spacing:** 4, 8, 12, 16, 20, 24, 32, 56 px. Panels have 24 px padding (16 px on phones); panels sit 16 px apart.
- **Width:** content up to 1080 px; text columns up to about 70 characters.
- **Touch:** every tap target is at least 44 × 44 px; inputs use 16 px text so iPhones do not zoom.
- **Focus:** a 2 px chroma-blue outline, 2 px away from the element, on everything that takes keyboard focus.

## Components

- **Buttons.** 44 px high, 8 px corners, padding 0 20 px. Primary: chroma fill, white text, darker on hover. Secondary: white with a grey border that turns black on hover. Quiet: blue text, blue wash on hover. Disabled: grey fill and grey text (not just faded). No arrows or icons appended to the label.
- **Text fields.** 1 px `--field` border, 2 px blue outline on focus, label above in 600 weight. The code editor is dark navy (`#0b1020`) with light text and a blue caret.
- **Consent box.** A full-width checkbox row; it turns chroma-wash with a blue border once checked, so the state is visible at a glance.
- **Notices.** Info (chroma wash), warning (orange wash), error (red wash), no border. One sentence that says what happened and what to do.
- **Step indicator** (candidate room). Six steps: Consent, Camera, Calibrate, Questions, Code, Done. Rounded 4 px bars: blue for done, black for the current step (with its name in bold), grey for later steps. On phones only the current step shows its name.
- **Room bar.** A sticky white panel: timer (Plex Mono), look-away count, Sam chip (grey pill with a small sound meter: the microphone while Sam listens, Sam's voice while Sam speaks), REC chip (tally red pill), gaze chip (blue, orange or grey pill).
- **Slate** (report header). A white panel: role as the title, company below, then a grid of fields split by hairlines: Candidate, Date, Duration, Submitted, Camera, Calibration.
- **Figures.** Four small white panels, each with one big number and a one- or two-word label.
- **Gaze timeline.** The hero of the report: 44 px bar in the gaze colors, black ticks for integrity events, a black line where the coding task starts, timecodes underneath, a readout on hover.
- **Transcript line.** Timecode (clickable, jumps the recording) in a fixed column, then the speaker in bold (Sam in blue, candidate in black) and the words.
- **Flags.** A small pill (Review in tally red, Info in grey, OK in chroma wash) and one sentence.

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
- Drop shadows under panels.
- Long paragraphs on screens people use while being timed.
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
