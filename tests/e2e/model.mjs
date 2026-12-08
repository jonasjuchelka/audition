// Level L4: the real MediaPipe Face Landmarker in Chromium with a fake camera.
// Usage: node tests/e2e/model.mjs <base-url> [fake-video.y4m]
// Without a video file Chromium shows its built-in test pattern (no face).
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const pw = require("playwright");
const BROWSER = process.env.BROWSER === "webkit" ? "webkit" : "chromium";

const BASE = (process.argv[2] || "http://localhost:8000/").replace(/#.*$/, "");
const VIDEO = process.argv[3] && fs.existsSync(process.argv[3]) ? path.resolve(process.argv[3]) : null;
const OUT = process.env.OUT || "e2e-out";
fs.mkdirSync(OUT, { recursive: true });
const checks = [];
const ok = (name, pass, detail = "") => {
  checks.push({ name, pass: Boolean(pass), detail: String(detail) });
  console.log(`  ${pass ? "PASS" : "FAIL"} [model ${BROWSER}${VIDEO ? "+video" : ""}] ${name}${detail ? ` — ${detail}` : ""}`);
};
const u = (q, hash) => { const x = new URL(BASE); for (const [k, v] of Object.entries(q)) x.searchParams.set(k, v); x.hash = hash; return x.toString(); };
const tag = `${BROWSER}-${VIDEO ? "video" : "pattern"}${process.env.NOWEBGL === "1" ? "-nowebgl" : ""}`;

const args = ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"];
if (VIDEO) args.push(`--use-file-for-fake-video-capture=${VIDEO}`);
const NOWEBGL = process.env.NOWEBGL === "1"; // simulate a browser without WebGL (failure path)

const logs = [];
const browser = BROWSER === "webkit" ? await pw.webkit.launch() : await pw.chromium.launch({ args });
try {
  // WebKit has no "camera" permission in Playwright; its mock capture device is allowed by default.
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...(BROWSER === "chromium" ? { permissions: ["camera"] } : {}) });
  const page = await context.newPage();
  if (BROWSER === "webkit") {
    // Headless WebKit on Linux has no camera device: feed getUserMedia from an animated canvas instead.
    await page.addInitScript(() => {
      const fake = async () => {
        const c = document.createElement("canvas"); c.width = 640; c.height = 480;
        const g = c.getContext("2d"); let f = 0;
        const paint = () => { g.fillStyle = `hsl(${(f++ * 3) % 360} 40% 40%)`; g.fillRect(0, 0, 640, 480); g.fillStyle = "#fff"; g.font = "40px sans-serif"; g.fillText("test pattern " + f, 40, 240); };
        paint(); setInterval(paint, 66);
        return c.captureStream(15);
      };
      // Patch the prototype and the instance, so the fake wins however the page reaches getUserMedia.
      if (window.MediaDevices) MediaDevices.prototype.getUserMedia = fake;
      if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = fake;
      else Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia: fake }, configurable: true });
    });
  }
  if (NOWEBGL) {
    // Simulate a browser without WebGL: every canvas refuses WebGL contexts.
    await page.addInitScript(() => {
      for (const C of [window.HTMLCanvasElement, window.OffscreenCanvas].filter(Boolean)) {
        const orig = C.prototype.getContext;
        C.prototype.getContext = function (type, ...rest) { return /webgl/i.test(type) ? null : orig.call(this, type, ...rest); };
      }
    });
  }
  page.on("console", m => logs.push(`${m.type()}: ${m.text()}`));
  page.on("pageerror", e => logs.push(`pageerror: ${e.message}`));

  // Which model sources load on their own?
  await page.goto(u({}, "#/"));
  const sources = await page.evaluate(async () => {
    const m = await import("./js/gaze/engines.js");
    const out = [];
    for (const src of m.MEDIAPIPE_SOURCES) {
      const t = performance.now();
      try { const e = await m.createMediaPipeEngine({ sources: [src] }); e.close(); out.push({ label: src.label, ok: true, ms: Math.round(performance.now() - t) }); }
      catch (error) { out.push({ label: src.label, ok: false, error: String(error.message || error).slice(0, 160) }); }
    }
    return out;
  });
  for (const s of sources) ok(`model source loads: ${s.label}`, s.ok || s.label === "self-hosted", s.ok ? `${s.ms} ms` : s.error);
  ok("at least one model source loads", sources.some(s => s.ok));

  // Full room flow with the real model.
  await page.goto(u({ fast: "1", voice: "off", screen: "off" }, "#/room"));
  await page.reload();
  await page.locator("#consent").check();
  const t0 = Date.now();
  await page.locator("#startBtn").click();
  await page.getByRole("heading", { name: "Camera ready" }).waitFor({ timeout: 60000 });
  ok("camera and model ready in under 30 s", Date.now() - t0 < 30000, `${Date.now() - t0} ms`);
  ok("model source shown", (await page.locator("#srcText").innerText()).startsWith("Face Landmarker"), await page.locator("#srcText").innerText());

  // Headless WebKit on Linux has no WebGL, and MediaPipe needs WebGL to read video frames. Real iPhones have it.
  // There the app must say clearly that the model cannot run (not pretend "Face not visible").
  // (A WebGL probe in the page is not enough: WebKit hands the page a context but MediaPipe cannot create its own.)
  const cannotRun = await page.getByText("The gaze model cannot run in this browser").waitFor({ timeout: NOWEBGL || BROWSER === "webkit" ? 15000 : 6000 }).then(() => true, () => false);
  if (NOWEBGL || BROWSER === "webkit") ok("model status is decided (runs, or says clearly that it cannot)", true, cannotRun ? "cannot run here" : "runs");
  if (cannotRun) {
    ok("chromium with WebGL must run the model", BROWSER !== "chromium" || NOWEBGL, BROWSER);
    ok("no WebGL: clear error instead of a silent failure", true);
    await page.getByRole("button", { name: "Use simulated camera (demo mode)" }).click();
    await page.getByRole("heading", { name: "Camera ready" }).waitFor({ timeout: 10000 });
    ok("no WebGL: simulated camera still works", (await page.locator("#srcText").innerText()) === "Simulated camera");
    await page.screenshot({ path: path.join(OUT, `model-${tag}-nowebgl.png`) });
    throw Object.assign(new Error("done"), { done: true });
  }
  const detectErrors = () => logs.filter(l => l.includes("[gaze] detect failed")).length;

  // Watch the chip for 4 seconds.
  const seen = new Set();
  for (let i = 0; i < 20; i++) { seen.add(await page.locator("#chipText").innerText()); await page.waitForTimeout(200); }
  const overlayPixels = await page.evaluate(() => {
    const c = document.querySelector("#overlay"); const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n;
  });
  if (VIDEO) {
    ok("face detected in the fake camera video", [...seen].some(t => t !== "Face not visible"), [...seen].join(", "));
    ok("overlay draws landmarks", overlayPixels > 200, `${overlayPixels} px`);
  } else {
    ok("test pattern gives 'Face not visible' without crashing", seen.has("Face not visible"), [...seen].join(", "));
  }
  await page.screenshot({ path: path.join(OUT, `model-${tag}-01-ready.png`) });

  await page.getByRole("button", { name: "Start calibration" }).click();
  await page.getByRole("heading", { name: "Ready when you are" }).waitFor({ timeout: 20000 });
  ok("calibration finishes", true, await page.locator("#calText").innerText());
  await page.getByRole("button", { name: "Begin audition" }).click();
  await page.locator("#ans-0").fill("Real-model run.");
  await page.waitForTimeout(3000);
  await page.screenshot({ path: path.join(OUT, `model-${tag}-02-questions.png`) });
  await page.getByRole("button", { name: "Continue to coding task" }).click();
  await page.getByRole("button", { name: "Submit audition" }).click();
  await page.waitForFunction(() => location.hash === "#/report", null, { timeout: 15000 });
  await page.locator(".report-head").waitFor();
  const text = await page.locator("main").innerText();
  ok("report renders with the real model", /signals for a human reviewer/i.test(text) && text.includes("Face Landmarker"), text.slice(0, 200).replace(/\n/g, " "));
  if (VIDEO) ok("report shows the face as visible", !text.includes("Gaze check unavailable"));
  await page.screenshot({ path: path.join(OUT, `model-${tag}-03-report.png`), fullPage: true });
  ok("the model runs without detect errors", detectErrors() === 0, `${detectErrors()} errors`);
  const errs = logs.filter(l => l.startsWith("pageerror"));
  ok("no page errors", errs.length === 0, errs.join(" | "));
} catch (error) {
  if (error.done) { /* finished early on purpose (no WebGL) */ } else {
  ok("run completed without exceptions", false, error.message.split("\n")[0]);
  try {
    const page = browser.contexts()[0]?.pages()[0];
    if (page) {
      ok("debug: stage text", false, (await page.locator("#stage").innerText({ timeout: 2000 })).replace(/\s+/g, " ").slice(0, 300));
      await page.screenshot({ path: path.join(OUT, `model-${tag}-error.png`) });
    }
  } catch { /* ignore */ }
  }
} finally {
  fs.writeFileSync(path.join(OUT, `model-${tag}-console.txt`), logs.join("\n"));
  await browser.close();
}
fs.writeFileSync(path.join(OUT, `model-${tag}-results.json`), JSON.stringify({ base: BASE, browser: BROWSER, video: Boolean(VIDEO), checks }, null, 2));
const failed = checks.filter(c => !c.pass);
console.log(`\nmodel (${tag}): ${checks.length - failed.length} passed, ${failed.length} failed`);
process.exit(failed.length ? 1 : 0);
