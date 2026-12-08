// Screen + microphone recording on the candidate's device (desktop browsers only; iPhones cannot share the screen).
// The video stays in this browser (IndexedDB) and is shown in the report; nothing is uploaded.

export const screenSupported = () => Boolean(navigator.mediaDevices?.getDisplayMedia);

/** Ask for the entire screen and the microphone. Returns { screen, mic, surface }. */
export async function startScreenCapture({ stub = false } = {}) {
  if (stub) return stubCapture();
  if (!screenSupported()) throw new Error("Screen recording needs a computer (Chrome, Edge, Firefox or Safari on a Mac/PC).");
  let screen;
  try {
    screen = await navigator.mediaDevices.getDisplayMedia({ video: { displaySurface: "monitor", frameRate: { ideal: 5, max: 10 } }, audio: false });
  } catch (error) {
    if (error?.name === "NotAllowedError") throw new Error("Screen sharing was cancelled or blocked. Click again and choose your entire screen.");
    throw new Error(`Screen sharing could not start (${error?.name || error?.message || error}).`);
  }
  const track = screen.getVideoTracks()[0];
  const surface = track?.getSettings?.().displaySurface;
  if (surface && surface !== "monitor") {
    screen.getTracks().forEach(t => t.stop());
    throw new Error("Please share your entire screen, not a single tab or window.");
  }
  let mic = null;
  try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
  catch { /* recording continues without voice; the report says so */ }
  return { screen, mic, surface: surface || "screen" };
}

/** Pick a recording format the browser supports (Chrome/Firefox: WebM, Safari: MP4). */
export function pickMime() {
  const options = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4;codecs=avc1,mp4a", "video/mp4"];
  if (typeof MediaRecorder === "undefined") return null;
  return options.find(m => MediaRecorder.isTypeSupported?.(m)) || "";
}

/** Record screen video + microphone audio into one file. Returns { mime, stop(): Promise<Blob|null> }. */
export function startRecording({ screen, mic }) {
  const mime = pickMime();
  if (mime === null) throw new Error("This browser cannot record video.");
  const tracks = [...screen.getVideoTracks(), ...(mic ? mic.getAudioTracks() : [])];
  const rec = new MediaRecorder(new MediaStream(tracks), { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: 900_000, audioBitsPerSecond: 64_000 });
  const chunks = [];
  rec.ondataavailable = e => { if (e.data?.size) chunks.push(e.data); };
  rec.start(1000);
  return {
    mime: rec.mimeType || mime,
    stop: () => new Promise(resolve => {
      if (rec.state === "inactive") return resolve(chunks.length ? new Blob(chunks, { type: rec.mimeType || mime || "video/webm" }) : null);
      rec.onstop = () => resolve(chunks.length ? new Blob(chunks, { type: rec.mimeType || mime || "video/webm" }) : null);
      try { rec.stop(); } catch { resolve(null); }
    }),
  };
}

export function stopStreams(...streams) {
  for (const s of streams) s?.getTracks().forEach(t => t.stop());
}

/** Simulated screen (?screen=stub): an animated canvas plus the real microphone (a silent track if there is none), for tests and demos. */
async function stubCapture() {
  const c = document.createElement("canvas"); c.width = 1280; c.height = 720;
  const g = c.getContext("2d"); const t0 = performance.now();
  const paint = () => {
    const s = ((performance.now() - t0) / 1000).toFixed(1);
    g.fillStyle = "#000000"; g.fillRect(0, 0, 1280, 720);
    g.fillStyle = "#7fa7ff"; g.font = "800 48px Archivo, sans-serif"; g.fillText("Simulated screen", 60, 120);
    g.fillStyle = "#f1f2f5"; g.font = "32px 'IBM Plex Mono', monospace"; g.fillText(`t = ${s} s`, 60, 200);
  };
  paint();
  const timer = setInterval(paint, 200);
  const screen = c.captureStream(5);
  screen.getVideoTracks()[0].addEventListener("ended", () => clearInterval(timer));
  let mic = null;
  try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); } catch { /* no microphone */ }
  if (!mic) try {
    const ac = new AudioContext(); const osc = ac.createOscillator(); const gain = ac.createGain();
    gain.gain.value = 0.0001; const dest = ac.createMediaStreamDestination();
    osc.connect(gain).connect(dest); osc.start(); mic = dest.stream;
  } catch { /* no audio */ }
  return { screen, mic, surface: "simulated" };
}
