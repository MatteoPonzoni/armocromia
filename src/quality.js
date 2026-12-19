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
  maxClipped: 0.20,           // quota di pixel di pelle bruciati (canale >= 250): riflessi o flash
  maxHairOnSkin: 0.25,        // quota di una zona di pelle coperta dalla maschera dei capelli
  maxOutOfFrame: 0.02,        // quanto un landmark puo' uscire dall'immagine (frazione)
  glassesBridge: 0.15,        // contrasto relativo di una riga sul ponte del naso (montatura)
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

const gray = (data, i) => 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];

// Riga piu' marcata di un profilo di colori [r,g,b]: una fascia diversa da ENTRAMBI i lati,
// che tra loro invece si somigliano (pelle sopra e sotto la montatura), larga fino a 2*dMax
// campioni. Si misura il colore e non solo la luminosita', cosi' anche una montatura
// argento o oro su pelle chiara si vede. Un passaggio graduale (ombra delle sopracciglia,
// lato del naso) vale zero. Il risultato e' relativo alla luminosita' mediana.
export function bandStrength(p, dMin, dMax) {
  if (p.length < 2 * dMin + 1) return 0;
  const lum = p.map((c) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]).sort((x, y) => x - y);
  const ref = Math.max(20, lum[lum.length >> 1]);
  const dist = (x, y) => Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
  let best = 0;
  for (let d = dMin; d <= dMax; d++) {
    for (let i = d; i < p.length - d; i++) {
      const s = Math.min(dist(p[i], p[i - d]), dist(p[i], p[i + d])) - dist(p[i - d], p[i + d]);
      if (s > best) best = s;
    }
  }
  return best / ref;
}

// Indizi di occhiali dai landmark, senza modelli in piu'.
// Si guarda il ponte del naso tra gli angoli interni degli occhi, in un riquadro allineato
// alla linea degli occhi (cosi' una testa un po' inclinata non conta). La pelle li' e' liscia
// e le ombre del naso sono verticali: una riga orizzontale netta che attraversa TUTTA la
// larghezza del riquadro e' il ponte della montatura. Si misura la meta' sinistra e quella
// destra separatamente e si tiene la piu' debole, cosi' la punta di un sopracciglio da sola
// non basta. Il riquadro resta sotto le sopracciglia.
// Limiti: montature sottili e chiare, senza ponte visibile o senza bordo possono sfuggire.
export function glassesEvidence(img, lm, geom = GLASSES_GEOM) {
  const { data, width: W, height: H } = img;
  const P = (i) => ({ x: lm[i].x * W, y: lm[i].y * H });
  const rIn = P(133), lIn = P(362);
  const inner = Math.hypot(lIn.x - rIn.x, lIn.y - rIn.y);
  if (inner < 8) return { bridge: 0 };
  const u = { x: (lIn.x - rIn.x) / inner, y: (lIn.y - rIn.y) / inner };
  const v = { x: -u.y, y: u.x };                                  // verso il basso del viso
  const c = { x: (rIn.x + lIn.x) / 2, y: (rIn.y + lIn.y) / 2 };
  const dMin = Math.max(1, Math.round(inner * 0.03)), dMax = Math.max(dMin, Math.round(inner * 0.12));
  const halfW = geom.halfWidth * inner;
  const rows = Math.round((geom.below + geom.above) * inner);
  const cols = Math.max(2, Math.round(2 * halfW));
  const left = [], right = [];
  for (let r = 0; r <= rows; r++) {
    const b = -geom.above * inner + r;
    const sl = [0, 0, 0], sr = [0, 0, 0];
    let nl = 0, nr = 0;
    for (let q = 0; q <= cols; q++) {
      const a = -halfW + (2 * halfW * q) / cols;
      const x = Math.round(c.x + a * u.x + b * v.x), y = Math.round(c.y + a * u.y + b * v.y);
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const i = (y * W + x) * 4, acc = a < 0 ? sl : sr;
      acc[0] += data[i]; acc[1] += data[i + 1]; acc[2] += data[i + 2];
      if (a < 0) nl++; else nr++;
    }
    if (nl && nr) { left.push(sl.map((v) => v / nl)); right.push(sr.map((v) => v / nr)); }
  }
  return { bridge: Math.min(bandStrength(left, dMin, dMax), bandStrength(right, dMin, dMax)) };
}

