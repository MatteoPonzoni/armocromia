// Dalle rilevazioni (landmark, maschera capelli) all'insieme di caratteristiche di colore
// di una foto. Funzione pura: non dipende dal browser, quindi si prova con i test.

import { sampleZone, whiteBalanceGains, rgbToLab, labToLch, median } from "./color.js";
import { faceMetrics, skinCircles, irisRings, pixelsInCircle, pixelsInRing, pixelsInHair } from "./zones.js";
import { findPaper } from "./paper.js";
import { checkQuality, laplacianVariance, glassesEvidence, glassesLikely, clippedFraction, hairCoverage } from "./quality.js";

const SKIN_SAMPLE = { minPixels: 20 };

function labOf(zone) { return { L: zone.L, a: zone.a, b: zone.b }; }

// img: { data, width, height } RGBA. detection: { faceCount, landmarks, blink, hairMask }.
// Ritorna { ok, reasons, quality, features, details }.
export function extractFeatures(img, detection) {
  const { faceCount, landmarks: lm, blink = null, hairMask = null } = detection;
  if (faceCount !== 1) {
    const q = checkQuality({ faceCount });
    return { ok: false, reasons: q.reasons, quality: 0, features: null, details: {} };
  }
  const W = img.width, H = img.height;
  const metrics = faceMetrics(lm, W, H);
  const circles = skinCircles(lm, W, H);
  const rings = irisRings(lm, W, H);

  const cheekRpx = pixelsInCircle(img, circles.cheekR);
  const cheekLpx = pixelsInCircle(img, circles.cheekL);
  const foreheadPx = pixelsInCircle(img, circles.forehead);

  // Prima misura grezza della pelle per sapere quanto deve essere chiaro il foglio.
  const roughSkinL = median([...cheekRpx, ...cheekLpx, ...foreheadPx].map((p) => rgbToLab(p).L));

  const paper = findPaper(img, metrics, { skinL: roughSkinL });
  let gains = null, paperInfo = null;
  if (paper) {
    gains = whiteBalanceGains(paper.pixels);
    const rawLab = rgbToLab([0, 1, 2].map((i) => median(paper.pixels.map((p) => p[i]))));
    paperInfo = { fraction: paper.fraction, cast: Math.hypot(rawLab.a, rawLab.b) };
  }

  const tryZone = (px, opts) => { try { return sampleZone(px, gains, opts); } catch { return null; } };
  const cheekR = tryZone(cheekRpx, SKIN_SAMPLE), cheekL = tryZone(cheekLpx, SKIN_SAMPLE);
  const forehead = tryZone(foreheadPx, SKIN_SAMPLE);
  const skinZones = [cheekR, cheekL, forehead].filter(Boolean);

  const irisPx = [...pixelsInRing(img, rings.right), ...pixelsInRing(img, rings.left)];
  const eyes = tryZone(irisPx, { minPixels: 15 });

  let hairPx = [];
  if (hairMask) hairPx = pixelsInHair(img, hairMask, metrics);
  const hair = tryZone(hairPx, { minPixels: 60 });

  const eyeBox = {
    x0: Math.min(...[33, 263].map((i) => lm[i].x * W)) - 5, x1: Math.max(...[33, 263].map((i) => lm[i].x * W)) + 5,
    y0: lm[159].y * H - 10, y1: lm[145].y * H + 10,
  };
  const sharpness = laplacianVariance(img, eyeBox);
  const glasses = glassesEvidence(img, lm);
  const clipped = clippedFraction([...cheekRpx, ...cheekLpx, ...foreheadPx]);
  const hairOnSkin = hairMask ? Math.max(...[circles.cheekR, circles.cheekL, circles.forehead].map((c) => hairCoverage(hairMask, c))) : 0;

  if (!skinZones.length) {
    return { ok: false, reasons: ["noSkin"], quality: 0, features: null, details: { paper: paperInfo } };
  }
  const skinLab = {
    L: median(skinZones.map((z) => z.L)), a: median(skinZones.map((z) => z.a)), b: median(skinZones.map((z) => z.b)),
  };
  const skin = { ...skinLab, ...labToLch(skinLab) };

  const q = checkQuality({
    faceCount, metrics, imgWidth: Math.min(W, H), landmarks: lm, blink, skinL: skin.L,
    cheeks: cheekR && cheekL ? { l: labOf(cheekL), r: labOf(cheekR) } : null,
    paper: paperInfo, hairPixels: hairPx.length, sharpness, glassesLikely: glassesLikely(glasses), clipped, hairOnSkin,
  });

  const features = { skin, hair: hair ? { ...labOf(hair), L: hair.L, C: hair.C, h: hair.h } : null, eyes: eyes ? { ...labOf(eyes), L: eyes.L, C: eyes.C, h: eyes.h } : null };
  return {
    ok: q.reasons.length === 0, reasons: q.reasons, quality: q.quality,
    noPaper: q.noPaper, features, details: { paper: paperInfo, sharpness, hairPixels: hairPx.length, glasses, clipped, hairOnSkin },
  };
}
