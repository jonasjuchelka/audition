// Usability checks: keyboard-only run, focus rings, step indicator, small and large screens,
// long content, timers that run out, back navigation, reduced motion, headings and titles.
// Usage: node tests/e2e/usability.mjs <site-url>   (simulated camera, voice and screen; no credits used)
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");

const BASE = (process.argv[2] || "http://localhost:8000/").replace(/#.*$/, "");
const OUT = process.env.OUT || "e2e-out";
fs.mkdirSync(OUT, { recursive: true });
const checks = [];
const ok = (name, pass, detail = "") => { checks.push({ name, pass: Boolean(pass), detail: String(detail) }); console.log(`  ${pass ? "PASS" : "FAIL"} [usability] ${name}${detail ? ` — ${detail}` : ""}`); };
const url = (hash, extra = {}) => {
  const u = new URL(BASE);
  for (const [k, v] of Object.entries({ engine: "stub", fast: "1", voice: "stub", screen: "stub", nosw: "1", ...extra })) u.searchParams.set(k, v);
  u.hash = hash; return u.toString();
};
const browser = await chromium.launch({ args: ["--use-fake-ui-for-media-stream"] });
const errors = [];
async function newPage(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, ...opts });
  const page = await ctx.newPage();
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => { if (m.type() === "error" && !/favicon/.test(m.text())) errors.push(m.text()); });
  return page;
}
const current = page => page.evaluate(() => document.querySelector('#stepInd li[aria-current="step"] .name')?.textContent || "");
const hscroll = page => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
const words = page => page.evaluate(() => (document.querySelector("main").innerText.match(/\S+/g) || []).length);