// Geometria del riquadro sul ponte del naso, in frazioni della distanza tra gli angoli interni.
export const GLASSES_GEOM = { halfWidth: 0.12, above: 0.35, below: 0.05 };

export function glassesLikely(ev, lim = QUALITY_LIMITS) {
  return ev.bridge >= lim.glassesBridge;
}

// Quota di pixel con almeno un canale bruciato (>= 250).
export function clippedFraction(pixels) {
  if (!pixels.length) return 0;
  let n = 0;
  for (const p of pixels) if (p[0] >= 250 || p[1] >= 250 || p[2] >= 250) n++;
  return n / pixels.length;
}

// Quota di un cerchio coperta dalla maschera dei capelli (1 = capelli).
export function hairCoverage(mask, { cx, cy, r }) {
  if (!mask) return 0;
  const { data, width, height } = mask;
  let n = 0, h = 0;
  for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(height - 1, Math.ceil(cy + r)); y++)
    for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(width - 1, Math.ceil(cx + r)); x++)
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) { n++; if (data[y * width + x] === 1) h++; }
  return n ? h / n : 0;
}

// Il viso esce dall'inquadratura? (fronte o mento tagliati: niente foglio, zone incomplete)
export function outOfFrame(lm, lim = QUALITY_LIMITS) {
  const m = lim.maxOutOfFrame;
  return [10, 152, 234, 454].some((i) => lm[i].x < -m || lm[i].x > 1 + m || lm[i].y < -m || lm[i].y > 1 + m);
}

// Raccoglie i motivi di rifiuto. Ritorna { reasons:[chiave], quality:0..1 }.
// input: { faceCount, metrics, imgWidth (lato corto), landmarks, blink:{l,r}|null, skinL, cheeks:{l,r}|null (Lab),
//          paper:{fraction,cast}|null, hairPixels, sharpness, glassesLikely,
//          clipped (0..1, facoltativo), hairOnSkin (0..1, facoltativo) }
export function checkQuality(inp, lim = QUALITY_LIMITS) {
  const reasons = [];
  let penalty = 0;

  if (inp.faceCount === 0) return { reasons: ["noFace"], quality: 0 };
  if (inp.faceCount > 1) return { reasons: ["manyFaces"], quality: 0 };

  if (inp.landmarks && outOfFrame(inp.landmarks, lim)) reasons.push("outOfFrame");
  else if (inp.metrics.width / inp.imgWidth < lim.minFaceWidthFraction) reasons.push("tooFar");
  if (yawRatio(inp.landmarks) > lim.maxYawRatio) reasons.push("notFrontal");
  if (inp.blink && Math.max(inp.blink.l, inp.blink.r) > lim.maxBlink) reasons.push("eyesClosed");
  if (inp.skinL < lim.minSkinL) reasons.push("tooDark");
  if (inp.skinL > lim.maxSkinL) reasons.push("tooBright");
  else if ((inp.clipped ?? 0) > lim.maxClipped) reasons.push("glare");
  if (inp.cheeks && deltaE76(inp.cheeks.l, inp.cheeks.r) > lim.maxCheekDeltaE) reasons.push("unevenLight");
  if (inp.sharpness < lim.minSharpness) reasons.push("blurry");
  if (inp.hairPixels < 150) reasons.push("hairHidden");
  if ((inp.hairOnSkin ?? 0) > lim.maxHairOnSkin) reasons.push("hairOnFace");
  if (inp.glassesLikely) reasons.push("glasses");

  // Foglio: non blocca, ma abbassa la confidenza.
  if (!inp.paper) penalty += 0.35;
  else if (inp.paper.cast > lim.maxPaperCast) penalty += 0.15;

  const quality = reasons.length ? 0 : Math.max(0, 1 - penalty);
  return { reasons, quality, noPaper: !inp.paper };
}
