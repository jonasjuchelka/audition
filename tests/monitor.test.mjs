import test from "node:test";
import assert from "node:assert/strict";
import { GazeMonitor } from "../js/gaze/monitor.js";
import { syntheticFace } from "../js/gaze/synthetic.js";
import { createStubEngine, defaultScript } from "../js/gaze/engines.js";

const engineFor = pose => ({ detect: () => (pose ? syntheticFace(pose) : null) });
const DOWN = { noseDy: 0.12, irisDy: 0.008 };

test("monitor records timed samples relative to the start", () => {
  const m = new GazeMonitor({ engine: engineFor({}), video: null, canvas: null });
  m.record(1000);
  m.step(1100); m.step(1200);
  assert.deepEqual(m.samples.map(s => [s.t, s.label]), [[100, "screen"], [200, "screen"]]);
  assert.equal(m.stopRecording().length, 2);
});

test("adjust hook relabels keyboard glances while typing", () => {
  let lastKey = 0;
  const m = new GazeMonitor({ engine: engineFor(DOWN), video: null, canvas: null,
    adjust: (label, now) => (label === "down" && now - lastKey < 1500 ? "screen" : label) });
  m.record(0);
  lastKey = 900; m.step(1000);
  assert.equal(m.last.raw, "down");
  assert.equal(m.last.label, "screen");
  m.step(3000);
  assert.equal(m.last.label, "down");
});

test("no face gives no_face and mark() adds manual samples", () => {
  const m = new GazeMonitor({ engine: engineFor(null), video: null, canvas: null });
  m.record(0); m.step(100); m.mark("no_face", 200);
  assert.deepEqual(m.samples.map(s => s.label), ["no_face", "no_face"]);
});

test("simulated camera script: left at 12-15 s, down at 27-29.5 s", () => {
  assert.equal(defaultScript(5), "screen");
  assert.equal(defaultScript(13), "left");
  assert.equal(defaultScript(28), "down");
  const e = createStubEngine();
  const m = new GazeMonitor({ engine: e, video: null, canvas: null });
  m.record(0);
  for (let t = 0; t <= 30000; t += 100) m.step(t);
  const labels = new Set(m.samples.map(s => s.label));
  assert.ok(labels.has("left") && labels.has("down") && labels.has("screen"));
});
