// Offline check: after one online visit (camera started once), the site and the gaze model load with the server gone.
// Usage: node tests/e2e/offline.mjs   (starts its own static server on port 8123)
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const OUT = process.env.OUT || "e2e-out";
fs.mkdirSync(OUT, { recursive: true });
const PORT = 8123, BASE = `http://localhost:${PORT}/`;
const checks = [];
const ok = (name, pass, detail = "") => { checks.push({ name, pass: Boolean(pass), detail: String(detail) }); console.log(`  ${pass ? "PASS" : "FAIL"} [offline] ${name}${detail ? ` — ${detail}` : ""}`); };

const server = spawn("python3", ["-m", "http.server", String(PORT)], { cwd: ROOT, stdio: "ignore" });
await new Promise(r => setTimeout(r, 800));
const browser = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, permissions: ["camera"] });
  const page = await context.newPage();
  await page.goto(`${BASE}?fast=1&voice=off&screen=off#/room`);
  await page.waitForFunction(() => navigator.serviceWorker?.controller, null, { timeout: 15000 });
  ok("service worker controls the page", true);
  await page.locator("#consent").check();
  await page.locator("#startBtn").click();
  await page.getByRole("heading", { name: "Camera ready" }).waitFor({ timeout: 60000 });
  ok("online: model loaded", (await page.locator("#srcText").innerText()).includes("self-hosted"));

  server.kill(); await new Promise(r => setTimeout(r, 500));
  const down = await fetch(BASE).then(() => false, () => true);
  ok("server is really down", down);

  await page.reload();
  await page.locator("#consent").waitFor({ timeout: 15000 });
  ok("offline: page loads from the cache", (await page.title()).length > 0, await page.title());
  await page.locator("#consent").check();
  await page.locator("#startBtn").click();
  await page.getByRole("heading", { name: "Camera ready" }).waitFor({ timeout: 60000 });
  ok("offline: gaze model loads from the cache", (await page.locator("#srcText").innerText()).includes("self-hosted"), await page.locator("#srcText").innerText());
  await page.goto(`${BASE}?fast=1#/report`).catch(() => {});
  await page.goto(`${BASE}?fast=1#/`);
  ok("offline: home renders", await page.getByRole("heading", { level: 1 }).isVisible());
  await page.screenshot({ path: path.join(OUT, "offline-01.png") });
} catch (error) {
  ok("run completed without exceptions", false, error.message.split("\n")[0]);
} finally {
  await browser.close();
  server.kill();
}
fs.writeFileSync(path.join(OUT, "offline-results.json"), JSON.stringify({ checks }, null, 2));
const failed = checks.filter(c => !c.pass);
console.log(`\noffline: ${checks.length - failed.length} passed, ${failed.length} failed`);
process.exit(failed.length ? 1 : 0);
