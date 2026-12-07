// Gaze logic on realistic face geometry: MediaPipe's canonical 3-D face model (468 landmarks), turned and
// tilted by known angles and projected through a pinhole camera 55 cm away. Checks that the features and the
// calibration box give the expected labels for real head and eye movements.
// The model file is downloaded in CI (see .github/workflows/ci.yml); without it this test is skipped.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { features, gazePoint, calibrate, classify, DEFAULT_BOX, LM } from "../js/gaze/logic.js";

const OBJ = process.env.CANONICAL_OBJ || "tests/fixtures/canonical_face_model.obj";
const have = fs.existsSync(OBJ);
const deg = d => (d * Math.PI) / 180;

function loadModel() {
  const v = fs.readFileSync(OBJ, "utf8").split("\n").filter(l => l.startsWith("v ")).map(l => l.trim().split(/\s+/).slice(1, 4).map(Number));
  assert.ok(v.length >= 468, `expected 468 vertices, got ${v.length}`);
  return v.slice(0, 468);
}

/**
 * Landmarks for a head turned by yawDeg (+ = candidate's left) and tilted by pitchDeg (+ = down),
 * with the eyes rotated in the head by eyeYawDeg / eyePitchDeg (same signs).
 */
function project(model, { yaw = 0, pitch = 0, eyeYaw = 0, eyePitch = 0, D = 55, f = 1.2 } = {}) {
  // Normalise the axes: +x towards the image right (cheek 234 on the image left), +y up (forehead above chin),
  // +z towards the camera (nose in front of the cheeks).
  const fx = model[LM.leftCheek][0] > model[LM.rightCheek][0] ? -1 : 1;
  const fy = model[LM.forehead][1] < model[LM.chin][1] ? -1 : 1;
  const fz = model[LM.noseTip][2] < (model[LM.leftCheek][2] + model[LM.rightCheek][2]) / 2 ? -1 : 1;
  const pts = model.map(([x, y, z]) => [x * fx, y * fy, z * fz]);
  // Irises: centre of each eye, 1.2 cm eyeball radius, turned by the eye angles.
  const eye = (a, b) => { const c = [0, 1, 2].map(k => (pts[a][k] + pts[b][k]) / 2); return [c[0], c[1], c[2] - 1.0]; };
  const iris = c => [c[0] + 1.2 * Math.sin(deg(eyeYaw)), c[1] - 1.2 * Math.sin(deg(eyePitch)), c[2] + 1.2 * Math.cos(deg(eyeYaw)) * Math.cos(deg(eyePitch))];
  const all = pts.concat(Array.from({ length: 10 }, () => [0, 0, 0]));
  all[LM.rIris] = iris(eye(LM.rOuter, LM.rInner));
  all[LM.lIris] = iris(eye(LM.lInner, LM.lOuter));
  const ry = deg(yaw), rx = deg(pitch);
  return all.map(([x, y, z]) => {
    // Yaw about the vertical axis, then pitch about the horizontal axis.
    let X = x * Math.cos(ry) + z * Math.sin(ry), Z = -x * Math.sin(ry) + z * Math.cos(ry), Y = y;
    const Y2 = Y * Math.cos(rx) - Z * Math.sin(rx), Z2 = Y * Math.sin(rx) + Z * Math.cos(rx);
    const s = f / ((D - Z2) / 20);
    return { x: 0.5 + (X * s) / 20, y: 0.5 - (Y2 * s) / 20, z: 0 };
  });
}

const label = (model, pose, box) => classify(gazePoint(features(project(model, pose))), box);

// A laptop: camera on top of the screen, so the screen centre is about 10° below the camera.
// Corners about ±14° sideways and from 2° to 20° down. People mostly move their eyes for this, plus a little head.
const screenPose = (h, v) => ({ yaw: 0.3 * h, pitch: 0.3 * v, eyeYaw: 0.7 * h, eyePitch: 0.7 * v });
const CAL = [[0, 10], [14, 2], [-14, 2], [-14, 20], [14, 20]];

