// End-to-end click-through (TESTPLAN.md, levels L2 and L3).
// Usage: node tests/e2e/run.mjs <base-url> [profile ...]
// Profiles: desktop (Chromium 1280x800), iphone (WebKit iPhone 14), pixel (Chromium Pixel 7), nocamera (failure path).
// Screenshots and results.json go to $OUT (default: e2e-out). Exit code 1 if any required check fails.
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium, webkit, devices } = require("playwright");

const BASE = (process.argv[2] || "http://localhost:8000/").replace(/#.*$/, "");
const PROFILES = process.argv.slice(3).length ? process.argv.slice(3) : ["desktop", "iphone", "pixel", "nocamera"];
const OUT = process.env.OUT || "e2e-out";
const REQUIRE_ALL = process.env.REQUIRE_ALL === "1";
fs.mkdirSync(OUT, { recursive: true });

const url = (query, hash) => {
  const u = new URL(BASE);
  for (const [k, v] of Object.entries(query)) u.searchParams.set(k, v);
  u.hash = hash;
  return u.toString();
};

const results = [];
class Run {
  constructor(profile) { this.profile = profile; this.checks = []; this.shot = 0; }
  ok(name, pass, detail = "") {
    this.checks.push({ name, pass: Boolean(pass), detail: String(detail) });
    console.log(`  ${pass ? "PASS" : "FAIL"} [${this.profile}] ${name}${detail ? ` — ${detail}` : ""}`);
    return Boolean(pass);
  }
  async snap(page, name, full = false) {
    const file = path.join(OUT, `${this.profile}-${String(++this.shot).padStart(2, "0")}-${name}.png`);
    await page.screenshot({ path: file, fullPage: full });
  }
}

async function uiRules(run, page, where) {
  const r = await page.evaluate(() => {
    const vis = el => { const b = el.getBoundingClientRect(); const s = getComputedStyle(el); return b.width > 0 && b.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
    const small = [...document.querySelectorAll("button, a.btn, .nav a, input:not([type=checkbox]), select")]
      .filter(vis).filter(el => !el.closest(".calib")).map(el => ({ t: (el.textContent || el.name || el.id || el.tagName).trim().slice(0, 30), h: Math.round(el.getBoundingClientRect().height) }))
      .filter(x => x.h < 44);
    const tinyInputs = [...document.querySelectorAll("input:not([type=checkbox]), textarea")].filter(vis)
      .map(el => ({ id: el.id || el.name, fs: parseFloat(getComputedStyle(el).fontSize) })).filter(x => x.fs < 15.9);
    return { overflow: document.documentElement.scrollWidth - window.innerWidth, small, tinyInputs };
  });
  run.ok(`${where}: no horizontal scroll`, r.overflow <= 1, `overflow ${r.overflow}px`);
  run.ok(`${where}: tap targets ≥ 44 px`, r.small.length === 0, JSON.stringify(r.small));
  run.ok(`${where}: input text ≥ 16 px (no iOS zoom)`, r.tinyInputs.length === 0, JSON.stringify(r.tinyInputs));
  if (process.env.AXE === "1") {
    // Automated accessibility check (axe-core, WCAG 2 A/AA): no serious or critical issues.
    try {
      if (!(await page.evaluate(() => Boolean(window.axe)))) await page.addScriptTag({ url: "https://cdn.jsdelivr.net/npm/axe-core@4.10.2/axe.min.js" });
      const v = await page.evaluate(async () => {
        const res = await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } });
        return res.violations.filter(x => ["serious", "critical"].includes(x.impact))
          .map(x => `${x.id} (${x.nodes.length}): ${x.nodes[0]?.target?.join(" ")}`);
      });
      run.ok(`${where}: accessibility (axe, WCAG AA) no serious issues`, v.length === 0, v.join(" | "));
    } catch (error) {
      run.ok(`${where}: accessibility check ran`, false, error.message.split("\n")[0]);
    }
  }
}

