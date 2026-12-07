// Pure gaze logic: no DOM, no MediaPipe. Unit-tested in tests/logic.test.mjs.
// Input: MediaPipe Face Landmarker landmarks (478 points with iris), normalized image coordinates.

export const LM = {
  noseTip: 1, forehead: 10, chin: 152, leftCheek: 234, rightCheek: 454,
  // Subject's right eye (image left when not mirrored): outer 33, inner 133, upper 159, lower 145, iris 468
  rOuter: 33, rInner: 133, rUpper: 159, rLower: 145, rIris: 468,
  // Subject's left eye: inner 362, outer 263, upper 386, lower 374, iris 473
  lInner: 362, lOuter: 263, lUpper: 386, lLower: 374, lIris: 473,
};

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** Features from one face: head yaw/pitch proxies and iris offsets, all roughly in [-1, 1]. */
export function features(lm) {
  if (!lm || lm.length < 474) return null;
  const p = i => lm[i];
  // Head yaw: where the nose tip sits between the two cheeks (0 = centred).
  const L = p(LM.leftCheek), R = p(LM.rightCheek), N = p(LM.noseTip);
  const faceW = R.x - L.x;
  if (Math.abs(faceW) < 1e-6) return null;
  const yaw = clamp(((N.x - L.x) / faceW - 0.5) * 2, -1, 1);
  // Head pitch: nose tip between forehead and chin (0 = centred, typical frontal value is about 0.1).
  const T = p(LM.forehead), C = p(LM.chin);
  const faceH = C.y - T.y;
  if (Math.abs(faceH) < 1e-6) return null;
  const pitch = clamp(((N.y - T.y) / faceH - 0.5) * 2, -1, 1);
  // Iris position inside each eye, averaged over both eyes.
  const ratio = (a, b, v) => (Math.abs(b - a) < 1e-6 ? 0.5 : (v - a) / (b - a));
  const rx = ratio(p(LM.rOuter).x, p(LM.rInner).x, p(LM.rIris).x);
  const lx = ratio(p(LM.lInner).x, p(LM.lOuter).x, p(LM.lIris).x);
  const ry = ratio(p(LM.rUpper).y, p(LM.rLower).y, p(LM.rIris).y);
  const ly = ratio(p(LM.lUpper).y, p(LM.lLower).y, p(LM.lIris).y);
  const irisX = clamp(((rx + lx) / 2 - 0.5) * 2, -1, 1);
  const irisY = clamp(((ry + ly) / 2 - 0.5) * 2, -1, 1);
  return { yaw, pitch, irisX, irisY };
}

/** One combined 2-D gaze point: head pose plus eye-in-head, in the same direction convention. */
export function gazePoint(f, w = { head: 1.0, eye: 0.6 }) {
  if (!f) return null;
  return { x: w.head * f.yaw + w.eye * f.irisX, y: w.head * f.pitch + w.eye * f.irisY };
}

/**
 * Calibration: the candidate looks at the centre and the four corners of the screen.
 * Returns the screen region in gaze space (min/max per axis) plus a margin.
 */
// minSpan keeps the box from getting tiny on small screens (phones), where landmark jitter alone would
// otherwise cause false look-aways.
export function calibrate(points, { margin = 0.08, minSpan = 0.24 } = {}) {
  const pts = points.filter(Boolean);
  if (pts.length < 5) return null;
  const xs = pts.map(p => p.x).sort((a, b) => a - b);
  const ys = pts.map(p => p.y).sort((a, b) => a - b);
  const q = (arr, t) => arr[Math.min(arr.length - 1, Math.max(0, Math.round(t * (arr.length - 1))))];
  // Robust range: 5th to 95th percentile, so one blink does not stretch the box.
  let x0 = q(xs, 0.05), x1 = q(xs, 0.95), y0 = q(ys, 0.05), y1 = q(ys, 0.95);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const hx = Math.max((x1 - x0) / 2, minSpan / 2) + margin;
  const hy = Math.max((y1 - y0) / 2, minSpan / 2) + margin;
  return { cx, cy, hx, hy, n: pts.length };
}

/** Default screen box when the candidate skips calibration. */
export const DEFAULT_BOX = { cx: 0, cy: 0.1, hx: 0.32, hy: 0.3, n: 0 };