try {
  /* 1. Keyboard only: the whole audition without a mouse. */
  {
    const page = await newPage();
    await page.goto(url("#/room"));
    await page.locator("#candName").waitFor();
    ok("1 step indicator starts at Consent", await current(page) === "Consent", await current(page));
    // Tab from the top of the page until the name field has focus.
    let tabs = 0;
    while (tabs < 25 && !(await page.evaluate(() => document.activeElement?.id === "candName"))) { await page.keyboard.press("Tab"); tabs++; }
    ok("1 name field reachable with Tab", tabs < 25, `${tabs} presses`);
    const ring = await page.evaluate(() => { const s = getComputedStyle(document.activeElement); return `${s.outlineStyle} ${s.outlineWidth}`; });
    ok("1 focused field shows a visible focus ring", /solid 2px|solid 3px/.test(ring), ring);
    await page.keyboard.type("Kim Keyboard");
    await page.keyboard.press("Tab"); await page.keyboard.press("Space");
    ok("1 Space ticks the consent box", await page.locator("#consent").isChecked());
    await page.keyboard.press("Tab");
    ok("1 Start is next in tab order and enabled", await page.evaluate(() => document.activeElement?.id === "startBtn" && !document.activeElement.disabled));
    const btnRing = await page.evaluate(() => { const s = getComputedStyle(document.activeElement); return `${s.outlineStyle} ${s.outlineWidth}`; });
    ok("1 focused button shows a visible focus ring", /solid 2px/.test(btnRing), btnRing);
    await page.keyboard.press("Enter");
    await page.getByRole("heading", { name: "Camera ready" }).waitFor({ timeout: 15000 });
    ok("1 step indicator moves to Calibrate", await current(page) === "Calibrate", await current(page));
    await page.locator("#calBtn").focus(); await page.keyboard.press("Enter");
    await page.getByRole("heading", { name: "Ready when you are" }).waitFor({ timeout: 20000 });
    await page.locator("#goBtn").focus(); await page.keyboard.press("Enter");
    await page.locator("#ans-0").waitFor();
    ok("1 step indicator moves to Questions", await current(page) === "Questions", await current(page));
    await page.locator("#ans-0").focus(); await page.keyboard.type("Typed with the keyboard only.");
    await page.locator("#nextBtn").focus(); await page.keyboard.press("Enter");
    await page.locator("#code").waitFor();
    ok("1 step indicator moves to Code", await current(page) === "Code", await current(page));
    await page.locator("#code").focus();
    await page.keyboard.press("End"); await page.keyboard.press("Enter"); await page.keyboard.press("Tab");
    ok("1 Tab in the editor inserts spaces instead of leaving", await page.evaluate(() => document.activeElement?.id === "code" && /\n {4}$/.test(document.activeElement.value.slice(0, document.activeElement.selectionStart))));
    await page.keyboard.press("Escape"); await page.keyboard.press("Tab");
    ok("1 Esc then Tab leaves the editor", await page.evaluate(() => document.activeElement?.id !== "code"), await page.evaluate(() => document.activeElement?.id || document.activeElement?.tagName));
    await page.locator("#submitBtn").focus(); await page.keyboard.press("Enter");
    await page.locator(".report-head").waitFor({ timeout: 20000 });
    ok("1 keyboard-only audition reaches the report", true);
    const r = await page.evaluate(() => JSON.parse(localStorage.getItem("audition.result.v1")));
    ok("1 report keeps the candidate's name", r?.candidate_name === "Kim Keyboard", r?.candidate_name);
    ok("1 simulated audio levels recorded (Sam played, mic heard)", r?.voice?.audio?.sam_peak > 0.05 && r?.voice?.audio?.mic_peak > 0.05, JSON.stringify(r?.voice?.audio));
    await page.screenshot({ path: path.join(OUT, "usability-01-keyboard-report.png"), fullPage: true });
    await page.context().close();
  }

  /* 2. Focus rings on every control of every page (keyboard focus). */
  {
    const page = await newPage();
    for (const [name, hash] of [["home", "#/"], ["setup", "#/setup"], ["room", "#/room"], ["report", "#/report"]]) {
      await page.goto(url(hash)); await page.waitForTimeout(300);
      await page.evaluate(() => document.activeElement?.blur());
      const missing = [];
      for (let i = 0; i < 40; i++) {
        await page.keyboard.press("Tab");
        const f = await page.evaluate(() => {
          const el = document.activeElement; if (!el || el === document.body) return null;
          const s = getComputedStyle(el);
          return { id: el.id || el.textContent.trim().slice(0, 24) || el.tagName, ring: s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 2 };
        });
        if (!f) break;
        if (!f.ring) missing.push(f.id);
      }
      ok(`2 ${name}: every focused control shows a focus ring`, missing.length === 0, missing.join(", "));
    }
    await page.context().close();
  }

  /* 3. Small and large screens: no sideways scrolling, readable text. */
  for (const [label, opts] of [
    ["320px phone", { viewport: { width: 320, height: 640 } }],
    ["iPhone 13", { ...devices["iPhone 13"] }],
    ["phone landscape", { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }],
    ["tablet", { viewport: { width: 768, height: 1024 } }],
    ["wide desktop", { viewport: { width: 1920, height: 1080 } }],
  ]) {
    const { defaultBrowserType, ...o } = opts;
    const page = await newPage(o);
    const bad = [];
    for (const hash of ["#/", "#/setup", "#/room", "#/report"]) {
      await page.goto(url(hash)); await page.waitForTimeout(250);
      if (await hscroll(page)) bad.push(hash);
    }
    ok(`3 ${label}: no sideways scrolling on any page`, bad.length === 0, bad.join(" "));
    const small = await page.evaluate(() => [...document.querySelectorAll("main *")].filter(e => e.childNodes.length && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12).map(e => e.textContent.trim().slice(0, 20)));
    ok(`3 ${label}: no text smaller than 12px on the report`, small.length === 0, small.slice(0, 5).join(" | "));
    if (label === "phone landscape") {
      await page.goto(url("#/room"));
      await page.fill("#candName", "Lena Landscape"); await page.check("#consent"); await page.click("#startBtn");
      await page.getByRole("heading", { name: "Camera ready" }).waitFor({ timeout: 15000 });
      await page.getByRole("button", { name: "Skip calibration" }).click();
      await page.click("#goBtn"); await page.locator("#ans-0").waitFor();
      const h = await page.evaluate(() => document.querySelector("#roombar").getBoundingClientRect().height);
      ok("3 phone landscape: sticky room bar leaves room to work (≤ 25% of the height)", h <= 390 * 0.25, `${Math.round(h)}px`);
      await page.screenshot({ path: path.join(OUT, "usability-03-landscape.png") });
    }
    await page.context().close();
  }

  /* 4. Long content: long names and questions still fit. */
  {
    const page = await newPage({ viewport: { width: 375, height: 760 }, isMobile: true, hasTouch: true });
    await page.goto(url("#/"));
    await page.evaluate(() => localStorage.setItem("audition.config.v1", JSON.stringify({
      company: "Internationale Gesellschaft für Zusammenarbeit und Entwicklungsfinanzierung",
      role: "Principal Distributed Systems Reliability Engineer (Payments Infrastructure)",
      behavioral: ["Tell me about the most complicated production incident you were responsible for, what you did in the first hour, and what you changed afterwards so it could not happen again.", "Short one?", "A third question to check that three questions fit as well."],
      behavioralSeconds: 60, technicalSeconds: 60,
    })));
    await page.goto(url("#/room"));
    await page.locator("#stage h2").waitFor();
    ok("4 long role and company: no sideways scrolling in the room", !(await hscroll(page)));
    await page.fill("#candName", "Maximilian Alexander von Hohenzollern-Sigmaringen"); await page.check("#consent"); await page.click("#startBtn");
    await page.getByRole("heading", { name: "Camera ready" }).waitFor({ timeout: 15000 });
    await page.getByRole("button", { name: "Skip calibration" }).click(); await page.click("#goBtn");
    await page.locator("#ans-2").waitFor();
    ok("4 three long questions: no sideways scrolling", !(await hscroll(page)));
    await page.click("#nextBtn"); await page.locator("#code").waitFor(); await page.click("#submitBtn");
    await page.locator(".report-head").waitFor({ timeout: 20000 });
    ok("4 long names: report has no sideways scrolling", !(await hscroll(page)));
    await page.screenshot({ path: path.join(OUT, "usability-04-long-report.png"), fullPage: true });
    await page.context().close();
  }

  /* 5. Timers: the questions end on their own, then the audition submits itself. */
  {
    const page = await newPage();
    await page.goto(url("#/room"));
    await page.fill("#candName", "Tim Timer"); await page.check("#consent"); await page.click("#startBtn");
    await page.getByRole("heading", { name: "Camera ready" }).waitFor({ timeout: 15000 });
    await page.getByRole("button", { name: "Skip calibration" }).click(); await page.click("#goBtn");
    await page.locator("#ans-0").waitFor();
    await page.waitForFunction(() => document.querySelector("#roombar")?.classList.contains("low"), null, { timeout: 20000 });
    const red = await page.evaluate(() => getComputedStyle(document.querySelector("#rbTimer")).color);
    ok("5 last 10 seconds: the timer turns red", red === "rgb(228, 0, 43)", red);
    await page.locator("#code").waitFor({ timeout: 20000 });
    ok("5 questions end on their own and the coding task opens", await current(page) === "Code");
    await page.locator(".report-head").waitFor({ timeout: 40000 });
    const sub = await page.locator(".slate-fields").innerText();
    ok("5 audition submits itself when time runs out", /When time ran out/.test(sub), sub.replace(/\s+/g, " ").slice(0, 120));
    await page.context().close();
  }

  /* 6. Leaving mid-audition and coming back starts clean, without errors. */
  {
    const page = await newPage();
    const before = errors.length;
    await page.goto(url("#/room"));
    await page.fill("#candName", "Bea Back"); await page.check("#consent"); await page.click("#startBtn");
    await page.getByRole("heading", { name: "Camera ready" }).waitFor({ timeout: 15000 });
    await page.getByRole("button", { name: "Skip calibration" }).click(); await page.click("#goBtn");
    await page.locator("#ans-0").waitFor();
    await page.goBack(); await page.waitForTimeout(800);
    await page.goForward(); await page.locator("#consent").waitFor();
    ok("6 back and forward mid-audition returns to a fresh consent step", await current(page) === "Consent");
    const leftovers = await page.evaluate(() => ({ calib: !!document.querySelector(".calib"), rec: !document.querySelector("#rchip") || document.querySelector("#rchip").hidden }));
    ok("6 no leftover overlay or recording indicator", !leftovers.calib && leftovers.rec, JSON.stringify(leftovers));
    ok("6 no script errors while leaving and coming back", errors.length === before, errors.slice(before).join(" | "));
    await page.context().close();
  }

  /* 7. Reduced motion, headings, titles and amount of text. */
  {
    const page = await newPage({ reducedMotion: "reduce" });
    const titles = new Set(); const counts = {};
    for (const [name, hash] of [["home", "#/"], ["setup", "#/setup"], ["room", "#/room"], ["report", "#/report"]]) {
      await page.goto(url(hash)); await page.waitForTimeout(300);
      titles.add(await page.title());
      const h1 = await page.locator("h1").count();
      ok(`7 ${name}: exactly one page heading (h1)`, h1 === 1, `${h1}`);
      counts[name] = await words(page);
    }
    ok("7 every page has its own title", titles.size === 4, [...titles].join(" / "));
    ok("7 home stays short (under 140 words)", counts.home < 140, `${counts.home} words`);
    console.log("WORDS:", JSON.stringify(counts));
    await page.goto(url("#/room"));
    await page.fill("#candName", "Rita Reduced"); await page.check("#consent"); await page.click("#startBtn");
    await page.getByRole("heading", { name: "Camera ready" }).waitFor({ timeout: 15000 });
    await page.getByRole("button", { name: "Skip calibration" }).click(); await page.click("#goBtn");
    await page.locator("#rchip:not([hidden])").waitFor({ timeout: 10000 });
    const anim = await page.evaluate(() => getComputedStyle(document.querySelector("#rchip .rdot")).animationName);
    ok("7 reduced motion: the REC dot stops pulsing", anim === "none", anim);
    const meter = await page.evaluate(async () => { await new Promise(r => setTimeout(r, 2500)); return document.querySelector("#vchip .vmeter i")?.style.width; });
    ok("7 sound meter moves during the voice interview", meter && meter !== "0%", meter);
    await page.context().close();
  }
} catch (error) {
  ok("usability run finished without a crash", false, error.message.split("\n")[0]);
}
ok("no script errors on any page", errors.length === 0, [...new Set(errors)].slice(0, 5).join(" | "));
await browser.close();
fs.writeFileSync(path.join(OUT, "usability-results.json"), JSON.stringify({ base: BASE, checks }, null, 2));
const failed = checks.filter(c => !c.pass).length;
console.log(`usability: ${checks.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