async function launch(profile) {
  if (profile === "iphone") return { browser: await webkit.launch(), ctx: { ...devices["iPhone 14"] } };
  if (profile === "pixel") return { browser: await chromium.launch(), ctx: { ...devices["Pixel 7"] } };
  return { browser: await chromium.launch(), ctx: { viewport: { width: 1280, height: 800 } } };
}

async function happyPath(profile) {
  const run = new Run(profile);
  let browser;
  try {
    const l = await launch(profile);
    browser = l.browser;
    const context = await browser.newContext(l.ctx);
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", e => errors.push(`pageerror: ${e.message}`));
    page.on("console", m => { if (m.type() === "error") errors.push(`console: ${m.text()}`); });
    const q = { engine: "stub", fast: "1", voice: "stub", screen: "stub" };

    // 1 Home
    const t0 = Date.now();
    await page.goto(url(q, "#/"), { waitUntil: "load" });
    await page.getByRole("heading", { level: 1 }).waitFor();
    // Page load as the browser measures it (navigation timing), not including the test harness's own overhead.
    const loadMs = await page.evaluate(() => Math.round(performance.getEntriesByType("navigation")[0]?.domContentLoadedEventEnd || 0));
    run.ok("1 home loads under 2 s", loadMs > 0 && loadMs < 2000, `${loadMs} ms (wall clock incl. browser start ${Date.now() - t0} ms)`);
    run.ok("1 title is Audition", (await page.title()) === "Audition");
    run.ok("1 two main buttons", await page.getByRole("link", { name: "Set up an audition" }).isVisible() && await page.getByRole("link", { name: "Try the candidate room" }).isVisible());
    await run.snap(page, "home", true);
    await uiRules(run, page, "home");

    // 2 Setup
    await page.getByRole("link", { name: "Set up an audition" }).click();
    await page.getByRole("heading", { name: "Set up an audition" }).waitFor();
    await page.fill("input[name=company]", "Test Co E2E");
    await page.fill("input[name=role]", "Backend Engineer");
    await page.getByRole("button", { name: "+ Add question" }).click();
    await page.locator("textarea[name=q]").last().fill("What are you most proud of?");
    await page.getByRole("button", { name: "Demo timings (1 min + 1 min)" }).click();
    run.ok("2 demo timings fill 60 s and 60 s", (await page.inputValue("input[name=behavioralSeconds]")) === "60" && (await page.inputValue("input[name=technicalSeconds]")) === "60");
    await page.getByRole("button", { name: "Save audition" }).click();
    await page.locator("#summary").waitFor({ state: "visible" });
    run.ok("2 summary shows candidate link", (await page.inputValue("#candLink")).includes("#/room"));
    await uiRules(run, page, "setup");
    await run.snap(page, "setup", true);
    await page.reload();
    await page.locator("input[name=company]").waitFor();
    run.ok("2 values survive reload", (await page.inputValue("input[name=company]")) === "Test Co E2E" && (await page.locator("textarea[name=q]").count()) === 3);

    // 3 Room consent
    await page.locator(".nav a", { hasText: "Candidate room" }).click();
    await page.locator("#startBtn").waitFor();
    run.ok("3 start disabled before consent", await page.locator("#startBtn").isDisabled());
    run.ok("3 text says video is not uploaded", (await page.locator("#stage").innerText()).includes("never uploaded"));
    run.ok("3 room shows the configured role", (await page.locator("#stage h2").innerText()).includes("Backend Engineer at Test Co E2E"));
    run.ok("3 consent names the voice interview and the screen recording", /Sam, an AI interviewer/.test(await page.locator("#stage").innerText()) && /entire screen and your voice are recorded/i.test(await page.locator("#stage").innerText()));
    await page.locator("#consent").check();
    run.ok("3 start needs the candidate's name (Sam greets by name)", await page.locator("#startBtn").isDisabled());
    await page.fill("#candName", "Alex Tester");
    run.ok("3 start enabled after consent", await page.locator("#startBtn").isEnabled());
    const v = await page.evaluate(() => { const el = document.querySelector("video"); return { playsinline: el.hasAttribute("playsinline"), muted: el.muted }; });
    run.ok("3 video is playsinline and muted", v.playsinline && v.muted);
    await uiRules(run, page, "room consent");
    await run.snap(page, "consent");

    // 4 Camera and model
    await page.locator("#startBtn").click();
    await page.getByRole("heading", { name: "Camera ready" }).waitFor({ timeout: 15000 });
    await page.waitForFunction(() => document.querySelector("#chipText").textContent === "Looking at the screen", null, { timeout: 5000 });
    run.ok("4 chip says Looking at the screen", true);
    run.ok("4 model source shown", (await page.locator("#srcText").innerText()) === "Simulated camera");
    run.ok("4 self-check: face found ticks", await page.locator('#selfcheck li[data-k="face"].done').count() === 1);
    await run.snap(page, "ready");

    // 5 Calibration
    await page.getByRole("button", { name: "Start calibration" }).click();
    await page.locator(".calib").waitFor({ state: "visible" });
    await page.waitForTimeout(900);
    await run.snap(page, "calibration");
    await page.getByRole("heading", { name: "Ready when you are" }).waitFor({ timeout: 15000 });
    const cal = await page.locator("#calText").innerText();
    run.ok("5 calibrated with 5 points", cal.startsWith("5-point"), cal);

    // 6 Questions (screen shared, recording, Sam talking)
    run.ok("6 begin button shares the screen", (await page.locator("#goBtn").innerText()) === "Share screen and begin");
    await page.locator("#goBtn").click();
    await page.locator("#ans-0").waitFor();
    const recState = await page.waitForFunction(() => document.querySelector("#app").dataset.recording, null, { timeout: 5000 }).then(h => h.jsonValue());
    // Headless WebKit on Linux has no video recorder (real Safari on a Mac does; iPhones cannot share the screen anyway).
    const recording = recState === "on";
    run.ok("6 screen recording runs (REC shown)", recording ? await page.locator("#rchip").isVisible() : profile === "iphone", recState);
    await page.waitForFunction(() => document.querySelectorAll("#tlines .tl").length >= 2, null, { timeout: 8000 });
    run.ok("6 live transcript shows Sam and the candidate", (await page.locator("#tlines").innerText()).includes("Sam") && (await page.locator("#tlines").innerText()).includes("You"));
    run.ok("6 voice chip shows Sam", await page.locator("#vchip").isVisible() || profile !== "desktop");
    const tA = await page.locator("#rbTimer").innerText();
    await page.locator("#ans-0").fill("I cut scope to the core flow and shipped on time.");
    await page.waitForTimeout(1300);
    const tB = await page.locator("#rbTimer").innerText();
    run.ok("6 timer counts down", /^\d:\d\d$/.test(tA) && tA !== tB, `${tA} -> ${tB}`);
    run.ok("6 all questions shown", (await page.locator(".qblock").count()) === 3);
    await uiRules(run, page, "questions");
    // Sticky bar: scroll down, bar must stay at the top of the viewport.
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(200);
    const barTop = await page.evaluate(() => document.querySelector("#roombar").getBoundingClientRect().top);
    run.ok("6 timer bar stays visible when scrolling", barTop >= -1 && barTop < 40, `top ${barTop}`);
    await page.evaluate(() => window.scrollTo(0, 0));

    // 8 Integrity: large paste and leaving the page
    await page.evaluate(() => {
      const dt = new DataTransfer(); dt.setData("text/plain", "x".repeat(120));
      document.querySelector("#ans-1").dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
    });
    await page.evaluate(async () => {
      const set = v => Object.defineProperty(document, "visibilityState", { value: v, configurable: true });
      set("hidden"); document.dispatchEvent(new Event("visibilitychange"));
      await new Promise(r => setTimeout(r, 700));
      set("visible"); document.dispatchEvent(new Event("visibilitychange"));
    });

    // 9 Scripted look-away (simulated camera looks left 12-15 s after the start)
    await page.waitForFunction(() => document.querySelector("#chipText").textContent === "Looking away (left)", null, { timeout: 20000 });
    run.ok("9 chip turns amber: Looking away (left)", await page.locator("#chip.away").count() === 1);
    await run.snap(page, "lookaway");
    await page.waitForFunction(() => Number(document.querySelector("#rbCountN").textContent) >= 1, null, { timeout: 8000 });
    run.ok("9 live look-away counter ≥ 1", true);

    // 7 Technical phase starts automatically
    await page.getByRole("heading", { name: "Fix the function" }).waitFor({ timeout: 15000 });
    const code = page.locator("#code");
    run.ok("7 editor has the starter code", (await code.inputValue()).includes("def top_k_frequent"));
    await page.waitForFunction(() => /switch to the technical part/.test(document.querySelector("#tlines")?.textContent || ""), null, { timeout: 5000 });
    run.ok("7 Sam switches to the technical part", true);
    await code.click();
    await page.keyboard.press("ControlOrMeta+End");
    await page.keyboard.press("End");
    await page.keyboard.press("Tab");
    run.ok("7 Tab inserts four spaces", (await code.inputValue()).endsWith("    "));
    await code.fill("def top_k_frequent(nums, k):\n    counts = {}\n    for n in nums:\n        counts[n] = counts.get(n, 0) + 1\n    return sorted(counts, key=counts.get, reverse=True)[:k]\n");
    await page.locator("#notes").fill("Sort by count, highest first.");
    await uiRules(run, page, "coding task");
    await run.snap(page, "code");

    // Second scripted look-away (down, 27-29.5 s), then submit
    await page.waitForFunction(() => document.querySelector("#chipText").textContent === "Looking away (down)", null, { timeout: 20000 });
    await page.waitForTimeout(2600);
    if (profile === "desktop") await page.getByRole("button", { name: "Submit audition" }).click();
    await page.waitForFunction(() => location.hash === "#/report", null, { timeout: 15000 });
    run.ok(`10 report opens (${profile === "desktop" ? "submit button" : "timer"})`, true);

    // 11 Report
    await page.getByRole("heading", { level: 1 }).waitFor();
    const report = async () => page.evaluate(() => ({
      on: document.querySelector('[data-k="on_screen"]')?.textContent,
      n: Number(document.querySelector('[data-k="look_aways"]')?.textContent),
      longest: parseFloat(document.querySelector('[data-k="longest"]')?.textContent),
      face: document.querySelector('[data-k="face_visible"]')?.textContent,
      segs: document.querySelectorAll("#timeline rect.seg").length,
      phase: document.querySelector(".tl-phase")?.textContent,
      events: [...document.querySelectorAll("#eventsTable tbody tr")].map(tr => tr.innerText),
      integrity: document.querySelector("#integrityFlags")?.innerText,
      text: document.body.innerText,
    }));
    const R = await report();
    run.ok("11 on-screen share shown", /^\d+(\.\d)?%$/.test(R.on || ""), R.on);
    run.ok("11 two or more look-aways", R.n >= 2, R.n);
    run.ok("11 longest look-away ≥ 1.5 s", R.longest >= 1.5, R.longest);
    run.ok("11 face-visible share shown", /%$/.test(R.face || ""), R.face);
    run.ok("11 timeline has coloured segments", R.segs >= 3, R.segs);
    run.ok("11 timeline marks the phase boundary", R.phase === "Coding task starts");
    run.ok("11 events list left and down look-aways", R.events.some(e => e.includes("Looked away (left)")) && R.events.some(e => e.includes("Looked away (down)")), R.events.join(" | "));
    run.ok("11 integrity: large paste", R.integrity.includes("Large paste") && R.integrity.includes("120 characters"));
    run.ok("11 integrity: left the page", R.integrity.includes("Left the page"));
    run.ok("11 answers and code shown", R.text.includes("I cut scope to the core flow") && R.text.includes("key=counts.get"));
    run.ok("11 response time shown (first keystroke)", /Started typing after \d+\.\d s · \d+ words/.test(R.text) && /First edit after \d+\.\d s into the coding task/.test(R.text));
    run.ok("11 note: signals for a human reviewer, not a decision", R.text.includes("signals for a human reviewer, not a decision"));
    run.ok("11 simulated data is labelled", R.text.includes("Simulated camera: scripted gaze data"));
    run.ok("11 interview transcript with Sam and the candidate", /Interview transcript/i.test(R.text) && /Sam/.test(R.text) && /Candidate/.test(R.text) && R.text.includes("Goodbye"));
    if (recording) {
      await page.waitForFunction(() => Number(document.querySelector("#recVideo")?.dataset.bytes || 0) > 1000, null, { timeout: 8000 });
      run.ok("11 screen recording playable in the report", Number(await page.locator("#recVideo").getAttribute("data-bytes")) > 1000, `${await page.locator("#recVideo").getAttribute("data-bytes")} bytes`);
      await page.locator("#transcriptSection .seek").nth(2).click();
      await page.waitForTimeout(400);
      run.ok("11 clicking a transcript time jumps in the recording", (await page.evaluate(() => document.querySelector("#recVideo").currentTime)) > 0.5);
    } else {
      run.ok("11 report says there is no screen recording", /No screen recording/.test(R.text));
    }
    await uiRules(run, page, "report");
    // Hover tooltip on the timeline (desktop only)
    if (profile === "desktop") {
      const svg = page.locator("#timeline svg");
      await svg.scrollIntoViewIfNeeded();
      const b = await svg.boundingBox();
      await page.mouse.move(b.x + b.width * 0.4, b.y + b.height / 2);
      run.ok("11 timeline tooltip on hover", await page.locator(".tl-tip").isVisible());
    }
    await run.snap(page, "report", true);

    // 12 Reload keeps the data
    await page.reload();
    await page.getByRole("heading", { level: 1 }).waitFor();
    const R2 = await report();
    run.ok("12 report survives reload", R2.on === R.on && R2.n === R.n && R2.events.length === R.events.length);

    // 13 Reviewer flow: download the data, clear the browser, open the file again (desktop only)
    if (profile === "desktop") {
      const [dl] = await Promise.all([page.waitForEvent("download"), page.locator("#dlBtn").click()]);
      const file = path.join(OUT, "report.json");
      await dl.saveAs(file);
      const j = JSON.parse(fs.readFileSync(file, "utf8"));
      run.ok("13 downloaded JSON has samples and the summary", j.samples.length > 50 && j.summary.look_away_count === R.n, `${j.samples.length} samples`);
      await page.evaluate(() => localStorage.clear());
      await page.reload();
      await page.getByRole("heading", { name: "No report yet" }).waitFor();
      await page.setInputFiles("#openFile", file);
      await page.locator('[data-k="on_screen"]').waitFor();
      run.ok("13 report file opens on another browser", (await page.locator('[data-k="on_screen"]').innerText()) === R.on);
    }

    const real = errors.filter(e => !/favicon/.test(e));
    run.ok("no console errors", real.length === 0, real.join(" | "));
    await context.close();
  } catch (error) {
    run.ok("run completed without exceptions", false, error.message.split("\n")[0]);
    run.skipped = /Executable doesn't exist/.test(error.message) && !REQUIRE_ALL;
  } finally {
    await browser?.close();
  }
  return run;
}

