// Face landmark engines. "mediapipe" runs Google's Face Landmarker in the browser (WebAssembly, on-device).
// "stub" simulates a face for automated tests and as a presentation fallback.
import { syntheticFace } from "./synthetic.js";

const MODEL_URL = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";
// Same-origin copy first (filled by the vendor workflow), then pinned CDN versions.
// The self-hosted bundle is a .js copy of vision_bundle.mjs, so any static host serves it with a JavaScript MIME type.
export const MEDIAPIPE_SOURCES = [
  { base: new URL("../../vendor/mediapipe/", import.meta.url).href, bundle: "vision_bundle.js", model: "face_landmarker.task", label: "self-hosted" },
  { base: "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/", bundle: "vision_bundle.mjs", model: MODEL_URL, label: "CDN 0.10.21" },
  { base: "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/", bundle: "vision_bundle.mjs", model: MODEL_URL, label: "CDN 0.10.14" },
];

export async function createMediaPipeEngine({ onStatus = () => {}, sources = MEDIAPIPE_SOURCES } = {}) {
  let lastError;
  for (const src of sources) {
    try {
      onStatus(`Loading gaze model (${src.label})…`);
      const vision = await import(/* @vite-ignore */ src.base + (src.bundle || "vision_bundle.mjs"));
      const fileset = await vision.FilesetResolver.forVisionTasks(src.base + "wasm");
      const modelAssetPath = src.model.startsWith("http") ? src.model : src.base + src.model;
      let landmarker;
      for (const delegate of ["GPU", "CPU"]) {
        try {
          landmarker = await vision.FaceLandmarker.createFromOptions(fileset, {
            baseOptions: { modelAssetPath, delegate }, runningMode: "VIDEO", numFaces: 1,
            outputFaceBlendshapes: false, outputFacialTransformationMatrixes: false,
          });
          break;
        } catch (error) { lastError = error; }
      }
      if (!landmarker) throw lastError;
      onStatus(`Gaze model ready (${src.label}).`);
      let lastTs = 0;
      return {
        name: "mediapipe", source: src.label,
        detect(video, now) {
          if (!video || video.readyState < 2) return null;
          const ts = Math.max(now, lastTs + 1); lastTs = ts;
          const result = landmarker.detectForVideo(video, ts);
          return result?.faceLandmarks?.[0] ?? null;
        },
        close() { try { landmarker.close(); } catch { /* already closed */ } },
      };
    } catch (error) {
      lastError = error;
      console.warn(`[gaze] ${src.label} failed:`, error?.message || error);
    }
  }
  throw new Error(`Gaze model could not be loaded: ${lastError?.message || lastError}`);
}

/**
 * Simulated face. During calibration it follows the target dot; during the audition it looks at the
 * screen, with a few scripted look-aways so the report has something to show.
 */
export function createStubEngine({ script = defaultScript } = {}) {
  let target = null; let t0 = null;
  return {
    name: "stub", source: "simulated camera",
    setTarget(t) { target = t; },
    detect(_video, now) {
      if (t0 === null) t0 = now;
      const jitter = () => (Math.random() - 0.5) * 0.004;
      if (target) return syntheticFace({ noseDx: target.x * 0.03 + jitter(), noseDy: target.y * 0.02 + jitter(), irisDx: target.x * 0.004 });
      const s = script((now - t0) / 1000);
      if (s === "no_face") return null;
      const pose = { screen: [0, 0, 0, 0], left: [0.16, 0, 0.01, 0], right: [-0.16, 0, -0.01, 0], down: [0, 0.12, 0, 0.008], up: [0, -0.12, 0, -0.008] }[s];
      return syntheticFace({ noseDx: pose[0] + jitter(), noseDy: pose[1] + jitter(), irisDx: pose[2], irisDy: pose[3] });
    },
    reset() { t0 = null; target = null; },
    close() {},
  };
}

export function defaultScript(sec) {
  const c = sec % 40;
  if (c >= 12 && c < 15) return "left";
  if (c >= 27 && c < 29.5) return "down";
  if (sec > 60 && c >= 33 && c < 34.2) return "no_face";
  return "screen";
}
