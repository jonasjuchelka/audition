export function renderHome(app) {
  app.innerHTML = `
  <section class="hero">
    <div>
      <p class="eyebrow">AI pre-interview · on-device gaze check</p>
      <h1>Hear every candidate. Review signals, not hunches.</h1>
      <p class="lede">Audition runs a short, standardized pre-interview: Sam, an AI interviewer, asks behavioral questions out loud, then the candidate solves a small coding task.
      Screen and voice are recorded, and a face model in the browser estimates where the candidate is looking.
      The reviewer gets one report: transcript, screen recording, code and a gaze timeline.</p>
      <div class="cta">
        <a class="btn primary" href="#/setup">Set up an audition</a>
        <a class="btn secondary" href="#/room">Try the candidate room</a>
      </div>
      <p class="small">No camera at hand? <a href="?engine=stub#/room">Open the room with a simulated camera</a>.</p>
    </div>
    <div class="card hero-visual" aria-label="Illustration of a gaze timeline">
      <p class="small" style="margin-bottom:6px">Illustration · what the reviewer sees</p>
      <div class="tiles" style="margin:0 0 12px;grid-template-columns:1fr 1fr">
        <div class="tile"><div class="v">91%</div><div class="k">On screen</div></div>
        <div class="tile"><div class="v">2</div><div class="k">Look-aways</div></div>
      </div>
      <svg viewBox="0 0 300 26" width="100%" height="26" preserveAspectRatio="none" role="img" aria-label="Example timeline: mostly on screen, two short look-aways">
        <rect x="0" y="3" width="300" height="20" rx="4" fill="#10b981"/>
        <rect x="58" y="3" width="14" height="20" fill="#f59e0b"/>
        <rect x="190" y="3" width="10" height="20" fill="#f59e0b"/>
        <rect x="246" y="3" width="6" height="20" fill="#94a3b8"/>
        <line x1="120" y1="0" x2="120" y2="26" stroke="#0f1f33" stroke-width="2"/>
      </svg>
      <div class="legend" style="margin-top:8px"><span><i style="background:#10b981"></i>On screen</span><span><i style="background:#f59e0b"></i>Looking away</span><span><i style="background:#94a3b8"></i>Face not visible</span></div>
      <div class="qr-row">
        <img src="assets/qr.svg" alt="QR code linking to jonasjuchelka.com/audition" width="96" height="96" onerror="this.parentElement.remove()">
        <p class="small" style="margin:0"><b style="color:var(--ink)">Try it on your phone.</b><br>Scan to open the candidate room on an iPhone or Android. The gaze check runs in the phone's browser.</p>
      </div>
    </div>
  </section>

  <section class="steps" aria-label="How it works">
    <div class="card"><div class="step-n">1</div><h3>Company sets the audition</h3>
      <p class="small">Role, behavioral questions, a small coding task and time limits. Every candidate gets the same.</p></div>
    <div class="card"><div class="step-n">2</div><h3>Candidate takes it anywhere</h3>
      <p class="small">On a laptop or an iPhone: Sam, an AI interviewer, asks the questions out loud, then a small coding task. Screen and voice are recorded; the gaze model runs on the device.</p></div>
    <div class="card"><div class="step-n">3</div><h3>Reviewer reads one report</h3>
      <p class="small">Answers, code, time on screen, look-aways with timestamps and integrity flags. A person decides.</p></div>
  </section>

  <section class="cols">
    <div class="card">
      <h2>What the gaze check measures</h2>
      <ul class="clean">
        <li>Google's MediaPipe Face Landmarker finds 478 points on the face, including both irises, about 10 times a second.</li>
        <li>Head turn and tilt plus the iris position inside each eye give one gaze point.</li>
        <li>A short calibration (centre and four corners) tells the app where the screen is for this person.</li>
        <li>Off-screen for 1.5 seconds or longer counts as a look-away, with its direction. A face that is not visible is counted separately, never as a look-away.</li>
        <li>Looking down while typing is a glance at the keyboard and is not counted.</li>
      </ul>
    </div>
    <div class="card">
      <h2>What it does not do</h2>
      <ul class="clean">
        <li>Camera and screen recordings stay on the device; only the gaze labels and the transcript go into the report. The voice conversation itself runs through ElevenLabs.</li>
        <li>No emotion reading, no face recognition, no automatic rejection.</li>
        <li>Reading notes, thinking, a second monitor or bad lighting can all look like a look-away. That is why the report shows signals for a human reviewer, not a decision.</li>
      </ul>
    </div>
  </section>`;
}
