// README screenshots: a realistic ~90 s run with the simulated camera, desktop and phone.
// Usage: node tests/e2e/screens.mjs <base-url> <out-dir>
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const BASE = (process.argv[2] || "http://localhost:8000/").replace(/#.*$/, "");
const OUT = process.argv[3] || "docs";
fs.mkdirSync(OUT, { recursive: true });
const link = hash => { const u = new URL(BASE); u.searchParams.set("engine", "stub"); u.searchParams.set("voice", "stub"); u.searchParams.set("screen", "stub"); u.hash = hash; return u.toString(); };

async function run(name, ctxOpts) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  await page.goto(link("#/"));
  await page.screenshot({ path: path.join(OUT, `${name}-home.png`) });
  await page.goto(link("#/room"));
  await page.locator("#consent").check();
  await page.fill("#candName", "Alex Rivera");
  await page.locator("#startBtn").click();
  await page.getByRole("button", { name: "Start calibration" }).click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(OUT, `${name}-calibration.png`) });
  await page.locator("#goBtn").click({ timeout: 20000 });
  await page.waitForTimeout(3800);
  await page.locator("#ans-0").fill("We had two weeks to launch the payments page. I cut the saved-cards feature, shipped the core checkout, and added saved cards in the next sprint.");
  await page.waitForTimeout(2600);
  await page.locator("#ans-1").fill("A teammate wanted to rewrite the API in GraphQL. We compared both on one endpoint, measured, and kept REST for now.");
  await page.waitForFunction(() => document.querySelector("#chipText").textContent === "Looking away (left)", null, { timeout: 30000 });
  await page.waitForTimeout(900);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: path.join(OUT, `${name}-room.png`) });
  await page.waitForTimeout(4000);
  await page.getByRole("button", { name: "Continue to coding task" }).click();
  await page.waitForTimeout(5200);
  await page.locator("#code").fill("def top_k_frequent(nums, k):\n    counts = {}\n    for n in nums:\n        counts[n] = counts.get(n, 0) + 1\n    # Sort by frequency, most frequent first\n    return sorted(counts, key=counts.get, reverse=True)[:k]\n");
  await page.evaluate(() => {
    const dt = new DataTransfer(); dt.setData("text/plain", "return [n for n, _ in collections.Counter(nums).most_common(k)]  # pasted solution");
    document.querySelector("#code").dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true }));
  });
  await page.locator("#notes").fill("The old code sorted by number. Now it sorts the keys by their count, highest first.");
  await page.waitForTimeout(8000);
  await page.screenshot({ path: path.join(OUT, `${name}-code.png`) });
  // Submit after ~85 s so the report shows a few scripted look-aways.
  await page.waitForFunction(() => document.querySelector("#rbCountN") && Number(document.querySelector("#rbCountN").textContent) >= 4, null, { timeout: 120000 });
  await page.waitForTimeout(3000);
  await page.getByRole("button", { name: "Submit audition" }).click();
  await page.waitForFunction(() => location.hash === "#/report");
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, `${name}-report.png`), fullPage: name === "desktop" });
  await browser.close();
}

await Promise.all([
  run("desktop", { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 }),
  run("phone", { ...devices["iPhone 14"], defaultBrowserType: undefined }),
]);
console.log("done", fs.readdirSync(OUT));
