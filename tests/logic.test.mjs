import test from "node:test";
import assert from "node:assert/strict";
import { features, gazePoint, calibrate, classify, smooth, segment, summarize, reviewFlags, LM, DEFAULT_BOX } from "../js/gaze/logic.js";

// Synthetic face: frontal head, irises centred. Shifts let us simulate head turns and eye movement.
function face({ noseDx = 0, noseDy = 0, irisDx = 0, irisDy = 0 } = {}) {
  const lm = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  const set = (i, x, y) => { lm[i] = { x, y, z: 0 }; };
  set(LM.leftCheek, 0.30, 0.50); set(LM.rightCheek, 0.70, 0.50);
  set(LM.forehead, 0.50, 0.25); set(LM.chin, 0.50, 0.80);
  set(LM.noseTip, 0.50 + noseDx, 0.55 + noseDy);
  // Eyes: 6% wide, 2% tall.
  set(LM.rOuter, 0.38, 0.42); set(LM.rInner, 0.44, 0.42); set(LM.rUpper, 0.41, 0.41); set(LM.rLower, 0.41, 0.43);
  set(LM.lInner, 0.56, 0.42); set(LM.lOuter, 0.62, 0.42); set(LM.lUpper, 0.59, 0.41); set(LM.lLower, 0.59, 0.43);
  set(LM.rIris, 0.41 + irisDx, 0.42 + irisDy); set(LM.lIris, 0.59 + irisDx, 0.42 + irisDy);
  return lm;
}

test("frontal face gives centred features", () => {
  const f = features(face());
  assert.ok(Math.abs(f.yaw) < 1e-9 && Math.abs(f.irisX) < 1e-9 && Math.abs(f.irisY) < 1e-9);
  assert.ok(Math.abs(f.pitch - 0.0909091) < 1e-6);
});

test("missing or broken landmarks return null and classify as no_face", () => {
  assert.equal(features(null), null);
  assert.equal(features([{ x: 0, y: 0 }]), null);
  assert.equal(classify(null), "no_face");
});

test("head turn and eye movement move the gaze point in the same direction", () => {
  const head = gazePoint(features(face({ noseDx: 0.08 })));
  const eye = gazePoint(features(face({ irisDx: 0.02 })));
  assert.ok(head.x > 0.3 && eye.x > 0.3);
});

test("calibration box covers the five calibration points and classify uses it", () => {
  const pts = [face(), face({ noseDx: 0.03 }), face({ noseDx: -0.03 }), face({ noseDy: 0.02 }), face({ noseDy: -0.02 })]
    .map(l => gazePoint(features(l)));
  const box = calibrate(pts);
  for (const p of pts) assert.equal(classify(p, box), "screen");
  assert.equal(classify(gazePoint(features(face({ noseDx: 0.15 }))), box), "left");
  assert.equal(classify(gazePoint(features(face({ noseDx: -0.15 }))), box), "right");
  assert.equal(classify(gazePoint(features(face({ noseDy: 0.12, irisDy: 0.008 }))), box), "down");
  assert.equal(classify(gazePoint(features(face({ noseDy: -0.12, irisDy: -0.008 }))), box), "up");
  assert.equal(calibrate([pts[0]]), null);
});

test("default box accepts a frontal face", () => {
  assert.equal(classify(gazePoint(features(face())), DEFAULT_BOX), "screen");
});

test("smoothing removes single-frame flicker", () => {
  assert.deepEqual(smooth(["screen", "screen", "left", "screen", "screen"]), ["screen", "screen", "screen", "screen", "screen"]);
  assert.deepEqual(smooth(["left", "left", "left", "left", "left"]), ["left", "left", "left", "left", "left"]);
});

test("segment reports look-aways of at least 1.5 s and long face loss", () => {
  const s = [];
  for (let t = 0; t <= 10000; t += 100) {
    const label = t >= 2000 && t < 4000 ? "left" : t >= 5000 && t < 5800 ? "down" : t >= 7000 && t < 9500 ? "no_face" : "screen";
    s.push({ t, label });
  }
  const { events } = segment(s);
  assert.deepEqual(events.map(e => [e.type, e.direction, e.duration_ms]), [["look_away", "left", 2000], ["face_missing", undefined, 2500]]);
});

test("summary and review flags", () => {
  const s = [];
  for (let t = 0; t <= 60000; t += 100) s.push({ t, label: Math.floor(t / 6000) % 2 ? "right" : "screen" });
  const sum = summarize(s);
  assert.equal(sum.look_away_count, 5);
  assert.ok(sum.on_screen_pct > 45 && sum.on_screen_pct < 55);
  assert.equal(sum.face_visible_pct, 100);
  const flags = reviewFlags(sum).map(f => f.level);
  assert.ok(flags.includes("review"));
  assert.deepEqual(reviewFlags(summarize([])).map(f => f.level), ["info"]);
  const calm = summarize(Array.from({ length: 100 }, (_, i) => ({ t: i * 100, label: "screen" })));
  assert.deepEqual(reviewFlags(calm).map(f => f.level), ["ok"]);
});

test("calibration box never gets smaller than the minimum (small phone screens)", () => {
  const p = gazePoint(features(face()));
  const box = calibrate([p, p, p, p, p]);
  assert.ok(Math.abs(box.hx - 0.2) < 1e-9 && Math.abs(box.hy - 0.2) < 1e-9);
});
