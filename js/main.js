// Hash router: #/ home, #/setup company, #/room candidate, #/report reviewer.
import { renderHome } from "./views/home.js";
import { renderSetup } from "./views/setup.js";
import { renderRoom } from "./views/room.js";
import { renderReport } from "./views/report.js";

const ROUTES = {
  "": { view: renderHome, title: "Audition" },
  setup: { view: renderSetup, title: "Set up an audition · Audition" },
  room: { view: renderRoom, title: "Candidate room · Audition" },
  report: { view: renderReport, title: "Report · Audition" },
};

let cleanup = null;
function route() {
  const name = location.hash.replace(/^#\/?/, "").split(/[?/]/)[0];
  const r = ROUTES[name] ?? ROUTES[""];
  try { cleanup?.(); } catch (error) { console.warn("[audition] cleanup failed", error); }
  cleanup = null;
  const app = document.getElementById("app");
  app.innerHTML = "";
  document.title = r.title;
  document.querySelectorAll(".nav a").forEach(a => {
    const on = a.getAttribute("href") === `#/${name}`;
    a.classList.toggle("active", on);
    if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
  window.scrollTo(0, 0);
  cleanup = r.view(app) || null;
  app.focus({ preventScroll: true });
}

window.addEventListener("hashchange", route);
window.addEventListener("error", e => console.error("[audition] error:", e.message));
route();

// Offline support (see sw.js). ?nosw=1 turns it off and removes an installed worker.
if ("serviceWorker" in navigator) {
  if (new URLSearchParams(location.search).get("nosw") === "1") {
    navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister())).catch(() => {});
  } else {
    const register = () => navigator.serviceWorker.register("sw.js").catch(e => console.warn("[audition] offline support unavailable", e));
    if (document.readyState === "complete") register(); else window.addEventListener("load", register);
  }
}
