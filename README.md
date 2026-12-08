# Audition

A short, standardized pre-interview with an **on-device gaze check**. The company sets the questions and a small coding task, the candidate takes it in the browser (laptop or iPhone), and the reviewer gets one report: answers, code, how quickly the candidate started, a gaze timeline, look-aways with timestamps and integrity flags. Signals for a person to review, never an automatic decision.

**Live:** https://jonasjuchelka.com/audition/

[![CI](https://github.com/jonasjuchelka/audition/actions/workflows/ci.yml/badge.svg)](https://github.com/jonasjuchelka/audition/actions/workflows/ci.yml)
[![E2E](https://github.com/jonasjuchelka/audition/actions/workflows/e2e.yml/badge.svg)](https://github.com/jonasjuchelka/audition/actions/workflows/e2e.yml)
[![Live monitor](https://github.com/jonasjuchelka/audition/actions/workflows/monitor.yml/badge.svg)](https://github.com/jonasjuchelka/audition/actions/workflows/monitor.yml)

| Candidate room (laptop) | Report | iPhone |
|---|---|---|
| ![Candidate room with live gaze check](docs/desktop-room.png) | ![Reviewer report](docs/desktop-report.png) | ![Candidate room on a phone](docs/phone-room.png) |

<sub>Screenshots use the simulated camera, so the look-aways are scripted.</sub>

## Try it

| Link | What it does |
|---|---|
| [`/audition/`](https://jonasjuchelka.com/audition/) | Home |
| [`#/setup`](https://jonasjuchelka.com/audition/#/setup) | Company: role, questions, coding task, time limits |
| [`#/room`](https://jonasjuchelka.com/audition/#/room) | Candidate room with your real camera |
| [`?engine=stub#/room`](https://jonasjuchelka.com/audition/?engine=stub#/room) | Same room with a simulated camera (no camera needed) |
| [`?fast=1#/room`](https://jonasjuchelka.com/audition/?fast=1#/room) | Test mode: 18 s questions, 16 s coding task |
| [`#/report`](https://jonasjuchelka.com/audition/#/report) | Report of the last audition in this browser |

On the *Camera ready* screen a **Quick check** ticks when your face is found and when you turn left and right: a 10-second test that the model works with your face and camera.

Everything is stored in the browser (localStorage). There is no server and no upload. A candidate can send the report file (*Download data*), and a reviewer opens it with *Open a report file*. After one visit with the camera started, the site also works offline (service worker, [`sw.js`](sw.js)); `?nosw=1` turns that off.

## Voice interviewer and screen recording

- **Sam**, an AI interviewer on [ElevenLabs Agents](https://elevenlabs.io/docs/eleven-agents/overview), asks the behavioral questions out loud and switches to the coding task when the app says so. The page connects with the public agent ID (no API key in the page); the ElevenLabs Agents browser SDK is self-hosted in `vendor/elevenlabs/`. Questions, role, company and the candidate's name are passed as dynamic variables.
- On computers the candidate shares the **entire screen**; screen video and microphone are recorded with `MediaRecorder` and kept in the browser (IndexedDB). The report plays the recording and every transcript line and event jumps to its moment. iPhones cannot share the screen, so there the audition runs with camera and voice only.
- `?voice=stub` / `?screen=stub` replace both with scripted stand-ins (tests, demos); `?voice=off` / `?screen=off` turn them off.

## How the gaze check works

```mermaid
flowchart LR
  A[Camera frame<br/>on the device] --> B[MediaPipe Face Landmarker<br/>478 points incl. irises]
  B --> C[Head turn and tilt<br/>+ iris position]
  C --> D[Gaze point]
  E[5-dot calibration] --> F[Screen box]
  D --> G{Inside the box?}
  F --> G
  G -->|yes| H[On screen]
  G -->|no, 1.5 s or longer| I[Look-away + direction]
  B -->|no face| J[Face not visible<br/>counted separately]
```

1. **Landmarks.** Google's [MediaPipe Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker) runs in the browser through WebAssembly (GPU when available, CPU otherwise) about 10 times a second. The model files are self-hosted in `vendor/mediapipe/` with two pinned CDN versions as fallback.
2. **Features.** Head yaw is where the nose tip sits between the cheeks, pitch is where it sits between forehead and chin, and the iris position is measured inside each eye's corners and lids. Gaze point = head + 0.6 × eyes.
3. **Calibration.** The candidate looks at the centre and the four corners. The 5th to 95th percentile of the gaze points plus a margin becomes this person's screen box (with a minimum size, so small phone screens do not cause false alarms). Skipping uses a default box.
4. **Labels.** Each frame is *on screen*, *left / right / up / down* or *face not visible*, smoothed with a 5-frame majority vote. Looking down within 1.5 s of a key press counts as a keyboard glance, not a look-away.
5. **Events and flags.** Off screen for 1.5 s or longer is a look-away. Review flags: on screen below 70 %, five or more look-aways, or one longer than 8 s. Integrity flags: a paste of 80 or more characters, leaving the page, losing window focus for 2 s or longer.

The maths is in [`js/gaze/logic.js`](js/gaze/logic.js) (pure functions, unit-tested); the camera loop and overlay are in [`js/gaze/monitor.js`](js/gaze/monitor.js).

## Privacy and limits

- Video never leaves the device; the report keeps only labels and timestamps.
- No face recognition, no emotion reading, no automatic rejection.
- Thinking, reading notes, a second monitor, glasses or poor light can look like a look-away. The report says so and asks the reviewer to talk to the candidate.
- Direction labels refer to the candidate's own left and right.

## Tests

The full plan with expected results is in [TESTPLAN.md](TESTPLAN.md).

| Level | What | Where |
|---|---|---|
| L1 | Gaze maths (features, calibration, labels, smoothing, events, flags), the camera loop, and a geometry test: MediaPipe's canonical 3-D face turned and tilted by known angles (head 35° left → *left*, phone in the lap → *down*, all screen corners → *on screen*) | `node --test tests/*.test.mjs`, [CI](.github/workflows/ci.yml) |
| L2 | Full click-through, desktop Chromium 1280×800, with an automated accessibility check (axe-core, WCAG 2.1 AA) on every page; failure paths: camera denied, browser storage blocked | [`tests/e2e/run.mjs`](tests/e2e/run.mjs), [E2E](.github/workflows/e2e.yml) |
| L3 | Same click-through on iPhone 14 (WebKit) and Pixel 7, plus mobile UI rules | [E2E](.github/workflows/e2e.yml) |
| L4 | Real Face Landmarker with a fake camera: loads from every source, runs without errors, no crash without a face; in a browser without WebGL the room says clearly that the model cannot run and offers the simulated camera | [`tests/e2e/model.mjs`](tests/e2e/model.mjs) |
| L4 | Offline: after one visit the page and the model load with the server switched off | [`tests/e2e/offline.mjs`](tests/e2e/offline.mjs) |
| L3 | Usability: the whole audition with the keyboard only, focus rings on every control, the step indicator, 320 px to 1920 px and phone landscape, very long names and questions, timers that run out, the back button mid-audition, reduced motion, one heading per page | [`tests/e2e/usability.mjs`](tests/e2e/usability.mjs) |
| L5 | Live site, model files and a click-through on the deployed URL every 30 minutes | [Live monitor](.github/workflows/monitor.yml) |
| L5 | Voice, by hand: one real conversation with Sam on the live site; a synthesized candidate voice answers through a fake microphone. Checks that Sam's voice plays, the microphone hears the candidate, the answer is transcribed, Sam switches to the coding part and says goodbye, and the screen recording carries the candidate's voice | [Voice smoke test](.github/workflows/voice-smoke.yml), results on the [`voice-results`](https://github.com/jonasjuchelka/audition/tree/voice-results) branch |

Each E2E run pushes its screenshots and `results.json` to the [`e2e-results`](https://github.com/jonasjuchelka/audition/tree/e2e-results) branch.

## Run locally

```bash
python3 -m http.server 8000            # then open http://localhost:8000/?engine=stub
node --test tests/*.test.mjs           # unit tests
npm i --no-save playwright && npx playwright install chromium webkit
node tests/e2e/run.mjs http://localhost:8000/ desktop iphone pixel nocamera
```

The camera needs `https` or `localhost`.

## Design

The brand guide is in [docs/BRAND.md](docs/BRAND.md): logo, colors, type, components and the rules behind them.

## Layout

```
index.html            app shell
assets/app.css        styles and brand tokens (mobile first)
assets/fonts/         Archivo and IBM Plex Mono (SIL OFL), self-hosted
js/brand.js           brand colors for canvas and SVG drawing
js/main.js            hash router
js/views/             home, setup, room, report
js/gaze/              logic (maths), engines (MediaPipe + simulated), monitor (camera loop, overlay), synthetic face
vendor/mediapipe/     self-hosted MediaPipe Tasks Vision 0.10.21 and the Face Landmarker model (Apache-2.0)
tests/                unit tests and Playwright scripts
```
