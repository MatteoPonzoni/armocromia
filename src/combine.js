// Unione di piu' foto e decisione sulla terza foto.

import { labToLch } from "./color.js";
import { classify, computeAxes } from "./classify.js";

function avgZone(zones) {
  const z = zones.filter(Boolean);
  if (!z.length) return null;
  const Lab = {
    L: z.reduce((s, v) => s + v.L, 0) / z.length,
    a: z.reduce((s, v) => s + v.a, 0) / z.length,
    b: z.reduce((s, v) => s + v.b, 0) / z.length,
  };
  return { ...Lab, ...labToLch(Lab) };
}

// Media per zona delle caratteristiche di piu' foto valide.
export function combineFeatures(list) {
  return {
    skin: avgZone(list.map((f) => f.skin)),
    hair: avgZone(list.map((f) => f.hair)),
    eyes: avgZone(list.map((f) => f.eyes)),
  };
}

// Divergenza: le due foto danno stagioni diverse E almeno un asse differisce molto.
// SOGLIA DI PARTENZA da tarare.
export const DIVERGENCE_AXIS = 0.5;

export function photosDiverge(featA, featB, th = DIVERGENCE_AXIS) {
  const a = classify(featA), b = classify(featB);
  if (a.season === b.season) return false;
  const d = ["T", "V", "K"].map((k) => Math.abs(a.axes[k] - b.axes[k]));
  return Math.max(...d) >= th;
}

// Una zona mancante (capelli o occhi non rilevati) non permette la stagione:
// serve la correzione manuale.
export function missingZones(features) {
  return ["hair", "eyes"].filter((z) => !features[z]);
}

export function finalResult(photos, { quality = 1 } = {}) {
  const combined = combineFeatures(photos);
  const missing = missingZones(combined);
  if (missing.length) return { needsManual: missing };
  const result = classify(combined, { quality });
  return { result, combined };
}

export { computeAxes };
