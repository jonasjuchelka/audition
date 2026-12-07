# Demo script (about 4 minutes)

The candidate room now has **Sam, the AI interviewer (ElevenLabs voice)** and **screen + voice recording** (on computers).

Live site: **https://jonasjuchelka.com/audition/**

## Before you go on stage (5 minutes)

1. Open the site on the laptop **and** the iPhone and start the camera once on each, so the app and the model files are stored for offline use.
2. **Company** tab: click **Demo timings (45 s + 60 s)**, then *Save audition*. Short timers keep the demo tight.
   Copy a long line of code (80+ characters) to the clipboard, for the paste moment.
3. Open the **Candidate room**, tick consent, *Start*, allow the camera, run the calibration once. Check that the chip says *Looking at the screen*. Then reload the page so the demo starts clean.
4. Keep a second tab with the backup: `https://jonasjuchelka.com/audition/?engine=stub#/room` (simulated camera, no camera needed).
5. Light from the front, laptop camera at eye level, close Zoom/FaceTime (they block the camera).

## On stage

| Time | Say | Do |
|---|---|---|
| 0:00 | "Pre-interviews are either unstructured or easy to game. Audition gives every candidate the same short audition and gives the reviewer evidence, not a verdict." | Home page |
| 0:20 | "The company sets the role, questions and a small coding task once." | **Company** tab, scroll, *Save audition*, point at the candidate link |
| 0:40 | "The candidate opens the link. Consent first: the camera is processed on this device and nothing is uploaded." | **Candidate room**, tick consent, *Start* |
| 1:00 | "This is Google's MediaPipe Face Landmarker running in the browser: 478 points on my face, including the irises, ten times a second." | Click **Larger camera view** (for the projector). Point at the overlay and the gaze map. **Turn your head left, then right** → chip turns amber and the *Quick check* ticks ✓ Face found, ✓ left, ✓ right. Look back → green |
| 1:20 | "A five-dot calibration tells the app where my screen is." | *Start calibration*, follow the dots |
| 1:35 | "Now I share my screen; screen and voice are recorded on this device." | *Share screen and begin* → choose **Entire screen**. REC appears; Sam greets you by name and asks the first question. **Answer out loud**; the live transcript shows both sides |
| 1:40 | "Now the audition runs: timer, questions…" | Type a short answer. **Look away for 3 seconds** (e.g. at your notes) → look-away counter goes to 1. Glance at the keyboard while typing → chip says *Typing: keyboard glances are fine* |
| 2:20 | "…and a small coding task." | *Continue to coding task*. Paste a long snippet (≥ 80 characters) → *Large paste noted*. *Submit audition* |
| 2:50 | "The reviewer gets one report." | Report: on-screen share, look-aways with direction and time, the timeline with the coding-task boundary, integrity flags, answers and code with *Started typing after … s* |
| 3:30 | "These are signals for a human, not a decision. Looking away can mean thinking. That's why the reviewer talks to the candidate." | Point at the blue note on top |
| 3:45 | "Same link works on an iPhone — scan the code and try it." | Home page: the QR code opens the candidate room on any phone |

## If something goes wrong

| Problem | Fix |
|---|---|
| Camera prompt does not appear / "Camera access was blocked" | Safari: aA menu → Website Settings → Camera → Allow. Chrome: lock icon → Camera → Allow. Or click **Use simulated camera (demo mode)** |
| "No camera was found" or camera busy | Quit Zoom/FaceTime/Teams, then *Try again* |
| Chip stays grey *Face not visible* | More light on the face, move closer, take off reflective glasses |
| Look-aways while you look at the screen | *Calibrate again*; sit as during calibration. On a projector stage, look at the laptop, not the projection |
| Wi-Fi down | The site works offline once it was opened and the camera was started on that device (tested: server switched off, page and model still load). Otherwise use the phone's hotspot |
| Anything else | Backup tab `?engine=stub#/room`: same flow with a simulated face (look-aways at 0:12 and 0:27 are scripted, the report says so) |

## Numbers to have ready

- Model: MediaPipe Face Landmarker, 478 landmarks incl. iris, ~10 fps, WebAssembly, GPU with CPU fallback.
- Look-away: off-screen ≥ 1.5 s. Face missing ≥ 2 s is counted separately. Keyboard glances within 1.5 s of a key press do not count.
- Review flags: on screen < 70 %, ≥ 5 look-aways, or one look-away ≥ 8 s. Integrity: paste ≥ 80 characters, leaving the page, window focus lost ≥ 2 s.
- Tests: unit tests, click-through on Chromium desktop, iPhone 14 (WebKit) and Pixel 7, real model in Chromium and WebKit, live check every 30 minutes.