async function noCamera() {
  // Failure path: no camera available -> plain message -> continue without gaze -> report says unavailable.
  const run = new Run("nocamera");
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    await page.addInitScript(() => {
      const err = () => Promise.reject(Object.assign(new Error("Permission denied"), { name: "NotAllowedError" }));
      if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = err;
    });
    await page.goto(url({ fast: "1", voice: "off", screen: "off" }, "#/room"));
    await page.locator("#consent").check();
    await page.locator("#startBtn").click();
    await page.getByRole("heading", { name: "The gaze check could not start" }).waitFor({ timeout: 15000 });
    const msg = await page.locator("#errText").innerText();
    run.ok("camera denied: plain message", msg.includes("Camera access was blocked"), msg);
    run.ok("camera denied: demo-mode button", await page.getByRole("button", { name: "Use simulated camera (demo mode)" }).isVisible());
    await run.snap(page, "denied");
    await page.getByRole("button", { name: "Continue without gaze check" }).click();
    await page.getByRole("button", { name: "Begin audition" }).click();
    await page.getByRole("button", { name: "Continue to coding task" }).click();
    await page.getByRole("button", { name: "Submit audition" }).click();
    await page.waitForFunction(() => location.hash === "#/report");
    await page.locator(".report-head").waitFor();
    const text = await page.locator("main").innerText();
    run.ok("report says gaze check unavailable", text.includes("Gaze check unavailable"));
    await run.snap(page, "report-nogaze", true);

    // Demo-mode button from the error page works.
    await page.goto(url({ fast: "1", voice: "off", screen: "off" }, "#/room"));
    await page.reload();
    await page.locator("#consent").check();
    await page.locator("#startBtn").click();
    await page.getByRole("button", { name: "Use simulated camera (demo mode)" }).click();
    await page.getByRole("heading", { name: "Camera ready" }).waitFor({ timeout: 10000 });
    run.ok("demo mode starts after camera error", (await page.locator("#srcText").innerText()) === "Simulated camera");
    await context.close();

    // Browser storage blocked (strict privacy settings): the audition still works in this tab.
    const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const p2 = await ctx2.newPage();
    const errs = [];
    p2.on("pageerror", e => errs.push(e.message));
    await p2.addInitScript(() => {
      const deny = () => { throw new DOMException("blocked", "SecurityError"); };
      Storage.prototype.getItem = deny; Storage.prototype.setItem = deny; Storage.prototype.removeItem = deny;
      if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = () => Promise.reject(Object.assign(new Error("x"), { name: "NotAllowedError" }));
    });
    await p2.goto(url({ fast: "1", voice: "off", screen: "off" }, "#/setup"));
    await p2.fill("input[name=company]", "No Storage Inc");
    await p2.getByRole("button", { name: "Save audition" }).click();
    await p2.locator("#summary").waitFor({ state: "visible" });
    await p2.locator(".nav a", { hasText: "Candidate room" }).click();
    run.ok("storage blocked: setup kept for this tab", (await p2.locator("#stage h2").innerText()).includes("No Storage Inc"));
    await p2.locator("#consent").check();
    await p2.locator("#startBtn").click();
    await p2.getByRole("button", { name: "Continue without gaze check" }).click();
    await p2.getByRole("button", { name: "Begin audition" }).click();
    await p2.locator("#ans-0").fill("Storage test");
    await p2.getByRole("button", { name: "Continue to coding task" }).click();
    await p2.getByRole("button", { name: "Submit audition" }).click();
    await p2.waitForFunction(() => location.hash === "#/report");
    await p2.locator(".report-head").waitFor();
    run.ok("storage blocked: report renders", (await p2.locator("main").innerText()).includes("Storage test"));
    run.ok("storage blocked: no page errors", errs.length === 0, errs.join(" | "));
    await ctx2.close();
  } catch (error) {
    run.ok("run completed without exceptions", false, error.message.split("\n")[0]);
  } finally {
    await browser.close();
  }
  return run;
}

const started = Date.now();
await Promise.all(PROFILES.map(async p => {
  console.log(`> ${p}`);
  try {
    results.push(p === "nocamera" ? await noCamera() : await happyPath(p));
  } catch (error) {
    const skipped = /Executable doesn't exist|browserType.launch/.test(error.message);
    const r = new Run(p);
    r.ok(skipped ? "browser available" : "run completed", false, error.message.split("\n")[0]);
    r.skipped = skipped && !REQUIRE_ALL;
    results.push(r);
  }
}));

const summary = results.map(r => ({
  profile: r.profile, skipped: Boolean(r.skipped),
  passed: r.checks.filter(c => c.pass).length, failed: r.checks.filter(c => !c.pass).length, checks: r.checks,
}));
fs.writeFileSync(path.join(OUT, "results.json"), JSON.stringify({ base: BASE, seconds: Math.round((Date.now() - started) / 1000), summary }, null, 2));
const failed = summary.filter(s => !s.skipped && s.failed > 0);
console.log(`\n${summary.map(s => `${s.profile}: ${s.skipped ? "skipped" : `${s.passed} passed, ${s.failed} failed`}`).join("\n")}`);
process.exit(failed.length ? 1 : 0);
