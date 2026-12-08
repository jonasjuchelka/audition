import { STATE, FILL } from "../brand.js";

// Example take for the hero: two look-aways and one short moment without a face.
function exampleTimeline() {
  const seg = (x, w, fill) => `<rect x="${x}" y="0" width="${w}" height="28" fill="${fill}"/>`;
  return `<svg viewBox="0 0 300 28" width="100%" height="28" preserveAspectRatio="none" role="img" aria-label="Example timeline: mostly on screen, two short look-aways">
    <rect x="0" y="0" width="300" height="28" fill="${FILL}"/>
    ${seg(0, 300, STATE.screen)}${seg(58, 14, STATE.left)}${seg(190, 10, STATE.right)}${seg(246, 6, STATE.no_face)}
  </svg>`;
}

export function renderHome(app) {
  app.innerHTML = `
  <section class="hero">
    <div class="hero-copy">
      <h1>The same first interview for every candidate.</h1>
      <p class="lede">An AI interviewer asks the questions, the candidate solves a small coding task, and you get one clear report.</p>
      <div class="cta">
        <a class="btn primary" href="#/setup">Set up an audition</a>
        <a class="btn secondary" href="#/room">Try the candidate room</a>
      </div>
      <p class="small"><a href="?engine=stub#/room">No camera? Use a simulated one</a></p>
    </div>

    <figure class="take-demo" aria-label="Example report">
      <div class="demo-head"><b>Alex Rivera</b><span class="tc">2:00</span></div>
      <div class="figures mini">
        <div class="fig"><div class="v">91%</div><div class="k">On screen</div></div>
        <div class="fig"><div class="v">2</div><div class="k">Look-aways</div></div>
      </div>
      <div class="demo-tl">${exampleTimeline()}</div>
      <p class="demo-line"><span class="tc">0:04</span><span><b>Sam</b> Tell me about a time you changed a decision.</span></p>
    </figure>
  </section>

  <section class="how" aria-label="How it works">
    <ol class="sequence">
      <li><h3>Set it up</h3><p>Questions, a coding task, time limits.</p></li>
      <li><h3>Candidate takes it</h3><p>Sam asks out loud, then code. On a laptop or phone.</p></li>
      <li><h3>You review</h3><p>Transcript, recording, code and where they looked.</p></li>
    </ol>
  </section>

  <section class="home-foot">
    <details class="more">
      <summary>How the gaze check works</summary>
      <ul class="clean">
        <li>A face model finds 478 points on the face, about 10 times a second, on the candidate's device.</li>
        <li>A 5-dot calibration learns where the screen is. Off-screen for 1.5 s or longer counts as a look-away.</li>
        <li>Looking down while typing is not counted. No face recognition, no emotion reading, no automatic rejection.</li>
      </ul>
    </details>
    <div class="qr-row">
      <img src="assets/qr.svg" alt="QR code linking to jonasjuchelka.com/audition" width="72" height="72" onerror="this.parentElement.remove()">
      <p class="small">Scan to try it on your phone.</p>
    </div>
  </section>`;
}
