import { store, DEFAULT_CONFIG } from "../store.js";
import { esc, flash, copyText } from "../ui.js";

export function renderSetup(app) {
  const cfg = store.config();
  app.innerHTML = `
  <h1>Set up an audition</h1>
  <p class="lede">Every candidate gets the same questions, task and time. Saved in this browser for the demo.</p>
  <form class="card" id="setupForm" novalidate>
    <div class="row2">
      <label>Company <input name="company" autocomplete="organization" required value="${esc(cfg.company)}"></label>
      <label>Role <input name="role" required value="${esc(cfg.role)}"></label>
    </div>
    <fieldset>
      <legend>Behavioral questions</legend>
      <div id="qs"></div>
      <button type="button" class="btn ghost" id="addQ">+ Add question</button>
    </fieldset>
    <label>Coding task <textarea name="task" rows="3">${esc(cfg.task)}</textarea></label>
    <label>Starter code <textarea name="starter" class="code" spellcheck="false" autocapitalize="off" autocomplete="off" wrap="off">${esc(cfg.starter)}</textarea></label>
    <div class="row2">
      <label>Time for questions (seconds) <input name="behavioralSeconds" type="number" inputmode="numeric" min="20" max="1800" value="${cfg.behavioralSeconds}"></label>
      <label>Time for the coding task (seconds) <input name="technicalSeconds" type="number" inputmode="numeric" min="20" max="3600" value="${cfg.technicalSeconds}"></label>
    </div>
    <p class="notice err" id="formErr" hidden></p>
    <div class="actions">
      <button class="btn primary" type="submit" id="saveBtn">Save audition</button>
      <button class="btn ghost" type="button" id="demoBtn">Demo timings (1 min + 1 min)</button>
      <button class="btn ghost" type="button" id="resetBtn">Reset to example</button>
    </div>
  </form>
  <section class="card" id="summary" hidden aria-live="polite">
    <p class="notice ok" style="margin-bottom:14px">Saved. Send the candidate link; open the report after they submit.</p>
    <h2 id="sumTitle"></h2>
    <p class="small" id="sumMeta"></p>
    <label>Candidate link
      <span class="copy-row"><input class="field" id="candLink" readonly><button class="btn secondary" type="button" id="copyLink">Copy</button></span>
    </label>
    <div class="actions">
      <a class="btn primary" href="#/room">Open candidate room</a>
      <a class="btn ghost" href="#/report">Open report</a>
    </div>
  </section>`;

  const form = app.querySelector("#setupForm");
  const qs = app.querySelector("#qs");
  const addRow = (text = "") => {
    const row = document.createElement("div");
    row.className = "q-row";
    const n = qs.children.length + 1;
    row.innerHTML = `<textarea name="q" rows="2" aria-label="Question ${n}">${esc(text)}</textarea><button type="button" class="icon-btn" aria-label="Remove question ${n}">✕</button>`;
    row.querySelector("button").onclick = () => { if (qs.children.length > 1) row.remove(); else flash("Keep at least one question."); };
    qs.append(row);
    const ta = row.querySelector("textarea");
    const fit = () => { ta.style.height = "auto"; ta.style.height = `${ta.scrollHeight + 2}px`; };
    ta.addEventListener("input", fit); requestAnimationFrame(fit);
    return row;
  };
  cfg.behavioral.forEach(q => addRow(q));
  app.querySelector("#addQ").onclick = () => addRow().querySelector("textarea").focus();

  const showSummary = c => {
    const box = app.querySelector("#summary");
    box.hidden = false;
    app.querySelector("#sumTitle").textContent = `${c.role} at ${c.company}`;
    app.querySelector("#sumMeta").textContent =
      `${c.behavioral.length} question${c.behavioral.length === 1 ? "" : "s"} · coding task · ${duration(c.behavioralSeconds + c.technicalSeconds)} in total`;
    app.querySelector("#candLink").value = `${location.origin}${location.pathname}${location.search}#/room`;
  };
  app.querySelector("#copyLink").onclick = async () => {
    const ok = await copyText(app.querySelector("#candLink").value, app.querySelector("#candLink"));
    flash(ok ? "Link copied." : "Select the link and copy it.");
  };
  app.querySelector("#demoBtn").onclick = () => {
    form.behavioralSeconds.value = 60; form.technicalSeconds.value = 60;
    flash("Demo timings set. Save to keep them.");
  };
  app.querySelector("#resetBtn").onclick = () => { store.resetConfig(); renderSetup(app); flash("Example restored."); };

  form.addEventListener("submit", e => {
    e.preventDefault();
    const fd = new FormData(form);
    const num = (k, lo, hi, d) => { const v = Math.round(Number(fd.get(k))); return Number.isFinite(v) && v >= lo && v <= hi ? v : d; };
    const c = {
      company: String(fd.get("company") || "").trim(),
      role: String(fd.get("role") || "").trim(),
      behavioral: fd.getAll("q").map(s => String(s).trim()).filter(Boolean),
      task: String(fd.get("task") || "").trim() || DEFAULT_CONFIG.task,
      starter: String(fd.get("starter") || ""),
      behavioralSeconds: num("behavioralSeconds", 20, 1800, DEFAULT_CONFIG.behavioralSeconds),
      technicalSeconds: num("technicalSeconds", 20, 3600, DEFAULT_CONFIG.technicalSeconds),
    };
    const err = app.querySelector("#formErr");
    const missing = [!c.company && "company", !c.role && "role", !c.behavioral.length && "at least one question"].filter(Boolean);
    if (missing.length) { err.textContent = `Please add the ${missing.join(", ")}.`; err.hidden = false; return; }
    err.hidden = true;
    store.saveConfig(c);
    showSummary(c);
    app.querySelector("#summary").scrollIntoView({ behavior: "smooth", block: "start" });
  });

  if (store.hasSavedConfig()) showSummary(cfg);
}

function duration(sec) {
  const m = Math.floor(sec / 60), s = sec % 60;
  return [m && `${m} min`, s && `${s} s`].filter(Boolean).join(" ") || "0 s";
}
