// Small DOM helpers shared by the views.
const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ESC[c]);

/** m:ss for a duration in milliseconds. */
export function clock(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
/** m:ss for a timestamp in milliseconds (rounded down). */
export function stamp(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
export const secs = ms => `${(ms / 1000).toFixed(1)} s`;

let flashTimer;
export function flash(text) {
  let el = document.querySelector(".flash");
  if (!el) { el = document.createElement("div"); el.className = "flash"; el.setAttribute("role", "status"); document.body.append(el); }
  el.textContent = text; el.hidden = false;
  clearTimeout(flashTimer); flashTimer = setTimeout(() => { el.hidden = true; }, 2600);
}

export async function copyText(text, input) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    if (input) { input.select(); try { return document.execCommand("copy"); } catch { return false; } }
    return false;
  }
}

const q = new URLSearchParams(location.search);
export const params = {
  engine: q.get("engine") === "stub" ? "stub" : "mediapipe",
  fast: q.get("fast") === "1",
  // Voice interviewer and screen recording: on by default; "stub" = scripted stand-in (tests/demos), "off" = not used.
  voice: ["stub", "off"].includes(q.get("voice")) ? q.get("voice") : "on",
  screen: ["stub", "off"].includes(q.get("screen")) ? q.get("screen") : "on",
};
