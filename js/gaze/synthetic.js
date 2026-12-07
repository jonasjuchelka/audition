// Synthetic face landmarks (478 points) for tests and the simulated-camera demo mode.
import { LM } from "./logic.js";

export function syntheticFace({ noseDx = 0, noseDy = 0, irisDx = 0, irisDy = 0, cx = 0.5, cy = 0.5, scale = 1 } = {}) {
  const lm = Array.from({ length: 478 }, () => ({ x: cx, y: cy, z: 0 }));
  const set = (i, x, y) => { lm[i] = { x: cx + (x - 0.5) * scale, y: cy + (y - 0.5) * scale, z: 0 }; };
  set(LM.leftCheek, 0.30, 0.50); set(LM.rightCheek, 0.70, 0.50);
  set(LM.forehead, 0.50, 0.25); set(LM.chin, 0.50, 0.80);
  set(LM.noseTip, 0.50 + noseDx, 0.55 + noseDy);
  set(LM.rOuter, 0.38, 0.42); set(LM.rInner, 0.44, 0.42); set(LM.rUpper, 0.41, 0.41); set(LM.rLower, 0.41, 0.43);
  set(LM.lInner, 0.56, 0.42); set(LM.lOuter, 0.62, 0.42); set(LM.lUpper, 0.59, 0.41); set(LM.lLower, 0.59, 0.43);
  set(LM.rIris, 0.41 + irisDx, 0.42 + irisDy); set(LM.lIris, 0.59 + irisDx, 0.42 + irisDy);
  // Iris ring points (469-472, 474-477) around each centre, so the overlay can draw circles.
  const ring = (c, start) => [[0.006, 0], [0, -0.006], [-0.006, 0], [0, 0.006]]
    .forEach(([dx, dy], k) => set(start + k, (c === "r" ? 0.41 : 0.59) + irisDx + dx, 0.42 + irisDy + dy));
  ring("r", 469); ring("l", 474);
  return lm;
}
