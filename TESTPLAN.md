# Audition test framework

Goal: the whole demo works end to end on a **computer (Chrome, Safari)** and an **iPhone (Safari)**, with a real camera and with a simulated camera, and the live site at https://jonasjuchelka.com/audition/ stays up.

All tests run on **GitHub Actions** (on every push and every 30 minutes against the live site). Results are read with `gh api`; screenshots of every step are stored as workflow artifacts.

## Levels

| Level | What | Where / when | Pass criteria |
|---|---|---|---|
| **L1 Unit** | Gaze maths: features, calibration box, classify, smoothing, look-away segmentation, summary, review flags; camera loop; geometry test on MediaPipe's canonical 3-D face at known head and eye angles | `node --test`, every push | All tests pass |
| **L2 E2E desktop** | Full click-through with the simulated camera (`?engine=stub&fast=1`) | Playwright Chromium 1280×800, every push | Every step below passes, no console errors |
| **L3 E2E mobile** | Same click-through on iPhone and Android sizes | Playwright WebKit "iPhone 14", Chromium "Pixel 7", every push | Same as L2 plus the mobile UI rules |
| **L4 Real model** | MediaPipe Face Landmarker loads and runs on a fake camera feed | Chromium with fake media device, every push | Model loads in under 30 s; no-face feed gives "Face not visible" without crashing; overlay canvas is drawn |
| **L5 Live monitor** | The deployed site and its model files | Cron every 30 min against https://jonasjuchelka.com/audition/ | HTTP 200, page title "Audition", L2 smoke passes on the live URL, model files reachable |

## L2/L3 click-through: step and expected result

1. **Home** opens in under 2 s. Title "Audition", the headline and two buttons: "Set up an audition" and "Try the candidate room".
2. **Setup**: change company and role, add a question, save. A summary with the candidate link and the report link appears; values survive a reload.
3. **Room, consent**: "Start" is disabled until the consent box is ticked. Text says the camera is processed on the device and nothing is uploaded.
4. **Camera and model**: the preview shows the camera (or the simulated face), the status chip says "Looking at the screen", the model source is shown.
5. **Calibration**: five dots appear one after another (centre, four corners); afterwards "Calibrated" is shown. "Skip" also works and uses a default screen box.
6. **Behavioral phase**: questions are visible, the timer counts down, the answer box accepts typing.
7. **Technical phase** starts automatically at the phase time. The editor contains the starter code; Tab inserts four spaces.
8. **Integrity**: pasting 80 or more characters creates a "Large paste" flag; leaving the tab creates a "Left the page" flag.
9. **Gaze**: the scripted look-away (simulated camera looks left) turns the chip amber with "Looking away (left)" and is recorded as an event.
10. **Submit** (button or timer) opens the report.
11. **Report** shows: share of time on screen, number of look-aways with direction, longest look-away, face-visible share, a gaze timeline with coloured segments and the phase boundary, the look-away list with timestamps, integrity flags, answers and code, and the note "signals for human review, not a decision".
12. **Reload** of the report keeps all data (browser storage).
13. **Reviewer file** (desktop): *Download data* gives a JSON with samples and summary; after clearing the browser, *Open a report file* shows the same report.

## UI rules checked on every page

- No horizontal scrolling at 390 px width; content stays inside a 16 px side margin.
- Tap targets at least 44 px high; inputs at least 16 px font size (no iOS zoom on focus).
- Timer and gaze chip stay visible while scrolling in the room (sticky bar).
- Camera preview fits the screen; video uses `playsinline` and `muted` (required by iPhone Safari).
- Text contrast is readable; dark navy header, white cards, green primary buttons.
- Errors are shown in plain words: camera blocked, model not loaded, no face.
- Automated accessibility check (axe-core, WCAG 2.1 A/AA) on every page: no serious or critical issues.

## Failure paths that must work

| Situation | Expected behaviour |
|---|---|
| Camera permission denied | Message plus "Use simulated camera (demo mode)"; the audition still runs; report says "gaze check unavailable" |
| Model fails to load from the first source | Next source is tried (self-hosted, then two pinned CDN versions); if all fail, same as above |
| Face not visible | Counted as "face not visible", never as a look-away |
| Model loads but cannot run (no WebGL, graphics error) | Clear message within ~3 s instead of a silent "Face not visible"; simulated camera offered; the report notes when the gaze check stopped |
| Phone in portrait | Layout stacks vertically; preview shrinks; everything stays usable |
| Browser storage blocked | Demo still works for the current tab |
| Wi-Fi drops during a demo | After one visit with the camera started, page and model load from the service-worker cache |

## Overnight schedule

- **01:00–02:30** build; L1 green.
- **02:30–04:00** L2/L3/L4 on Actions; fix until green.
- **04:00–05:00** self-host model files, README with real screenshots, L5 monitor live.
- **05:00–08:00** full matrix every hour, read all screenshots, fix anything that looks wrong; hourly email; 08:00 summary with a demo script.

## Overnight results (7 Dec 2026)

Hourly full runs at 02:00–07:00 on GitHub Actions, plus a run on every push (about 40 pushes). Latest results and screenshots: [`e2e-results` branch](https://github.com/jonasjuchelka/audition/tree/e2e-results).

| Level | 07:00 run |
|---|---|
| L1 unit + geometry | 22/22 |
| L2 desktop click-through (incl. axe WCAG AA, reviewer file round-trip) | 65/65 |
| L3 iPhone 14 (WebKit) / Pixel 7 | 62/62 · 62/62 |
| Failure paths (camera denied, storage blocked) | 7/7 |
| L4 real model: Chromium · WebKit · no WebGL · offline | 11/11 · 10/10 · 10/10 · 6/6 |
| L5 live site (HTTP, click-through, real model) | passed every hour |

Bugs found and fixed overnight: a model that loads but cannot run (no WebGL) looked like "Face not visible" forever (now a clear message within ~3 s); a race in the tests between hash change and report rendering; results of cancelled runs overwrote the results branch; a slow first frame could have lowered the frame rate on fast devices. Not covered by automation: a real human face (the camera tests use test patterns, the geometry test uses MediaPipe's 3-D face model).
