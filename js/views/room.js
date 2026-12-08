// Candidate room: consent -> camera + model -> calibration -> questions -> coding task -> report.
import { store } from "../store.js";
import { esc, clock, flash, params } from "../ui.js";
import { createMediaPipeEngine, createStubEngine } from "../gaze/engines.js";
import { GazeMonitor, LABEL_TEXT } from "../gaze/monitor.js";
import { calibrate, DEFAULT_BOX, smooth, summarize, reviewFlags } from "../gaze/logic.js";
import { startVoice, APP_MESSAGES } from "../voice.js";
import { screenSupported, startScreenCapture, startRecording, stopStreams } from "../recorder.js";
import { saveRecording, clearRecording } from "../media-store.js";
import { STATE, INK, INK_3, NO_FACE } from "../brand.js";

const PASTE_FLAG_CHARS = 80;
const andList = items => { const x = items.filter(Boolean); return x.length < 2 ? x.join("") : `${x.slice(0, -1).join(", ")} and ${x[x.length - 1]}`; };
const FOCUS_FLAG_MS = 2000;
const TYPING_GRACE_MS = 1500; // looking down within 1.5 s of a key press is a keyboard glance, not a look-away

export function renderRoom(app) {
  const cfg = store.config();
  const fast = params.fast;
  const DUR = { behavioral: (fast ? 18 : cfg.behavioralSeconds) * 1000, technical: (fast ? 16 : cfg.technicalSeconds) * 1000 };
  const CAL = fast ? { settle: 250, collect: 450 } : { settle: 650, collect: 1000 };
  const S = {
    useStub: params.engine === "stub", engine: null, monitor: null, stream: null, gaze: false,
    phase: "consent", t0: null, phaseStart: null, technicalAt: null, calibrated: false, box: DEFAULT_BOX,
    answers: cfg.behavioral.map(() => ""), code: cfg.starter, notes: "", integrity: [],
    hiddenAt: null, blurAt: null, timer: null, dead: false, lastCount: 0, lastKeyAt: -1e9, firstInput: {},
    name: "", voiceWanted: params.voice !== "off", voice: null, voiceState: "off", voiceError: null, transcript: [],
    voiceEnded: null, audio: { micPeak: 0, samPeak: 0, micMs: 0, samMs: 0 }, meter: null, capture: null, recorder: null, screenState: params.screen === "off" ? "off" : "none",
  };
  const canShare = () => params.screen === "stub" || (params.screen === "on" && screenSupported());
  const rel = () => (S.t0 === null ? 0 : performance.now() - S.t0);

  app.innerHTML = `
  ${fast ? `<p class="notice warn testmode">Test mode: shortened timers.</p>` : ""}
  <h1 class="sr-only">Candidate room</h1>
  <ol class="steps-ind" id="stepInd" aria-label="Audition steps">
    ${["Consent", "Camera", "Calibrate", "Questions", "Code", "Done"].map((n, i) => `<li><span class="n">${i + 1}</span><span class="name">${n}</span></li>`).join("")}
  </ol>
  <div class="roombar" id="roombar">
    <div class="rb-phase"><span class="rb-step" id="rbPhase">Not started</span><strong class="rb-timer" id="rbTimer">–:––</strong></div>
    <span class="rb-count" id="rbCount" hidden>Look-aways: <b id="rbCountN">0</b></span>
    <span class="vchip" id="vchip" hidden><span class="vdot"></span><span id="vchipText">Sam</span><span class="vmeter" title="Sound level: your microphone while Sam listens, Sam's voice while Sam speaks" aria-hidden="true"><i></i></span></span>
    <span class="rchip" id="rchip" hidden title="Screen and voice are being recorded on this device"><span class="rdot"></span>REC</span>
    <div class="chip" id="chip" role="status" aria-live="polite"><span class="dot"></span><span id="chipText">Camera off</span></div>
  </div>
  <div class="room-grid">
    <aside class="card cam-card" aria-label="Camera and gaze check">
      <div>
        <div class="cam" id="cam"><video id="video" playsinline muted autoplay></video><div class="cam-off" id="camOff">Camera off</div><canvas id="overlay"></canvas></div>
      </div>
      <div class="cam-info">
        <canvas id="gazemap" class="gazemap" width="300" height="210" role="img" aria-label="Gaze map: the box is the screen, the dot is where you look"></canvas>
        <dl class="kv"><dt>Model</dt><dd id="srcText">Not loaded</dd><dt>Calibration</dt><dd id="calText">Not yet</dd></dl>
        <button class="linkish bigtoggle" id="bigBtn" type="button">Larger camera view</button>
      </div>
      <details class="howto">
        <summary>How the gaze check works</summary>
        <p>A face model finds 478 points on your face, including the irises, about 10 times a second, here on your device.
        Head turn plus iris position give one gaze point (the dot). The box is your screen, learned from the 5-dot calibration.
        Video never leaves this device.</p>
        <p class="nums" id="nums"></p>
      </details>
    </aside>
    <div class="card stage" id="stage"></div>
  </div>`;

  const $ = s => app.querySelector(s);
  const stage = $("#stage"), video = $("#video"), overlay = $("#overlay"), gazemap = $("#gazemap");

  /* ---------- stages ---------- */
  function stageConsent() {
    S.phase = "consent"; app.dataset.phase = "consent";
    stage.innerHTML = `
      <h2>${esc(cfg.role)} at ${esc(cfg.company)}</h2>
      <p class="lede">About ${minutes(DUR.behavioral + DUR.technical)}: ${cfg.behavioral.length} question${cfg.behavioral.length === 1 ? "" : "s"}, then a small coding task.</p>
      <ul class="facts-list">
        ${S.voiceWanted ? `<li>Sam, an AI interviewer, talks with you (voice runs through ElevenLabs).</li>` : ""}
        ${S.screenState !== "off" && canShare() ? `<li>Your screen and voice are recorded for the reviewer.</li>` : ""}
        <li>The camera checks where you look. Video is never uploaded.</li>
        <li>A person makes every decision.</li>
      </ul>
      ${S.voiceWanted ? `<label for="candName">Your name<input id="candName" class="field" autocomplete="name" value="${esc(S.name)}"></label>` : ""}
      <label class="check"><input type="checkbox" id="consent"> <span>I agree to ${andList(["the gaze check", S.voiceWanted && "the voice interview", S.screenState !== "off" && canShare() && "the recording"])}.</span></label>
      <div class="actions">
        <button class="btn primary" id="startBtn" disabled>Start</button>
      </div>
      <p class="small" style="margin-top:10px">${S.useStub
        ? "Simulated camera (demo mode)."
        : `No camera? <button class="linkish" id="useSim">Use simulated camera (demo mode)</button>`}</p>`;
    const consent = $("#consent"), start = $("#startBtn"), nameEl = $("#candName");
    const ready = () => { S.name = nameEl ? nameEl.value.trim() : ""; start.disabled = !consent.checked || (S.voiceWanted && !S.name); };
    consent.onchange = ready;
    if (nameEl) nameEl.oninput = ready;
    start.onclick = () => startCamera();
    const sim = $("#useSim");
    if (sim) sim.onclick = () => { S.useStub = true; stageConsent(); $("#consent").checked = true; $("#consent").onchange(); };
  }

  function stageBusy(text) {
    app.dataset.phase = "starting";
    stage.innerHTML = `<h2>Getting ready</h2><p class="status-line"><span class="spinner" aria-hidden="true"></span><span id="busyText">${esc(text)}</span></p>`;
  }

  function stageError(text) {
    S.phase = "error"; app.dataset.phase = "error";
    stage.innerHTML = `
      <h2>The gaze check could not start</h2>
      <p class="notice err" id="errText">${esc(text)}</p>
      <div class="actions">
        <button class="btn primary" id="simBtn">Use simulated camera (demo mode)</button>
        <button class="btn secondary" id="retryBtn">Try again</button>
        <button class="btn ghost" id="noGazeBtn">Continue without gaze check</button>
      </div>`;
    $("#simBtn").onclick = () => { S.useStub = true; startCamera(); };
    $("#retryBtn").onclick = () => startCamera();
    $("#noGazeBtn").onclick = () => { S.gaze = false; stopGaze(); setChip(null, "Gaze check off"); $("#calText").textContent = "Not used"; stageCalibrated(); };
  }

  function stageReady() {
    S.phase = "ready"; app.dataset.phase = "ready";
    stage.innerHTML = `
      <h2>Camera ready</h2>
      <p>Sit as usual. Optional: turn your head left and right.</p>
      <ul class="selfcheck" id="selfcheck">
        <li data-k="face"><span class="tick" aria-hidden="true"></span>Face found</li>
        <li data-k="left"><span class="tick" aria-hidden="true"></span>Turn to your left</li>
        <li data-k="right"><span class="tick" aria-hidden="true"></span>Turn to your right</li>
      </ul>
      <p>Next, look at 5 dots, one after another (about ${Math.round((CAL.settle + CAL.collect) * 5 / 1000)} seconds).</p>
      <div class="actions">
        <button class="btn primary" id="calBtn">Start calibration</button>
        <button class="btn ghost" id="skipBtn">Skip calibration</button>
      </div>`;
    $("#calBtn").onclick = () => runCalibration();
    $("#skipBtn").onclick = () => { setCalibration(null, "Skipped (default box)"); stageCalibrated(); };
  }

  function stageCalibrated() {
    S.phase = "calibrated"; app.dataset.phase = "ready";
    stage.innerHTML = `
      ${S.gaze ? `<p class="notice ok" id="calNotice">${S.calibrated ? "Calibrated." : "Using the default screen box."}</p>` : `<p class="notice warn" id="calNotice">The gaze check is off for this audition.</p>`}
      <h2 style="margin-top:16px">Ready when you are</h2>
      <p>The timer starts with the first question.${S.voiceWanted ? " Allow the microphone when asked." : ""}</p>
      ${S.screenState === "off" ? "" : canShare()
        ? `<p class="small" id="shareHint">Your browser asks what to share: choose <b>Entire screen</b>.</p>`
        : `<p class="small">Screen recording needs a computer, so this device records camera and voice only.</p>`}
      <p class="notice err" id="shareErr" hidden></p>
      <div class="actions">
        <button class="btn primary" id="goBtn">${S.screenState !== "off" && canShare() ? "Share screen and begin" : "Begin audition"}</button>
        <button class="btn ghost" id="recalBtn">Calibrate again</button>
        ${S.screenState !== "off" && canShare() ? `<button class="linkish" id="noShareBtn">Begin without screen recording</button>` : ""}
      </div>`;
    $("#goBtn").onclick = () => begin(S.screenState !== "off" && canShare());
    $("#recalBtn").onclick = () => runCalibration();
    const noShare = $("#noShareBtn");
    if (noShare) noShare.onclick = () => { S.screenState = "skipped"; begin(false); };
  }

  function stageBehavioral() {
    app.dataset.phase = "behavioral";
    const talk = S.voiceState !== "off";
    stage.innerHTML = `
      <h2>Tell us how you work</h2>
      <p class="small" id="modeHint">${talk ? "Answer out loud. Notes are optional." : "A few sentences each."}</p>
      ${talk ? transcriptBox() : ""}
      ${cfg.behavioral.map((q, i) => `
        <div class="qblock"><label for="ans-${i}"><span class="small">Question ${i + 1}</span><br>${esc(q)}</label>
        <textarea class="field" id="ans-${i}" data-field="answer ${i + 1}" rows="${talk ? 2 : 4}" placeholder="${talk ? "Notes (optional)" : ""}">${esc(S.answers[i])}</textarea></div>`).join("")}
      <div class="actions"><button class="btn primary" id="nextBtn">Continue to coding task</button></div>`;
    stage.querySelectorAll("textarea").forEach((t, i) => { t.oninput = () => { S.answers[i] = t.value; }; });
    $("#nextBtn").onclick = () => toTechnical();
  }

  function stageTechnical() {
    app.dataset.phase = "technical";
    stage.innerHTML = `
      <h2>Fix the function</h2>
      <p class="task">${esc(cfg.task)}</p>
      ${S.voiceState !== "off" ? transcriptBox() : ""}
      <label for="code" style="margin-top:16px">Code <span class="small">(Esc, then Tab, leaves the editor)</span></label>
      <textarea id="code" class="field code" data-field="code editor" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" wrap="off" rows="10">${esc(S.code)}</textarea>
      <label for="notes" style="margin-top:14px">Notes</label>
      <textarea id="notes" class="field" data-field="notes" rows="3" placeholder="What was wrong and how you fixed it">${esc(S.notes)}</textarea>
      <div class="actions"><button class="btn primary" id="submitBtn">Submit audition</button></div>`;
    const code = $("#code"), notes = $("#notes");
    let escaped = false;
    code.addEventListener("keydown", e => {
      if (e.key === "Escape") { escaped = true; return; }
      if (e.key === "Tab" && !e.shiftKey && !escaped) {
        e.preventDefault();
        code.setRangeText("    ", code.selectionStart, code.selectionEnd, "end");
        S.code = code.value;
      }
      if (e.key !== "Tab") escaped = false;
    });
    code.oninput = () => { S.code = code.value; };
    notes.oninput = () => { S.notes = notes.value; };
    $("#submitBtn").onclick = () => submit("button");
  }

  /* ---------- camera, model, monitor ---------- */
  async function startCamera() {
    stopGaze();
    S.gazeError = null;
    S.phase = "starting";
    try {
      if (S.useStub) {
        stageBusy("Starting simulated camera…");
        S.engine = createStubEngine();
        $("#camOff").textContent = "Simulated camera";
        $("#camOff").classList.add("sim");
      } else {
        if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
          throw new Error(window.isSecureContext
            ? "This browser does not allow camera access (common in in-app browsers, e.g. inside Gmail or Instagram). Open the link in Safari or Chrome."
            : "The camera needs a secure (https) page. Open https://jonasjuchelka.com/audition/ instead.");
        }
        stageBusy("Asking for the camera…");
        const modelP = createMediaPipeEngine({ onStatus: t => { const b = $("#busyText"); if (b && S.stream) b.textContent = t; } });
        modelP.catch(() => {}); // handled below
        try {
          S.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
        } catch (error) {
          modelP.then(engine => engine.close(), () => {});
          throw new Error(cameraMessage(error));
        }
        video.srcObject = S.stream;
        await video.play().catch(() => {});
        await waitForVideo(video);
        const fitPreview = () => { if (video.videoWidth) $("#cam").style.aspectRatio = `${video.videoWidth} / ${video.videoHeight}`; };
        fitPreview();
        video.onresize = fitPreview; // phone rotated: the camera frame changes shape
        $("#camOff").hidden = true;
        stageBusy("Loading the gaze model (about 4 MB, first time only)…");
        S.engine = await modelP;
      }
      if (S.dead) return stopGaze();
      $("#srcText").textContent = S.engine.name === "stub" ? "Simulated camera" : `Face Landmarker (${S.engine.source})`;
      S.monitor = new GazeMonitor({
        engine: S.engine, video, canvas: overlay, onFrame,
        adjust: (label, now) => (label === "down" && now - S.lastKeyAt < TYPING_GRACE_MS ? "screen" : label),
      });
      S.monitor.box = S.box;
      S.monitor.start();
      S.gaze = true;
      stageReady();
    } catch (error) {
      console.warn("[room] start failed", error);
      stopGaze();
      stageError(error?.message || String(error));
    }
  }

  function stopGaze() {
    S.monitor?.stop(); S.monitor = null;
    try { S.engine?.close(); } catch { /* ignore */ }
    S.engine = null;
    S.stream?.getTracks().forEach(t => t.stop()); S.stream = null;
    if (video) video.srcObject = null;
  }

  /* ---------- calibration ---------- */
  async function runCalibration() {
    if (!S.monitor) return;
    S.phase = "calibrating";
    const layer = document.createElement("div");
    layer.className = "calib"; layer.setAttribute("role", "dialog"); layer.setAttribute("aria-label", "Calibration");
    layer.innerHTML = `<div class="calib-text">Look at the dot<span id="calStep">1 of 5</span></div><div class="calib-dot"></div><button class="btn ghost calib-skip">Skip</button>`;
    document.body.append(layer);
    const dot = layer.querySelector(".calib-dot");
    let skipped = false;
    layer.querySelector(".calib-skip").onclick = () => { skipped = true; };
    // Screen positions (fractions) and the matching stub target (+x = candidate's left).
    const targets = [[0.5, 0.5], [0.1, 0.14], [0.9, 0.14], [0.9, 0.86], [0.1, 0.86]];
    const points = [];
    for (let i = 0; i < targets.length && !skipped && !S.dead; i++) {
      const [fx, fy] = targets[i];
      dot.style.left = `${fx * 100}%`; dot.style.top = `${fy * 100}%`;
      layer.querySelector("#calStep").textContent = `${i + 1} of ${targets.length}`;
      S.engine?.setTarget?.({ x: (0.5 - fx) * 2, y: (fy - 0.5) * 2 });
      dot.classList.remove("collect");
      await sleep(CAL.settle);
      dot.classList.add("collect");
      if (!S.monitor) break;
      const bucket = [];
      S.monitor.collect = bucket;
      await sleep(CAL.collect);
      points.push(...bucket.filter(Boolean));
      if (S.monitor) S.monitor.collect = null;
    }
    S.engine?.setTarget?.(null);
    layer.remove();
    if (S.dead || S.gazeError) return;
    if (skipped) setCalibration(null, "Skipped (default box)");
    else {
      const box = calibrate(points);
      if (box) setCalibration(box, `5-point (${points.length} frames)`);
      else { setCalibration(null, "Failed, default box"); flash("Calibration needs a visible face. Using the default box."); }
    }
    stageCalibrated();
  }

  function setCalibration(box, text) {
    S.calibrated = Boolean(box);
    S.box = box || DEFAULT_BOX;
    if (S.monitor) S.monitor.box = S.box;
    $("#calText").textContent = text;
  }

  /* ---------- audition ---------- */
  // "Share screen and begin": ask for the screen (needs this click), start recording, start the voice interviewer.
  async function begin(share) {
    const go = $("#goBtn"); if (go) go.disabled = true;
    if (share) {
      try {
        S.capture = await startScreenCapture({ stub: params.screen === "stub" });
        S.screenState = "shared";
        S.capture.screen.getVideoTracks()[0]?.addEventListener("ended", () => {
          if (S.phase === "behavioral" || S.phase === "technical") {
            S.integrity.push({ type: "screen_share_stopped", t: Math.round(rel()) });
            flash("Screen sharing stopped. The timer continues; this is noted for the reviewer.");
          }
        });
      } catch (error) {
        if (go) go.disabled = false;
        const box = $("#shareErr"); box.textContent = error.message; box.hidden = false;
        return;
      }
    }
    startAudition();
  }

  function startVoiceInterview() {
    if (!S.voiceWanted) return;
    S.voiceState = "connecting"; setVoiceChip();
    let endedResolve; S.voiceEnded = new Promise(r => { endedResolve = r; });
    startVoice({
      stub: params.voice === "stub",
      dynamicVariables: {
        candidate_name: S.name || "there", company: cfg.company, role: cfg.role,
        behavioral_questions: cfg.behavioral.map((q, i) => `${i + 1}. ${q}`).join("\n"),
        coding_task: `${cfg.task}\n\n${cfg.starter}`,
      },
      onMessage: m => {
        if (Object.values(APP_MESSAGES).includes(m.text)) return;
        S.transcript.push({ t: Math.round(rel()), source: m.source, text: m.text });
        renderTranscript();
      },
      onMode: mode => { if (S.voiceState !== "ended") { S.voiceState = mode === "speaking" ? "speaking" : "listening"; setVoiceChip(); } },
      onEnd: () => { const early = S.phase === "behavioral" || S.phase === "technical"; S.voiceState = "ended"; setVoiceChip(); endedResolve(); if (early && !S.voiceError) voiceFailed("The voice interview ended early."); },
      onError: text => console.warn("[voice]", text),
    }).then(v => {
      if (S.dead || S.phase === "done") { v.end(); return; }
      S.voice = v; S.conversationId = v.id();
      if (S.voiceState === "connecting") { S.voiceState = "listening"; setVoiceChip(); }
      startMeter();
    }).catch(error => { endedResolve(); voiceFailed(error.message); });
  }

  // Sound levels: the meter in the Sam chip shows that the microphone hears the candidate and that Sam's voice plays.
  function startMeter() {
    const bar = $("#vchip .vmeter i");
    S.meter = setInterval(() => {
      if (!S.voice?.levels) return;
      const { input, output } = S.voice.levels();
      const a = S.audio;
      a.micPeak = Math.max(a.micPeak, input); a.samPeak = Math.max(a.samPeak, output);
      if (input > 0.02) a.micMs += 100;
      if (output > 0.02) a.samMs += 100;
      const lvl = S.voiceState === "speaking" ? output : input;
      if (bar) bar.style.width = `${Math.min(100, Math.round(lvl * 250))}%`;
    }, 100);
  }
  function stopMeter() { clearInterval(S.meter); S.meter = null; }

  function voiceFailed(message) {
    S.voiceError = message; S.voiceState = "off"; setVoiceChip();
    if (S.phase === "behavioral") stageBehavioral(); else if (S.phase === "technical") stageTechnical();
    flash(`${message} Type your answers instead.`);
  }

  function setVoiceChip() {
    const el = $("#vchip"); if (!el) return;
    el.hidden = S.voiceState === "off" || S.voiceState === "ended";
    el.dataset.state = S.voiceState;
    $("#vchipText").textContent = S.voiceState === "connecting" ? "Sam connecting…" : S.voiceState === "speaking" ? "Sam speaking" : "Sam listening";
  }

  function transcriptBox() {
    return `<div class="transcript" id="transcript" tabindex="0" aria-live="polite" aria-label="Live transcript"><p class="small" style="margin:0">Live transcript</p><div id="tlines"></div></div>`;
  }
  function renderTranscript() {
    const box = $("#tlines"); if (!box) return;
    box.innerHTML = S.transcript.slice(-6).map(l => `<p class="tl ${l.source}"><b>${l.source === "ai" ? "Sam" : "You"}</b> ${esc(l.text)}</p>`).join("");
    box.parentElement.scrollTop = box.parentElement.scrollHeight;
  }

  function startAudition() {
    S.engine?.reset?.();
    S.t0 = performance.now();
    S.monitor?.record(S.t0);
    if (S.capture) {
      try { S.recorder = startRecording(S.capture); $("#rchip").hidden = false; }
      catch (error) { flash(`Screen recording could not start: ${error.message}`); S.screenState = "failed"; }
    }
    app.dataset.recording = S.recorder ? "on" : S.capture ? "failed" : "none";
    S.phase = "behavioral"; S.phaseStart = S.t0;
    startVoiceInterview();
    $("#rbPhase").textContent = "Questions";
    $("#rbCount").hidden = !S.gaze;
    stageBehavioral();
    stage.addEventListener("paste", onPaste);
    stage.addEventListener("keydown", onKey);
    stage.addEventListener("input", onInput);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    S.timer = setInterval(tick, 250);
    tick();
    window.scrollTo({ top: 0 });
  }

  function toTechnical() {
    if (S.phase !== "behavioral") return;
    S.technicalAt = rel();
    S.phase = "technical"; S.phaseStart = performance.now();
    $("#rbPhase").textContent = "Coding task";
    S.voice?.send(APP_MESSAGES.technical);
    stageTechnical();
    window.scrollTo({ top: 0 });
  }

  function tick() {
    if (S.phase !== "behavioral" && S.phase !== "technical") return;
    const left = DUR[S.phase] - (performance.now() - S.phaseStart);
    $("#rbTimer").textContent = clock(left);
    $("#roombar").classList.toggle("low", left < 10000);
    if (S.monitor) {
      const n = liveCount();
      if (n !== S.lastCount) { S.lastCount = n; $("#rbCountN").textContent = n; }
    }
    if (left <= 0) { if (S.phase === "behavioral") toTechnical(); else submit("time"); }
  }

  function liveCount() {
    const raw = S.monitor.samples;
    if (raw.length < 3) return 0;
    const labels = smooth(raw.map(s => s.label));
    return summarize(raw.map((s, i) => ({ t: s.t, label: labels[i] }))).look_away_count;
  }

  function onKey() { S.lastKeyAt = performance.now(); }
  // How quickly the candidate starts: first edit per field, measured from the start of its part.
  function onInput(e) {
    const field = e.target?.dataset?.field;
    if (!field || S.firstInput[field] !== undefined) return;
    const partStart = S.phase === "technical" ? S.technicalAt ?? 0 : 0;
    S.firstInput[field] = Math.round(rel() - partStart);
  }
  function onPaste(e) {
    const text = e.clipboardData?.getData("text") ?? "";
    if (text.length >= PASTE_FLAG_CHARS) {
      S.integrity.push({ type: "paste", t: Math.round(rel()), chars: text.length, field: e.target?.dataset?.field || "answer" });
      flash(`Large paste noted (${text.length} characters).`);
    }
  }
  function onVisibility() {
    if (document.visibilityState === "hidden") {
      if (S.hiddenAt === null) { S.hiddenAt = rel(); S.monitor?.mark("no_face"); }
    } else if (S.hiddenAt !== null) {
      S.integrity.push({ type: "left_page", t: Math.round(S.hiddenAt), duration_ms: Math.round(rel() - S.hiddenAt) });
      S.hiddenAt = null;
    }
  }
  function onBlur() { if (document.visibilityState === "visible" && S.blurAt === null) S.blurAt = rel(); }
  function onFocus() {
    if (S.blurAt === null) return;
    const d = rel() - S.blurAt;
    if (d >= FOCUS_FLAG_MS && S.hiddenAt === null) S.integrity.push({ type: "focus_lost", t: Math.round(S.blurAt), duration_ms: Math.round(d) });
    S.blurAt = null;
  }
  function detachAudition() {
    clearInterval(S.timer); S.timer = null;
    stage.removeEventListener("paste", onPaste);
    stage.removeEventListener("keydown", onKey);
    stage.removeEventListener("input", onInput);
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("blur", onBlur);
    window.removeEventListener("focus", onFocus);
  }

  async function submit(reason) {
    if (S.phase !== "behavioral" && S.phase !== "technical") return;
    const end = Math.round(rel());
    if (S.phase === "behavioral") S.technicalAt = end;
    if (S.hiddenAt !== null) onVisibility();
    S.phase = "done";
    detachAudition();
    const raw = S.monitor ? S.monitor.stopRecording() : [];
    app.dataset.phase = "finishing";
    stage.innerHTML = `<h2>Finishing</h2><p class="status-line"><span class="spinner" aria-hidden="true"></span><span>Saving your audition${S.voice ? " and saying goodbye" : ""}…</span></p>`;
    // Let Sam say goodbye (the agent ends the call itself), but never wait long.
    if (S.voice) {
      S.voice.send(APP_MESSAGES.wrapUp);
      await Promise.race([S.voiceEnded, sleep(fast ? 2500 : 9000)]);
      await S.voice.end();
    }
    stopMeter();
    let recording = null;
    if (S.recorder) {
      const blob = await S.recorder.stop();
      if (blob && blob.size) {
        const saved = await saveRecording(blob);
        recording = { bytes: blob.size, mime: blob.type, duration_ms: end, surface: S.capture?.surface || null, has_audio: Boolean(S.capture?.mic), saved };
      }
    }
    if (!recording) await clearRecording();
    stopStreams(S.capture?.screen, S.capture?.mic);
    $("#rchip").hidden = true;
    const labels = smooth(raw.map(s => s.label));
    const samples = raw.map((s, i) => ({ ...s, label: labels[i] }));
    const summary = summarize(samples);
    const result = {
      version: 1,
      created_at: new Date().toISOString(),
      company: cfg.company, role: cfg.role, candidate_name: S.name.trim() || null,
      engine: S.gaze && S.engine ? { name: S.engine.name, source: S.engine.source, delegate: S.engine.delegate || null } : null,
      calibration: S.gaze ? (S.calibrated ? { ...S.box } : { default: true, ...DEFAULT_BOX }) : null,
      phases: { technical_start_ms: Math.round(S.technicalAt ?? end), end_ms: end },
      durations_ms: DUR, submitted_by: reason, test_mode: fast,
      answers: cfg.behavioral.map((q, i) => ({ question: q, answer: S.answers[i] || "", first_input_ms: S.firstInput[`answer ${i + 1}`] ?? null })),
      task: cfg.task, code: S.code, notes: S.notes,
      code_first_edit_ms: S.firstInput["code editor"] ?? null, code_changed: S.code !== cfg.starter,
      gaze_available: S.gaze && samples.length > 0 && summary.on_screen_pct !== null,
      samples, summary,
      gaze_flags: S.gaze && samples.length ? reviewFlags(summary) : [{ level: "info", text: "Gaze check unavailable: the camera was not used." }],
      integrity: S.integrity,
      gaze_error: S.gazeError || null,
      voice: {
        used: S.voiceWanted && !S.voiceError && S.transcript.length > 0, simulated: params.voice === "stub", conversation_id: S.conversationId || null, error: S.voiceError,
        audio: S.voice ? { mic_peak: +S.audio.micPeak.toFixed(3), sam_peak: +S.audio.samPeak.toFixed(3), mic_active_s: +(S.audio.micMs / 1000).toFixed(1), sam_active_s: +(S.audio.samMs / 1000).toFixed(1) } : null,
      },
      transcript: S.transcript,
      recording: recording || { none: true, reason: S.screenState === "off" ? "off" : S.screenState === "skipped" ? "skipped by the candidate" : S.screenState === "failed" ? "this browser could not record" : canShare() ? "not available" : "needs a computer" },
    };
    if (S.gazeError) result.gaze_flags = [{ level: "info", text: `Gaze check stopped${S.gazeError.t != null ? ` at ${Math.floor(S.gazeError.t / 60000)}:${String(Math.floor(S.gazeError.t / 1000) % 60).padStart(2, "0")}` : ""}: the browser could not run the face model.` }, ...result.gaze_flags];
    store.saveResult(result);
    stopGaze();
    location.hash = "#/report";
  }

  /* ---------- live display ---------- */
  // Self-check on the "Camera ready" screen: ticks once the steady label has been seen.
  function tickSelfCheck(label) {
    const key = label === "screen" ? "face" : label;
    const li = stage.querySelector(`#selfcheck li[data-k="${key}"]`);
    if (li && !li.classList.contains("done")) { li.classList.add("done"); li.setAttribute("aria-label", `${li.textContent}: done`); }
  }

  // The chip shows a 5-frame majority (0.5 s), like the recorded data, so it does not flicker at the box edge.
  const recent = [];
  function steady(label) {
    recent.push(label); if (recent.length > 5) recent.shift();
    const n = {}; let best = label;
    for (const l of recent) { n[l] = (n[l] || 0) + 1; if (n[l] > (n[best] || 0)) best = l; }
    return best;
  }
  function onFrame({ label: frameLabel, raw, point, f, error }) {
    if (error && !S.gazeError) onGazeError(error);
    const label = steady(frameLabel);
    if (S.phase === "ready") tickSelfCheck(label);
    if (S.gazeError) setChip(null, "Gaze check stopped (browser error)");
    else if (S.phase === "calibrating") setChip("screen", "Calibrating…");
    else if (raw === "down" && frameLabel === "screen" && label === "screen") setChip("screen", "Typing: keyboard glances are fine");
    else setChip(label, LABEL_TEXT[label]);
    drawMap(point, label);
    const nums = $("#nums");
    if (nums && nums.closest("details")?.open) {
      nums.textContent = f
        ? `head yaw ${f.yaw.toFixed(2)} · pitch ${f.pitch.toFixed(2)} · iris x ${f.irisX.toFixed(2)} · y ${f.irisY.toFixed(2)}`
        : "no face";
    }
  }

  // The model loaded but cannot run in this browser (e.g. no WebGL): say so instead of "Face not visible".
  function onGazeError(error) {
    S.gazeError = { t: S.t0 === null ? null : Math.round(rel()), message: String(error?.message || error).slice(0, 160) };
    const text = `The gaze model cannot run in this browser (${/too slow/.test(S.gazeError.message) ? "too slow on this device" : "graphics error"}). Try Safari or Chrome, or use the simulated camera.`;
    if (["ready", "calibrated", "calibrating"].includes(S.phase)) { document.querySelector(".calib")?.remove(); stopGaze(); stageError(text); }
    else flash(text);
  }

  let lastChip = "";
  function setChip(label, text) {
    const cls = label === "screen" ? "screen" : label && label !== "no_face" ? "away" : "";
    const key = cls + text;
    if (key === lastChip) return;
    lastChip = key;
    const chip = $("#chip");
    chip.className = `chip ${cls}`;
    $("#chipText").textContent = text;
  }

  function drawMap(point, label) {
    const c = gazemap, g = c.getContext("2d");
    const w = c.width, h = c.height, box = S.box;
    g.clearRect(0, 0, w, h);
    // View: the screen box sits in the middle, about 45% of the map. x is flipped so "left" is drawn on the left.
    const sx = (w * 0.45) / (2 * box.hx), sy = (h * 0.45) / (2 * box.hy);
    const X = x => w / 2 - (x - box.cx) * sx, Y = y => h / 2 + (y - box.cy) * sy;
    g.setLineDash([6, 5]); g.strokeStyle = INK; g.lineWidth = 2;
    g.strokeRect(X(box.cx + box.hx), Y(box.cy - box.hy), 2 * box.hx * sx, 2 * box.hy * sy);
    g.setLineDash([]);
    g.fillStyle = INK_3; g.font = "600 15px Archivo, system-ui, sans-serif"; g.textAlign = "center";
    g.fillText("screen", w / 2, Y(box.cy - box.hy) - 8);
    if (!point) { g.fillStyle = NO_FACE; g.fillText("no face", w / 2, h / 2 + 5); return; }
    const px = Math.max(10, Math.min(w - 10, X(point.x))), py = Math.max(10, Math.min(h - 10, Y(point.y)));
    g.beginPath(); g.arc(px, py, 9, 0, Math.PI * 2);
    g.fillStyle = STATE[label] || NO_FACE; g.fill();
    g.lineWidth = 2; g.strokeStyle = "#fff"; g.stroke();
  }

  // Larger camera view for presenting on a projector (remembered in this browser).
  const setBig = on => {
    app.classList.toggle("bigcam", on);
    $("#bigBtn").textContent = on ? "Smaller camera view" : "Larger camera view";
    try { localStorage.setItem("audition.bigcam", on ? "1" : "0"); } catch { /* ignore */ }
  };
  $("#bigBtn").onclick = () => setBig(!app.classList.contains("bigcam"));
  try { if (localStorage.getItem("audition.bigcam") === "1") setBig(true); } catch { /* ignore */ }

  // Step indicator follows app.dataset.phase, which every stage sets.
  const STEP = { consent: 0, starting: 1, error: 1, ready: 2, behavioral: 3, technical: 4, finishing: 5 };
  const stepItems = [...app.querySelectorAll("#stepInd li")];
  const syncSteps = () => {
    const at = STEP[app.dataset.phase] ?? 0;
    stepItems.forEach((li, i) => {
      li.classList.toggle("done", i < at);
      if (i === at) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
    });
  };
  const stepObserver = new MutationObserver(syncSteps);
  stepObserver.observe(app, { attributes: true, attributeFilter: ["data-phase"] });

  stageConsent();
  syncSteps();
  drawMap(null, "no_face");

  return () => {
    S.dead = true;
    stepObserver.disconnect();
    stopMeter();
    S.voice?.end();
    S.recorder?.stop();
    stopStreams(S.capture?.screen, S.capture?.mic);
    delete app.dataset.phase;
    delete app.dataset.recording;
    app.classList.remove("bigcam");
    detachAudition();
    stopGaze();
    document.querySelector(".calib")?.remove();
  };
}

function cameraMessage(error) {
  const name = error?.name || "";
  if (name === "NotAllowedError" || name === "SecurityError") return "Camera access was blocked. Allow the camera for this site in your browser settings, or continue with the simulated camera.";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "No camera was found on this device.";
  if (name === "NotReadableError") return "The camera is busy in another app. Close it there and try again.";
  return `The camera could not start (${name || error?.message || "unknown error"}).`;
}

function waitForVideo(video, ms = 8000) {
  if (video.readyState >= 2 && video.videoWidth) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("The camera did not deliver a picture.")), ms);
    video.addEventListener("loadeddata", () => { clearTimeout(t); resolve(); }, { once: true });
  });
}

function minutes(ms) {
  const m = Math.max(1, Math.round(ms / 60000));
  return `${m} minute${m === 1 ? "" : "s"}`;
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
