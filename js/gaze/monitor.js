// Runs the face engine on the camera video ~10 times per second, keeps timed gaze samples and draws the overlay.
import { features, gazePoint, classify, DEFAULT_BOX, LM } from "./logic.js";
import { EYE_RING_R, EYE_RING_L, FACE_OVAL } from "./mesh.js";

const COLORS = { screen: "#10b981", left: "#f59e0b", right: "#f59e0b", up: "#f59e0b", down: "#f59e0b", no_face: "#94a3b8" };

export class GazeMonitor {
  /** adjust(label, now) may relabel a frame before it is recorded (e.g. keyboard glances while typing). */
  constructor({ engine, video, canvas, fps = 10, onFrame = () => {}, adjust = null }) {
    Object.assign(this, { engine, video, canvas, fps, onFrame, adjust });
    this.maxFps = fps;
    this.box = DEFAULT_BOX; this.samples = []; this.running = false; this.t0 = null;
    this.collect = null; this.last = { label: "no_face", point: null, f: null };
  }

  start() {
    if (this.running) return;
    this.running = true;
    let lastTick = 0;
    const tick = now => {
      if (!this.running) return;
      if (now - lastTick >= 1000 / this.fps) { lastTick = now; this.step(now); }
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  step(now) {
    let lm = null;
    if (this.engine.broken) {
      // The model cannot run in this browser: stop calling it and report the error once per frame.
      this.last = { label: "no_face", raw: "no_face", point: null, f: null, lm: null, error: this.engine.lastError };
      if (this.t0 !== null) this.samples.push({ t: Math.round(now - this.t0), label: "no_face", x: null, y: null });
      this.draw(null, "no_face");
      this.onFrame(this.last);
      return;
    }
    const t = performance.now();
    try { lm = this.engine.detect(this.video, now); } catch (error) { if (!this.warned) { console.warn("[gaze] detect failed", error); this.warned = true; } }
    // Slow device (e.g. an older phone on CPU): lower the rate so typing stays smooth. Timestamps keep the maths right.
    // The first frames include one-off warm-up (shader compile), so they are skipped; the rate can also go back up.
    this.frames = (this.frames || 0) + 1;
    if (this.frames > 5) {
      const dt = performance.now() - t;
      this.cost = this.cost === undefined ? dt : 0.9 * this.cost + 0.1 * dt;
      // Far too slow to be useful (and it would freeze typing): treat like a model that cannot run.
      if (this.cost > 400 && this.frames > 10 && !this.engine.broken) {
        this.engine.broken = true;
        this.engine.lastError = new Error(`too slow on this device (${Math.round(this.cost)} ms per frame)`);
      }
      if (!this.rateAt || now - this.rateAt > 1000) {
        const budget = 1000 / this.fps;
        if (this.cost > 0.6 * budget && this.fps > 4) { this.fps = Math.max(4, this.fps - 2); this.rateAt = now; console.info(`[gaze] slow device: ${this.fps} fps`); }
        else if (this.cost < 0.25 * budget && this.fps < this.maxFps) { this.fps = Math.min(this.maxFps, this.fps + 2); this.rateAt = now; }
      }
    }
    const f = features(lm);
    const point = gazePoint(f);
    const raw = classify(point, this.box);
    const label = this.adjust ? this.adjust(raw, now) : raw;
    this.last = { label, raw, point, f, lm };
    if (this.collect) this.collect.push(point);
    if (this.t0 !== null) this.samples.push({ t: Math.round(now - this.t0), label, x: point ? +point.x.toFixed(3) : null, y: point ? +point.y.toFixed(3) : null });
    this.draw(lm, label);
    this.onFrame(this.last);
  }

  /** Add a sample by hand, e.g. "no_face" while the page is hidden and the camera cannot be read. */
  mark(label, now = performance.now()) {
    if (this.t0 !== null) this.samples.push({ t: Math.round(now - this.t0), label, x: null, y: null });
  }

  /** Begin recording samples; time 0 is the start of the audition. */
  record(now = performance.now()) { this.t0 = now; this.samples = []; }
  stopRecording() { const s = this.samples; this.t0 = null; return s; }
  stop() { this.running = false; cancelAnimationFrame(this.raf); }

  draw(lm, label) {
    const c = this.canvas; if (!c) return;
    const w = c.clientWidth || c.width, h = c.clientHeight || c.height;
    if (!w || !h) return;
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const g = c.getContext("2d"); g.clearRect(0, 0, w, h);
    if (!lm) return;
    const P = i => [lm[i].x * w, lm[i].y * h];
    const path = (idx, close, color, width) => {
      g.beginPath(); idx.forEach((i, k) => { const [x, y] = P(i); k ? g.lineTo(x, y) : g.moveTo(x, y); });
      if (close) g.closePath(); g.strokeStyle = color; g.lineWidth = width; g.stroke();
    };
    if (lm.length >= 468) {
      path(FACE_OVAL, true, "rgba(255,255,255,0.55)", 1.5);
      path(EYE_RING_R, true, "rgba(56,189,248,0.95)", 1.5);
      path(EYE_RING_L, true, "rgba(56,189,248,0.95)", 1.5);
    }
    for (const iris of [LM.rIris, LM.lIris]) {
      const [x, y] = P(iris);
      g.beginPath(); g.arc(x, y, Math.max(2.5, w * 0.01), 0, Math.PI * 2); g.fillStyle = "#38bdf8"; g.fill();
    }
    // Gaze arrow from the nose tip, in the direction of the combined head + eye gaze point.
    const p = gazePoint(features(lm));
    if (p) {
      const [nx, ny] = P(LM.noseTip);
      const len = Math.min(w, h) * 0.45;
      const ex = nx + (p.x - this.box.cx) * len, ey = ny + (p.y - this.box.cy) * len;
      g.beginPath(); g.moveTo(nx, ny); g.lineTo(ex, ey);
      g.strokeStyle = COLORS[label]; g.lineWidth = 3; g.lineCap = "round"; g.stroke();
      g.beginPath(); g.arc(ex, ey, 5, 0, Math.PI * 2); g.fillStyle = COLORS[label]; g.fill();
    }
  }
}

export const LABEL_TEXT = {
  screen: "Looking at the screen", left: "Looking away (left)", right: "Looking away (right)",
  up: "Looking away (up)", down: "Looking away (down)", no_face: "Face not visible",
};
export const LABEL_COLORS = COLORS;
