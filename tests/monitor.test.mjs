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

test("a broken engine is not called again and every frame reports the error", () => {
  let calls = 0;
  const engine = { broken: true, lastError: new Error("no WebGL"), detect: () => { calls++; return null; } };
  const frames = [];
  const m = new GazeMonitor({ engine, video: null, canvas: null, onFrame: f => frames.push(f) });
  m.record(0); m.step(100); m.step(200);
  assert.equal(calls, 0);
  assert.equal(frames[0].error.message, "no WebGL");
  assert.deepEqual(m.samples.map(s => s.label), ["no_face", "no_face"]);
});

test("slow detection lowers the frame rate, but not below 4 per second", () => {
  const slow = { detect: () => { const end = performance.now() + 120; while (performance.now() < end) { /* busy */ } return null; } };
  const m = new GazeMonitor({ engine: slow, video: null, canvas: null });
  for (let i = 0; i < 12; i++) m.step(i * 1100);
  assert.equal(m.fps, 4);
});

test("a slow first frame (warm-up) does not lower the frame rate", () => {
  let n = 0;
  const warm = { detect: () => { if (n++ === 0) { const end = performance.now() + 300; while (performance.now() < end) { /* compile */ } } return null; } };
  const m = new GazeMonitor({ engine: warm, video: null, canvas: null });
  for (let i = 0; i < 30; i++) m.step(i * 100);
  assert.equal(m.fps, 10);
});

test("a model that is far too slow is treated as unable to run", () => {
  const engine = { detect: () => { const end = performance.now() + 450; while (performance.now() < end) { /* busy */ } return null; } };
  const m = new GazeMonitor({ engine, video: null, canvas: null });
  for (let i = 0; i < 12; i++) m.step(i * 1000);
  assert.equal(engine.broken, true);
  assert.match(engine.lastError.message, /too slow/);
});
