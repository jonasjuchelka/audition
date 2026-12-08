import { STATE, INK, FILL } from "../brand.js";

// Example take for the hero: 2:00 audition, coding task from 1:00, two look-aways and one short face loss.
function exampleTimeline() {
  const seg = (x, w, fill) => `<rect x="${x}" y="16" width="${w}" height="34" fill="${fill}"/>`;
  return `<svg viewBox="0 0 300 58" width="100%" height="58" preserveAspectRatio="none" role="img" aria-label="Example timeline: mostly on screen, two short look-aways and one moment without a face">
    <rect x="0" y="16" width="300" height="34" fill="${FILL}"/>
    ${seg(0, 300, STATE.screen)}${seg(58, 14, STATE.left)}${seg(190, 10, STATE.right)}${seg(246, 6, STATE.no_face)}
    <line x1="150" y1="8" x2="150" y2="58" stroke="${INK}" stroke-width="2" vector-effect="non-scaling-stroke"/>
  </svg>`;
}

export function renderHome(app) {
  app.innerHTML = `
  <section class="hero">
    <div class="hero-copy">
      <h1>The same first interview for every candidate.</h1>
      <p class="lede">Sam, an AI interviewer, asks your behavioral questions out loud. Then the candidate fixes a small piece of code.
      Screen and voice are recorded, and a face model in the browser notes where the candidate looks.
      You get one report to review.</p>
      <div class="cta">
        <a class="btn primary" href="#/setup">Set up an audition</a>
        <a class="btn secondary" href="#/room">Try the candidate room</a>
      </div>
      <p class="small">No camera at hand? <a href="?engine=stub#/room">Open the room with a simulated camera</a>.</p>
    </div>

    <figure class="take-demo" aria-label="Example report">
      <dl class="slate-fields mini">
        <div><dt>Candidate</dt><dd>Alex Rivera</dd></div>
        <div><dt>Role</dt><dd>Senior Software Engineer</dd></div>
        <div><dt>Duration</dt><dd class="tc">2:00</dd></div>
      </dl>
      <div class="figures mini">
        <div class="fig"><div class="v">91%</div><div class="k">On screen</div></div>
        <div class="fig"><div class="v">2</div><div class="k">Look-aways</div></div>
      </div>
      <div class="demo-tl">
        <span class="tl-phase" style="left:50%">Coding task starts</span>
        ${exampleTimeline()}
        <div class="tl-axis"><span>0:00</span><span>1:00</span><span>2:00</span></div>
      </div>
      <div class="tscript demo-script">
        <p class="tl ai"><span class="tc"><span class="seek-off">0:04</span></span><span class="tx"><b>Sam</b> Tell me about a time you changed a decision after new information came in.</span></p>
        <p class="tl user"><span class="tc"><span class="seek-off">0:11</span></span><span class="tx"><b>Candidate</b> Last spring we had picked a queue for the billing jobs, and then the load tests came back…</span></p>
      </div>
      <figcaption class="small">Example of what the reviewer gets after one audition.</figcaption>
      <div class="qr-row">
        <img src="assets/qr.svg" alt="QR code linking to jonasjuchelka.com/audition" width="88" height="88" onerror="this.parentElement.remove()">
        <p class="small"><b>Try it on your phone.</b> Scan to open the candidate room on an iPhone or Android. The gaze check runs in the phone's browser.</p>
      </div>
    </figure>
  </section>

  <section class="how" aria-labelledby="howTitle">
    <h2 id="howTitle">How it works</h2>
    <ol class="sequence">
      <li><h3>Set the audition</h3>
        <p>Role, behavioral questions, a small coding task and time limits. Every candidate gets the same.</p></li>
      <li><h3>The candidate takes it</h3>
        <p>On a laptop or a phone. Sam asks the questions, then the coding task starts. The gaze model runs on the device.</p></li>
      <li><h3>A person reviews the report</h3>
        <p>Transcript, screen recording, code, time on screen and look-aways with timestamps. The reviewer decides.</p></li>
    </ol>
  </section>

  <section class="cols facts">
    <div>
      <h2>What the gaze check measures</h2>
      <ul class="clean">
        <li>Google's MediaPipe Face Landmarker finds 478 points on the face, including both irises, about 10 times a second.</li>
        <li>Head turn and tilt plus the iris position inside each eye give one gaze point.</li>
        <li>A short calibration (centre and four corners) tells the app where the screen is for this person.</li>
        <li>Off-screen for 1.5 seconds or longer counts as a look-away, with its direction. A face that is not visible is counted separately, never as a look-away.</li>
        <li>Looking down while typing is a glance at the keyboard and is not counted.</li>
      </ul>
    </div>
    <div>
      <h2>What it does not do</h2>
      <ul class="clean">
        <li>Camera and screen recordings stay on the device; only the gaze labels and the transcript go into the report. The voice conversation itself runs through ElevenLabs.</li>
        <li>No emotion reading, no face recognition, no automatic rejection.</li>
        <li>Reading notes, thinking, a second monitor or bad lighting can all look like a look-away. That is why the report shows signals for a human reviewer, not a decision.</li>
      </ul>
    </div>
  </section>`;
}
