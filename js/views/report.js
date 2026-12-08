// Reviewer report: summary tiles, gaze timeline, events, flags, answers and code.
import { store } from "../store.js";
import { esc, stamp, secs, flash } from "../ui.js";
import { segment } from "../gaze/logic.js";
import { LABEL_TEXT } from "../gaze/monitor.js";
import { loadRecording } from "../media-store.js";
import { STATE, INK, FILL as TRACK } from "../brand.js";

const FILL = STATE;
const LEVEL = { review: "Review", info: "Info", ok: "OK" };
const DIR = { left: "left", right: "right", up: "up", down: "down" };

export function renderReport(app) {
  const r = store.result();
  if (!r) {
    app.innerHTML = `<div class="panel empty"><h1>No report yet</h1>
      <p class="lede" style="margin:0 auto 12px">A report appears here after a candidate submits an audition in this browser.</p>
      <div class="cta" style="justify-content:center"><a class="btn primary" href="#/room">Open the candidate room</a><a class="btn ghost" href="#/setup">Set up an audition</a>${openFileButton()}</div></div>`;
    wireOpenFile(app);
    return;
  }
  const s = r.summary || {};
  const sim = r.engine?.name === "stub";
  const total = Math.max(r.phases?.end_ms || 0, r.samples?.length ? r.samples[r.samples.length - 1].t : 0, 1);
  const lookAways = (s.events || []).filter(e => e.type === "look_away");
  const dirCounts = lookAways.reduce((a, e) => ((a[e.direction] = (a[e.direction] || 0) + 1), a), {});
  const dirText = Object.entries(dirCounts).map(([d, n]) => `${DIR[d]} ${n}`).join(", ");
  const integrityFlags = (r.integrity || []).map(integrityText);
  const created = new Date(r.created_at);

  const events = [
    ...(s.events || []).map(e => ({
      t: e.start, dur: e.duration_ms,
      what: e.type === "look_away" ? `Looked away (${DIR[e.direction]})` : "Face not visible",
      kind: e.type === "look_away" ? "away" : "missing",
    })),
    ...(r.integrity || []).map(i => ({ t: i.t, dur: i.duration_ms ?? null, what: integrityText(i).short, kind: "integrity" })),
  ].sort((a, b) => a.t - b.t);

  const cameraText = r.engine
    ? (sim ? "Simulated camera: scripted gaze data" : `Face Landmarker (${esc(r.engine.source)}${r.engine.delegate ? `, ${esc(r.engine.delegate)}` : ""})`)
    : "No camera";
  const calText = r.calibration ? (r.calibration.default ? "Default screen box" : "5-point calibration") : "Not used";

  app.innerHTML = `
  <header class="report-head slate">
    <div class="slate-title">
      <h1>${esc(r.role)}</h1>
      <p class="slate-co">${esc(r.company)}</p>
    </div>
    <dl class="slate-fields">
      <div><dt>Candidate</dt><dd>${r.candidate_name ? esc(r.candidate_name) : `<span class="muted">Not given</span>`}</dd></div>
      <div><dt>Date</dt><dd>${created.toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</dd></div>
      <div><dt>Duration</dt><dd class="tc">${stamp(total)}</dd></div>
      <div><dt>Submitted</dt><dd>${r.submitted_by === "time" ? "When time ran out" : "By the candidate"}</dd></div>
      <div><dt>Camera</dt><dd>${cameraText}</dd></div>
      <div><dt>Calibration</dt><dd>${calText}</dd></div>
    </dl>
  </header>
  ${r.test_mode ? `<p class="notice warn">Test mode: this audition ran with shortened timers.</p>` : ""}

  <p class="notice">These are <b>signals for a human reviewer, not a decision</b>. Looking away can mean thinking, reading notes or a second monitor. Talk to the candidate before drawing conclusions.</p>

  ${r.gaze_available ? `
  <div class="figures" id="tiles">
    <div class="fig"><div class="v" data-k="on_screen">${s.on_screen_pct ?? "–"}%</div><div class="k">On screen while the face was visible</div></div>
    <div class="fig"><div class="v" data-k="look_aways">${s.look_away_count ?? 0}</div><div class="k">Look-aways of 1.5 s or longer${dirText ? ` (${esc(dirText)})` : ""}</div></div>
    <div class="fig"><div class="v" data-k="longest">${secs(s.longest_away_ms || 0)}</div><div class="k">Longest look-away</div></div>
    <div class="fig"><div class="v" data-k="face_visible">${s.face_visible_pct ?? "–"}%</div><div class="k">Face visible</div></div>
  </div>

  <section class="panel take" aria-labelledby="tlTitle">
    <div class="take-head">
      <h2 id="tlTitle">Gaze timeline</h2>
      <div class="legend"><span><i style="background:${FILL.screen}"></i>On screen</span><span><i style="background:${FILL.left}"></i>Looking away</span><span><i style="background:${FILL.no_face}"></i>Face not visible</span><span><i class="imark-key"></i>Integrity event</span></div>
    </div>
    <div class="timeline" id="timeline">
      ${timelineSvg(r, total)}
      <div class="tl-axis"><span>0:00</span><span>${stamp(total / 2)}</span><span>${stamp(total)}</span></div>
    </div>
    <p class="small tl-hint">Point at the bar to see each stretch with its start, end and length.</p>
  </section>` : `
  <section class="panel"><h2>Gaze check</h2><p class="notice warn" style="margin:0">Gaze check unavailable: ${esc(r.gaze_flags?.[0]?.text?.replace(/^Gaze check unavailable: /, "") || "no gaze data.")}</p></section>`}

  <div class="cols">
    <section class="panel">
      <h2>Review flags</h2>
      <ul class="flags" id="gazeFlags">${(r.gaze_flags || []).map(f => `<li><span class="lvl ${f.level}">${LEVEL[f.level] || f.level}</span><span>${esc(f.text)}</span></li>`).join("")}</ul>
    </section>
    <section class="panel">
      <h2>Integrity</h2>
      <ul class="flags" id="integrityFlags">${integrityFlags.length
        ? integrityFlags.map(f => `<li><span class="lvl ${f.level}">${LEVEL[f.level] || f.level}</span><span>${esc(f.long)}</span></li>`).join("")
        : `<li><span class="lvl ok">OK</span><span>No large pastes, the page stayed open.</span></li>`}</ul>
    </section>
  </div>

  <div class="media-pair">
  ${voiceSection(r)}
  ${recordingSection(r)}
  </div>

  <section class="panel">
    <h2>Events</h2>
    ${events.length ? `<div style="overflow-x:auto"><table id="eventsTable"><thead><tr><th>Time</th><th>Event</th><th>Duration</th></tr></thead><tbody>
      ${events.map(e => `<tr data-kind="${e.kind}"><td class="num tc"><button class="seek" data-t="${e.t}" title="Play the screen recording from here" hidden>${stamp(e.t)}</button><span class="seek-off">${stamp(e.t)}</span></td><td>${esc(e.what)}</td><td class="num tc">${e.dur == null ? "–" : secs(e.dur)}</td></tr>`).join("")}
    </tbody></table></div>` : `<p class="small" style="margin:0">No look-aways, no missing face and no integrity events.</p>`}
  </section>

  <section class="panel">
    <h2>${r.voice?.used ? "Written notes" : "Answers"}</h2>
    ${(r.answers || []).map((a, i) => `<p class="q"><span class="qn">${i + 1}</span>${esc(a.question)}</p><div class="answer">${a.answer ? esc(a.answer) : `<span class="small">(no answer)</span>`}</div>${a.first_input_ms != null ? `<p class="small resp" style="margin:-8px 0 14px">Started typing after ${secs(a.first_input_ms)}, ${wordCount(a.answer)} words</p>` : ""}`).join("")}
    <h2 style="margin-top:28px">Coding task</h2>
    <p class="small">${esc(r.task)}</p>
    <pre class="codeview" id="codeOut" tabindex="0" aria-label="Submitted code">${esc(r.code)}</pre>
    ${r.code_first_edit_ms != null ? `<p class="small resp" style="margin:6px 0 0">First edit after ${secs(r.code_first_edit_ms)} into the coding task${r.code_changed === false ? ", code unchanged" : ""}</p>` : r.code_changed === false ? `<p class="small resp" style="margin:6px 0 0">Code unchanged from the starter code</p>` : ""}
    <p class="q">Notes</p>
    <div class="answer">${r.notes ? esc(r.notes) : `<span class="small">(no notes)</span>`}</div>
  </section>

  <div class="actions">
    <button class="btn secondary" id="dlBtn">Download data (JSON)</button>
    <button class="btn ghost" id="printBtn">Print</button>
    <a class="btn primary" href="#/room">Run another audition</a>
    ${openFileButton()}
  </div>`;

  wireRecording(app, r);
  app.querySelector("#dlBtn").onclick = () => {
    const blob = new Blob([JSON.stringify(r, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `audition-report-${r.created_at.slice(0, 16).replace(/[-:T]/g, "")}.json`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  app.querySelector("#printBtn").onclick = () => window.print();
  if (r.gaze_available) wireTooltip(app.querySelector("#timeline"), r, total);
  wireOpenFile(app);
}

function integrityText(i) {
  if (i.type === "paste") return { level: "review", short: `Large paste (${i.chars} characters, ${i.field})`, long: `Large paste at ${stamp(i.t)}: ${i.chars} characters into the ${i.field}.` };
  if (i.type === "left_page") return { level: "review", short: "Left the page", long: `Left the page at ${stamp(i.t)} for ${secs(i.duration_ms)}.` };
  if (i.type === "focus_lost") return { level: "info", short: "Window lost focus", long: `Window lost focus at ${stamp(i.t)} for ${secs(i.duration_ms)}.` };
  return { level: "info", short: i.type, long: `${i.type} at ${stamp(i.t)}` };
}

function runsOf(r, total) {
  const { runs } = segment(r.samples || []);
  if (runs.length) runs[runs.length - 1].end = total;
  return runs;
}

function timelineSvg(r, total) {
  const X = t => (t / total) * 1000;
  const runs = runsOf(r, total);
  const segs = runs.map(run => `<rect class="seg" data-label="${run.label}" x="${X(run.start).toFixed(2)}" y="22" width="${Math.max(0.6, X(run.end) - X(run.start)).toFixed(2)}" height="44" fill="${FILL[run.label] || FILL.no_face}"/>`).join("");
  const marks = (r.integrity || []).map(i => `<rect class="imark" x="${(X(i.t) - 1.5).toFixed(2)}" y="72" width="${Math.max(3, X(i.duration_ms || 0)).toFixed(2)}" height="8" fill="${INK}"/>`).join("");
  const ts = r.phases?.technical_start_ms;
  const phase = ts && ts < total
    ? `<line x1="${X(ts).toFixed(2)}" x2="${X(ts).toFixed(2)}" y1="14" y2="70" stroke="${INK}" stroke-width="2" vector-effect="non-scaling-stroke"/>`
    : "";
  const label = ts && ts < total
    ? `<span class="tl-phase" style="left:${Math.min(85, Math.max(15, (ts / total) * 100)).toFixed(1)}%">Coding task starts</span>`
    : "";
  return `${label}<svg viewBox="0 0 1000 84" preserveAspectRatio="none" role="img" aria-label="Gaze timeline over ${stamp(total)} minutes"><rect x="0" y="22" width="1000" height="44" fill="${TRACK}"/>${segs}${marks}${phase}</svg>`;
}

function wireTooltip(box, r, total) {
  if (!box) return;
  const svg = box.querySelector("svg");
  const tip = document.createElement("div");
  tip.className = "tl-tip"; tip.hidden = true; box.append(tip);
  const runs = runsOf(r, total);
  const show = e => {
    const rect = svg.getBoundingClientRect();
    const frac = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const t = frac * total;
    const run = runs.find(x => t >= x.start && t <= x.end);
    if (!run) { tip.hidden = true; return; }
    const near = (r.integrity || []).find(i => Math.abs(i.t - t) <= total * 0.015);
    tip.textContent = `${stamp(run.start)}–${stamp(run.end)}  ${LABEL_TEXT[run.label] || run.label}, ${secs(run.end - run.start)}${near ? `. ${integrityText(near).short}` : ""}`;
    tip.style.left = `${Math.min(80, Math.max(20, frac * 100))}%`;
    tip.hidden = false;
  };
  svg.addEventListener("pointermove", show);
  svg.addEventListener("pointerdown", show);
  svg.addEventListener("pointerleave", () => { tip.hidden = true; });
}

// A reviewer can open a report file (the JSON from "Download data") that a candidate sent.
function openFileButton() {
  return `<label class="btn ghost" style="margin:0">Open a report file<input type="file" id="openFile" accept="application/json,.json" hidden></label>`;
}
function wireOpenFile(app) {
  const input = app.querySelector("#openFile");
  if (!input) return;
  input.onchange = async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const r = JSON.parse(await file.text());
      if (!r || r.version !== 1 || !Array.isArray(r.answers)) throw new Error("not an Audition report");
      store.saveResult(r);
      renderReport(app);
      flash("Report opened.");
    } catch (error) {
      flash(`Could not open that file (${error.message}).`);
    }
  };
}

function wordCount(text) { return (String(text || "").trim().match(/\S+/g) || []).length; }

// Voice interview with Sam (ElevenLabs): the transcript, with times on the audition clock.
function voiceSection(r) {
  const lines = r.transcript || [];
  if (!r.voice && !lines.length) return "";
  const head = `<h2>Interview transcript</h2>`;
  if (!lines.length) {
    return `<section class="panel">${head}<p class="notice warn" style="margin:0">No voice interview${r.voice?.error ? `: ${esc(r.voice.error)}` : "."} The candidate typed the answers.</p></section>`;
  }
  return `<section class="panel" id="transcriptSection">${head}
    <p class="small">Sam, the AI interviewer (ElevenLabs), asked the questions; the candidate answered out loud.${r.voice?.simulated ? " <b>Simulated conversation (demo mode).</b>" : ""}${r.voice?.conversation_id && !r.voice?.simulated ? ` Conversation ID ${esc(r.voice.conversation_id)}.` : ""}</p>
    <div class="tscript" tabindex="0" aria-label="Transcript">${lines.map(l => `<p class="tl ${l.source === "ai" ? "ai" : "user"}"><span class="tc"><button class="seek" data-t="${l.t}" hidden>${stamp(l.t)}</button><span class="seek-off">${stamp(l.t)}</span></span><span class="tx"><b>${l.source === "ai" ? "Sam" : "Candidate"}</b> ${esc(l.text)}</span></p>`).join("")}</div>
  </section>`;
}

// Screen + voice recording (kept in this browser, not in the JSON file).
function recordingSection(r) {
  const rec = r.recording;
  if (!rec) return "";
  if (rec.none) return `<section class="panel"><h2>Screen recording</h2><p class="small" style="margin:0">No screen recording (${esc(rec.reason)}).</p></section>`;
  return `<section class="panel" id="recSection"><h2>Screen recording</h2>
    <p class="small">Entire screen${rec.has_audio ? " with the candidate's voice" : ""}, ${(rec.bytes / 1e6).toFixed(1)} MB, stored only in this browser. Click a time in the transcript or the events to jump there.</p>
    <video id="recVideo" class="recvideo" controls playsinline preload="metadata"></video>
    <p class="small" id="recMissing" hidden>The recording is not in this browser (it stays on the device where the audition ran).</p>
    <div class="actions" style="margin-top:10px"><button class="btn secondary" id="recDl" hidden>Download recording</button></div>
  </section>`;
}

async function wireRecording(app, r) {
  if (!r.recording || r.recording.none) return;
  const blob = await loadRecording();
  const video = app.querySelector("#recVideo");
  if (!video) return;
  if (!blob) { video.hidden = true; app.querySelector("#recMissing").hidden = false; return; }
  const url = URL.createObjectURL(blob);
  video.src = url;
  video.dataset.bytes = String(blob.size);
  video.addEventListener("loadedmetadata", () => { if (video.currentTime === 0) video.currentTime = 0.1; }, { once: true }); // show the first frame
  const dl = app.querySelector("#recDl");
  dl.hidden = false;
  dl.onclick = () => {
    const a = document.createElement("a");
    a.href = url; a.download = `audition-recording-${r.created_at.slice(0, 16).replace(/[-:T]/g, "")}.${/mp4/.test(blob.type) ? "mp4" : "webm"}`;
    document.body.append(a); a.click(); a.remove();
  };
  app.querySelectorAll(".seek").forEach(b => {
    b.hidden = false;
    b.nextElementSibling?.classList?.contains("seek-off") && (b.nextElementSibling.hidden = true);
    b.onclick = () => {
      video.currentTime = Math.max(0, Number(b.dataset.t) / 1000 - 1);
      video.play().catch(() => {});
      video.scrollIntoView({ behavior: "smooth", block: "center" });
    };
  });
}
