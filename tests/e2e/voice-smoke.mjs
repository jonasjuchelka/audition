// Real ElevenLabs test (run by hand: it starts one short real conversation with Sam and uses credits).
// The fake microphone plays a spoken WAV (CANDIDATE_WAV, made with espeak-ng in CI), so Sam hears real answers.
// Checks both directions of audio: Sam's voice plays, the microphone hears the candidate, the agent transcribes it,
// and the screen recording carries the candidate's voice.
// Usage: CANDIDATE_WAV=answers.wav node tests/e2e/voice-smoke.mjs <site-url>
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const BASE = (process.argv[2] || "https://jonasjuchelka.com/audition/").replace(/#.*$/, "");
const OUT = process.env.OUT || "e2e-out";
fs.mkdirSync(OUT, { recursive: true });
const checks = [];
const ok = (name, pass, detail = "") => { checks.push({ name, pass: Boolean(pass), detail: String(detail) }); console.log(`  ${pass ? "PASS" : "FAIL"} [voice] ${name}${detail ? ` — ${detail}` : ""}`); };
const args = ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--autoplay-policy=no-user-gesture-required"];
const wav = process.env.CANDIDATE_WAV || process.env.SILENCE_WAV;
if (wav && fs.existsSync(wav)) args.push(`--use-file-for-fake-audio-capture=${wav}`);
const browser = await chromium.launch({ args });
const logs = [];
let transcript = [];
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, permissions: ["camera", "microphone"] });
  const page = await context.newPage();
  page.on("console", m => logs.push(`${m.type()}: ${m.text()}`));
  const u = new URL(BASE); u.searchParams.set("engine", "stub"); u.searchParams.set("screen", "stub"); u.hash = "#/room";
  await page.goto(u.toString());
  await page.fill("#candName", "Smoke Test");
  await page.locator("#consent").check();
  await page.locator("#startBtn").click();
  await page.getByRole("button", { name: "Skip calibration" }).click();
  await page.locator("#goBtn").click(); // Share screen (simulated) and begin
  const t0 = Date.now();
  const first = await page.waitForFunction(() => [...document.querySelectorAll("#tlines .tl.ai")].map(e => e.textContent).find(t => /Smoke Test/.test(t)), null, { timeout: 30000 }).then(h => h.jsonValue(), () => null);
  ok("Sam connects and greets the candidate by name", first, first || "no greeting");
  const meterMoved = await page.waitForFunction(() => parseFloat(document.querySelector("#vchip .vmeter i")?.style.width || "0") > 5, null, { timeout: 15000 }).then(() => true, () => false);
  ok("the sound meter in the Sam chip moves", meterMoved);
  await page.screenshot({ path: path.join(OUT, "voice-01-questions.png") });
  const heard = await page.waitForFunction(() => [...document.querySelectorAll("#tlines .tl.user")].map(e => e.textContent).find(t => /ready|launch|payment|checkout|feature|deadline|weeks/i.test(t)), null, { timeout: 60000 }).then(h => h.jsonValue(), () => null);
  ok("Sam hears the candidate and the answer is transcribed", heard, heard ? `${heard} (after ${Math.round((Date.now() - t0) / 1000)} s)` : "no candidate line");
  await page.waitForTimeout(8000); // let Sam react to the answer
  await page.getByRole("button", { name: "Continue to coding task" }).click();
  const tech = await page.waitForFunction(() => /technical|code editor|coding/i.test([...document.querySelectorAll("#tlines .tl.ai")].map(e => e.textContent).slice(-2).join(" ")), null, { timeout: 30000 }).then(() => true, () => false);
  ok("Sam switches to the technical part on the app message", tech);
  await page.waitForTimeout(6000);
  await page.getByRole("button", { name: "Submit audition" }).click();
  await page.locator(".report-head").waitFor({ timeout: 30000 });
  const r = await page.evaluate(() => JSON.parse(localStorage.getItem("audition.result.v1")));
  transcript = r?.transcript || [];
  const a = r?.voice?.audio || {};
  ok("Sam's voice played (output level)", a.sam_peak > 0.02 && a.sam_active_s > 1, JSON.stringify(a));
  ok("the microphone picked up the candidate (input level)", a.mic_peak > 0.02 && a.mic_active_s > 1, JSON.stringify(a));
  ok("Sam says goodbye before the call ends", /goodbye|thank/i.test(transcript.filter(l => l.source === "ai").slice(-1)[0]?.text || ""), transcript.filter(l => l.source === "ai").slice(-1)[0]?.text || "");
  const text = await page.locator("main").innerText();
  ok("report shows the transcript with Sam and the candidate", /Interview transcript/.test(text) && transcript.some(l => l.source === "ai") && transcript.some(l => l.source === "user"), `${transcript.length} lines`);
  // The screen recording should carry the candidate's voice: decode its audio and measure the loudness.
  await page.waitForFunction(() => Number(document.querySelector("#recVideo")?.dataset.bytes || 0) > 1000, null, { timeout: 10000 }).catch(() => {});
  const rec = await page.evaluate(async () => {
    const v = document.querySelector("#recVideo");
    if (!v?.src) return { error: "no recording" };
    try {
      const buf = await (await fetch(v.src)).arrayBuffer();
      const audio = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(buf);
      const ch = audio.getChannelData(0); let sum = 0;
      for (let i = 0; i < ch.length; i++) sum += ch[i] * ch[i];
      return { bytes: buf.byteLength, seconds: +audio.duration.toFixed(1), rms: +Math.sqrt(sum / ch.length).toFixed(4) };
    } catch (e) { return { error: String(e) }; }
  });
  ok("the screen recording carries the candidate's voice", rec.rms > 0.003, JSON.stringify(rec));
  await page.screenshot({ path: path.join(OUT, "voice-02-report.png"), fullPage: true });
} catch (error) {
  ok("run completed without exceptions", false, error.message.split("\n")[0]);
} finally {
  fs.writeFileSync(path.join(OUT, "voice-console.txt"), logs.join("\n"));
  fs.writeFileSync(path.join(OUT, "voice-transcript.txt"), transcript.map(l => `${(l.t / 1000).toFixed(1)}s ${l.source === "ai" ? "Sam" : "Candidate"}: ${l.text}`).join("\n"));
  await browser.close();
}
fs.writeFileSync(path.join(OUT, "voice-results.json"), JSON.stringify({ base: BASE, at: new Date().toISOString(), checks }, null, 2));
const failed = checks.filter(c => !c.pass).length;
console.log(`voice: ${checks.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
