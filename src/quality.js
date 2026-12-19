// Controlli di qualita' di una foto. Ogni controllo ritorna un motivo (chiave di
// traduzione) se la foto non va bene. SOGLIE DI PARTENZA da tarare con foto di prova.

import { rgbToLab } from "./color.js";

export const QUALITY_LIMITS = {
  minFaceWidthFraction: 0.30, // viso largo almeno il 30% del lato corto dell'immagine
  maxYawRatio: 0.18,          // asimmetria naso/bordi, ~15 gradi
  maxBlink: 0.4,
  minSkinL: 35, maxSkinL: 92,
  maxCheekDeltaE: 8,          // luce non uniforme tra le due guance
  maxPaperCast: 14,           // dominante residua del foglio (croma a*b*)
  minSharpness: 6,            // varianza del Laplaciano (scala 0-255) sull'area occhi
};

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function deltaE76(a, b) {
  return Math.hypot(a.L - b.L, a.a - b.a, a.b - b.b);
}

// Posizione del naso tra i bordi del viso: 0.5 = frontale.
export function yawRatio(lm) {
  const r = lm[234].x, l = lm[454].x, n = lm[1].x;
  const w = Math.abs(l - r) || 1e-6;
  return Math.abs((n - r) / (l - r) - 0.5) * (Math.abs(l - r) / w);
}

// Varianza del Laplaciano su una finestra (nitidezza).
export function laplacianVariance(img, box) {
  const { data, width, height } = img;
  const x0 = Math.max(1, Math.floor(box.x0)), x1 = Math.min(width - 2, Math.ceil(box.x1));
  const y0 = Math.max(1, Math.floor(box.y0)), y1 = Math.min(height - 2, Math.ceil(box.y1));
  const g = (x, y) => { const i = (y * width + x) * 4; return 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]; };
  let n = 0, s = 0, s2 = 0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const v = 4 * g(x, y) - g(x - 1, y) - g(x + 1, y) - g(x, y - 1) - g(x, y + 1);
    n++; s += v; s2 += v * v;
  }
  if (!n) return 0;
  const mean = s / n;
  return s2 / n - mean * mean;
}

// Raccoglie i motivi di rifiuto. Ritorna { reasons:[chiave], quality:0..1 }.
// input: { faceCount, metrics, imgWidth (lato corto), landmarks, blink:{l,r}|null, skinL, cheeks:{l,r}|null (Lab),
//          paper:{fraction,cast}|null, hairPixels, sharpness, glassesLikely }
export function checkQuality(inp, lim = QUALITY_LIMITS) {
  const reasons = [];
  let penalty = 0;

  if (inp.faceCount === 0) return { reasons: ["noFace"], quality: 0 };
  if (inp.faceCount > 1) return { reasons: ["manyFaces"], quality: 0 };

  if (inp.metrics.width / inp.imgWidth < lim.minFaceWidthFraction) reasons.push("tooFar");
  if (yawRatio(inp.landmarks) > lim.maxYawRatio) reasons.push("notFrontal");
  if (inp.blink && Math.max(inp.blink.l, inp.blink.r) > lim.maxBlink) reasons.push("eyesClosed");
  if (inp.skinL < lim.minSkinL) reasons.push("tooDark");
  if (inp.skinL > lim.maxSkinL) reasons.push("tooBright");
  if (inp.cheeks && deltaE76(inp.cheeks.l, inp.cheeks.r) > lim.maxCheekDeltaE) reasons.push("unevenLight");
  if (inp.sharpness < lim.minSharpness) reasons.push("blurry");
  if (inp.hairPixels < 150) reasons.push("hairHidden");
  if (inp.glassesLikely) reasons.push("glasses");

  // Foglio: non blocca, ma abbassa la confidenza.
  if (!inp.paper) penalty += 0.35;
  else if (inp.paper.cast > lim.maxPaperCast) penalty += 0.15;

  const quality = reasons.length ? 0 : Math.max(0, 1 - penalty);
  return { reasons, quality, noPaper: !inp.paper };
}
