// Real ElevenLabs smoke test (run by hand: it starts one short real conversation with Sam and uses credits).
// Usage: node tests/e2e/voice-smoke.mjs <site-url>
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
// A silent fake microphone (the default fake device beeps every second, which the agent hears as speech).
const args = ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--autoplay-policy=no-user-gesture-required"];
if (process.env.SILENCE_WAV && fs.existsSync(process.env.SILENCE_WAV)) args.push(`--use-file-for-fake-audio-capture=${process.env.SILENCE_WAV}`);
const browser = await chromium.launch({ args });
const logs = [];
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, permissions: ["camera", "microphone"] });
  const page = await context.newPage();
  page.on("console", m => logs.push(`${m.type()}: ${m.text()}`));
  const u = new URL(BASE); u.searchParams.set("engine", "stub"); u.searchParams.set("screen", "off"); u.hash = "#/room";
  await page.goto(u.toString());
  await page.fill("#candName", "Smoke Test");
  await page.locator("#consent").check();
  await page.locator("#startBtn").click();
  await page.getByRole("button", { name: "Skip calibration" }).click();
  await page.getByRole("button", { name: "Begin audition" }).click();
  const first = await page.waitForFunction(() => [...document.querySelectorAll("#tlines .tl.ai")].map(e => e.textContent).find(t => /Smoke Test/.test(t)), null, { timeout: 30000 }).then(h => h.jsonValue(), () => null);
  ok("Sam connects and greets the candidate by name (dynamic variables work)", first, first || "no greeting");
  await page.screenshot({ path: path.join(OUT, "voice-01-questions.png") });
  await page.waitForTimeout(6000); // let Sam finish the greeting
  const before = await page.locator("#tlines .tl.ai").count();
  await page.getByRole("button", { name: "Continue to coding task" }).click();
  const tech = await page.waitForFunction(() => /technical|code editor/i.test(document.querySelector("#tlines")?.textContent || ""), null, { timeout: 30000 }).then(() => true, () => false);
  ok("Sam switches to the technical part on the app message", tech);
  console.log("TRANSCRIPT:", JSON.stringify(await page.evaluate(() => [...document.querySelectorAll("#tlines .tl")].map(e => e.textContent))), "ai lines before switch:", before);
  await page.getByRole("button", { name: "Submit audition" }).click();
  await page.locator(".report-head").waitFor({ timeout: 20000 });
  const text = await page.locator("main").innerText();
  ok("report shows the interview transcript", /Interview transcript/i.test(text) && /Sam/.test(text), text.match(/Conversation ID [^.]+/)?.[0] || "");
  await page.screenshot({ path: path.join(OUT, "voice-02-report.png"), fullPage: true });
} catch (error) {
  ok("run completed without exceptions", false, error.message.split("\n")[0]);
} finally {
  fs.writeFileSync(path.join(OUT, "voice-console.txt"), logs.join("\n"));
  await browser.close();
}
fs.writeFileSync(path.join(OUT, "voice-results.json"), JSON.stringify({ base: BASE, checks }, null, 2));
process.exit(checks.every(c => c.pass) ? 0 : 1);
