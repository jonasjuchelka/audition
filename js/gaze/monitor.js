// Runs the face engine on the camera video ~10 times per second, keeps timed gaze samples and draws the overlay.
import { features, gazePoint, classify, DEFAULT_BOX, LM } from "./logic.js";

const EYE_RING_R = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246];
const EYE_RING_L = [362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385, 384, 398];
const FACE_OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152,
  148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];
const COLORS = { screen: "#10b981", left: "#f59e0b", right: "#f59e0b", up: "#f59e0b", down: "#f59e0b", no_face: "#94a3b8" };

export class GazeMonitor {
  constructor({ engine, video, canvas, fps = 10, onFrame = () => {} }) {
    Object.assign(this, { engine, video, canvas, fps, onFrame });
    this.box = DEFAULT_BOX; this.samples = []; this.running = false; this.t0 = null;
    this.collect = null; this.last = { label: "no_face", point: null };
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
    try { lm = this.engine.detect(this.video, now); } catch (error) { console.warn("[gaze] detect failed", error); }
    const point = gazePoint(features(lm));
    const label = classify(point, this.box);
    this.last = { label, point, lm };
    if (this.collect) this.collect.push(point);
    if (this.t0 !== null) this.samples.push({ t: Math.round(now - this.t0), label, x: point ? +point.x.toFixed(3) : null, y: point ? +point.y.toFixed(3) : null });
    this.draw(lm, label);
    this.onFrame(this.last);
  }

  /** Begin recording samples; time 0 is the start of the audition. */
  record(now = performance.now()) { this.t0 = now; this.samples = []; }
  stopRecording() { const s = this.samples; this.t0 = null; return s; }
  stop() { this.running = false; cancelAnimationFrame(this.raf); }

  draw(lm, label) {
    const c = this.canvas; if (!c) return;
    const w = c.clientWidth || c.width, h = c.clientHeight || c.height;
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const g = c.getContext("2d"); g.clearRect(0, 0, w, h);
    if (!lm) return;
    const P = i => [lm[i].x * w, lm[i].y * h];
    const path = (idx, close, color, width) => {
      g.beginPath(); idx.forEach((i, k) => { const [x, y] = P(i); k ? g.lineTo(x, y) : g.moveTo(x, y); });
      if (close) g.closePath(); g.strokeStyle = color; g.lineWidth = width; g.stroke();
    };
    if (lm.length >= 468) {
      path(FACE_OVAL, true, "rgba(255,255,255,0.35)", 1);
      path(EYE_RING_R, true, "rgba(56,189,248,0.9)", 1.5);
      path(EYE_RING_L, true, "rgba(56,189,248,0.9)", 1.5);
    }
    for (const iris of [LM.rIris, LM.lIris]) {
      const [x, y] = P(iris);
      g.beginPath(); g.arc(x, y, Math.max(2, w * 0.008), 0, Math.PI * 2); g.fillStyle = "#38bdf8"; g.fill();
    }
    // Gaze arrow from the nose tip, in the direction of the combined head + eye gaze point.
    const f = features(lm); const p = gazePoint(f);
    if (p) {
      const [nx, ny] = P(LM.noseTip);
      const len = Math.min(w, h) * 0.35;
      g.beginPath(); g.moveTo(nx, ny); g.lineTo(nx + p.x * len, ny + (p.y - this.box.cy) * len);
      g.strokeStyle = COLORS[label]; g.lineWidth = 3; g.stroke();
      g.beginPath(); g.arc(nx + p.x * len, ny + (p.y - this.box.cy) * len, 5, 0, Math.PI * 2); g.fillStyle = COLORS[label]; g.fill();
    }
  }
}

export const LABEL_TEXT = {
  screen: "Looking at the screen", left: "Looking away (left)", right: "Looking away (right)",
  up: "Looking away (up)", down: "Looking away (down)", no_face: "Face not visible",
};
export const LABEL_COLORS = COLORS;