/** Label for one frame: 'screen', 'left', 'right', 'up', 'down' or 'no_face'. Image is NOT mirrored. */
export function classify(point, box = DEFAULT_BOX) {
  if (!point || !box) return "no_face";
  const dx = (point.x - box.cx) / box.hx;
  const dy = (point.y - box.cy) / box.hy;
  if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) return "screen";
  // Off-screen: report the dominant axis. Positive x = towards the image right = the subject's left.
  if (Math.abs(dx) - 1 >= Math.abs(dy) - 1) return dx > 0 ? "left" : "right";
  return dy > 0 ? "down" : "up";
}

/** Majority vote over a sliding window to remove single-frame flicker (blinks, landmark jitter). */
export function smooth(labels, window = 5) {
  const half = Math.floor(window / 2);
  return labels.map((_, i) => {
    const counts = {};
    for (let j = Math.max(0, i - half); j <= Math.min(labels.length - 1, i + half); j++) {
      counts[labels[j]] = (counts[labels[j]] || 0) + 1;
    }
    return Object.entries(counts).sort((a, b) => b[1] - a[1] || (a[0] === labels[i] ? -1 : 1))[0][0];
  });
}

/**
 * Turn timed samples [{t (ms), label}] into events.
 * A look-away is reported when the candidate is off-screen for at least minAwayMs.
 */
export function segment(samples, { minAwayMs = 1500, minMissingMs = 2000 } = {}) {
  const runs = [];
  for (const s of samples) {
    const last = runs[runs.length - 1];
    if (last && last.label === s.label) last.end = s.t;
    else runs.push({ label: s.label, start: s.t, end: s.t });
  }
  // Each run lasts until the next run starts.
  for (let i = 0; i < runs.length - 1; i++) runs[i].end = runs[i + 1].start;
  const events = [];
  for (const r of runs) {
    const dur = r.end - r.start;
    if (r.label === "no_face" && dur >= minMissingMs) events.push({ type: "face_missing", start: r.start, end: r.end, duration_ms: dur });
    else if (["left", "right", "up", "down"].includes(r.label) && dur >= minAwayMs) {
      events.push({ type: "look_away", direction: r.label, start: r.start, end: r.end, duration_ms: dur });
    }
  }
  return { runs, events };
}

/** Summary numbers for the report. */
export function summarize(samples, opts = {}) {
  if (!samples.length) return { total_ms: 0, on_screen_pct: null, face_visible_pct: null, events: [], longest_away_ms: 0, by_direction: {} };
  const { runs, events } = segment(samples, opts);
  const total = Math.max(1, samples[samples.length - 1].t - samples[0].t);
  const time = label => runs.filter(r => r.label === label).reduce((a, r) => a + (r.end - r.start), 0);
  const visible = total - time("no_face");
  const by_direction = {};
  for (const e of events.filter(e => e.type === "look_away")) {
    by_direction[e.direction] = (by_direction[e.direction] || 0) + e.duration_ms;
  }
  const away = events.filter(e => e.type === "look_away");
  return {
    total_ms: total,
    on_screen_pct: visible > 0 ? Math.round((1000 * time("screen")) / visible) / 10 : null,
    face_visible_pct: Math.round((1000 * visible) / total) / 10,
    events,
    look_away_count: away.length,
    longest_away_ms: away.reduce((m, e) => Math.max(m, e.duration_ms), 0),
    by_direction,
  };
}

/** Plain-language flags for a human reviewer. Never a verdict. */
export function reviewFlags(summary, { awayCountFlag = 5, longestFlagMs = 8000, onScreenFlagPct = 70 } = {}) {
  const flags = [];
  if (summary.on_screen_pct === null) return [{ level: "info", text: "Gaze check unavailable: no face was visible." }];
  if (summary.on_screen_pct < onScreenFlagPct) flags.push({ level: "review", text: `Looked at the screen ${summary.on_screen_pct}% of the time (below ${onScreenFlagPct}%).` });
  if (summary.look_away_count >= awayCountFlag) flags.push({ level: "review", text: `${summary.look_away_count} look-aways of 1.5 s or longer.` });
  if (summary.longest_away_ms >= longestFlagMs) flags.push({ level: "review", text: `Longest look-away: ${(summary.longest_away_ms / 1000).toFixed(1)} s.` });
  if (summary.face_visible_pct < 80) flags.push({ level: "info", text: `Face visible only ${summary.face_visible_pct}% of the time (camera angle or lighting).` });
  if (!flags.length) flags.push({ level: "ok", text: "No unusual gaze pattern." });
  return flags;
}