test("canonical face model: frontal face is on screen with the default box", { skip: !have && "model file not present" }, () => {
  const m = loadModel();
  assert.equal(label(m, {}, DEFAULT_BOX), "screen");
});

test("canonical face model: calibrated box keeps the whole screen on screen", { skip: !have && "model file not present" }, () => {
  const m = loadModel();
  const pts = CAL.flatMap(([h, v]) => Array.from({ length: 10 }, () => gazePoint(features(project(m, screenPose(h, v))))));
  const box = calibrate(pts);
  for (let h = -14; h <= 14; h += 7) for (let v = 2; v <= 20; v += 6) {
    assert.equal(label(m, screenPose(h, v), box), "screen", `screen point h=${h} v=${v}`);
  }
});

test("canonical face model: real look-aways get the right direction", { skip: !have && "model file not present" }, () => {
  const m = loadModel();
  const box = calibrate(CAL.flatMap(([h, v]) => Array.from({ length: 10 }, () => gazePoint(features(project(m, screenPose(h, v)))))));
  const cases = [
    [{ yaw: 35, eyeYaw: 10 }, "left", "head turned to the candidate's left (notes beside the laptop)"],
    [{ yaw: -35, eyeYaw: -10 }, "right", "head turned to the right"],
    [{ yaw: 0, eyeYaw: 35, pitch: 5, eyePitch: 5 }, "left", "eyes only, far to the left"],
    [{ pitch: 30, eyePitch: 25 }, "down", "looking down at a phone in the lap"],
    [{ pitch: -20, eyePitch: -15 }, "up", "looking up at the ceiling"],
  ];
  for (const [pose, want, why] of cases) assert.equal(label(m, pose, box), want, why);
});

test("canonical face model: features move in the expected direction", { skip: !have && "model file not present" }, () => {
  const m = loadModel();
  const f0 = features(project(m, {}));
  const fl = features(project(m, { yaw: 20 }));
  const fd = features(project(m, { pitch: 20 }));
  const fe = features(project(m, { eyeYaw: 20 }));
  assert.ok(fl.yaw > f0.yaw + 0.1, `yaw grows when turning left (${f0.yaw.toFixed(2)} → ${fl.yaw.toFixed(2)})`);
  assert.ok(fd.pitch > f0.pitch + 0.05, `pitch grows when tilting down (${f0.pitch.toFixed(2)} → ${fd.pitch.toFixed(2)})`);
  assert.ok(fe.irisX > f0.irisX + 0.1, `iris x grows when the eyes look left (${f0.irisX.toFixed(2)} → ${fe.irisX.toFixed(2)})`);
});

test("canonical face model: diagnostic table", { skip: !have && "model file not present" }, () => {
  const m = loadModel();
  const box = calibrate(CAL.flatMap(([h, v]) => Array.from({ length: 10 }, () => gazePoint(features(project(m, screenPose(h, v)))))));
  console.log(`box cx=${box.cx.toFixed(2)} cy=${box.cy.toFixed(2)} hx=${box.hx.toFixed(2)} hy=${box.hy.toFixed(2)}`);
  const poses = { frontal: {}, "screen corner TL": screenPose(14, 2), "screen corner BR": screenPose(-14, 20), "head 35 left": { yaw: 35, eyeYaw: 10 },
    "eyes 35 left": { eyeYaw: 35, pitch: 5, eyePitch: 5 }, "phone in lap": { pitch: 30, eyePitch: 25 }, "keyboard glance": { pitch: 10, eyePitch: 25 }, up: { pitch: -20, eyePitch: -15 } };
  for (const [name, pose] of Object.entries(poses)) {
    const f = features(project(m, pose)); const p = gazePoint(f);
    console.log(`${name.padEnd(18)} yaw=${f.yaw.toFixed(2)} pitch=${f.pitch.toFixed(2)} irisX=${f.irisX.toFixed(2)} irisY=${f.irisY.toFixed(2)} -> (${p.x.toFixed(2)}, ${p.y.toFixed(2)}) ${classify(p, box)}`);
  }
});
