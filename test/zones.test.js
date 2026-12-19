import test from "node:test";
import assert from "node:assert/strict";
import { skinCircles, irisRings, pixelsInCircle, pixelsInRing, faceMetrics, LM } from "../src/zones.js";
import { findPaper } from "../src/paper.js";
import { checkQuality, yawRatio, laplacianVariance, bandStrength, clippedFraction, hairCoverage } from "../src/quality.js";

// Viso sintetico 400x500 con i landmark principali in posizioni plausibili.
function fakeLandmarks() {
  const lm = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5 }));
  const set = (i, x, y) => { lm[i] = { x, y }; };
  set(LM.foreheadTop, 0.5, 0.15); set(LM.glabella, 0.5, 0.33); set(LM.noseTip, 0.5, 0.48);
  set(LM.chin, 0.5, 0.75); set(LM.faceR, 0.25, 0.45); set(LM.faceL, 0.75, 0.45);
  set(LM.rEyeOuter, 0.35, 0.36); set(LM.rEyeInner, 0.45, 0.36);
  set(LM.lEyeOuter, 0.65, 0.36); set(LM.lEyeInner, 0.55, 0.36);
  set(LM.rLidUp, 0.4, 0.345); set(LM.rLidDown, 0.4, 0.375);
  set(LM.lLidUp, 0.6, 0.345); set(LM.lLidDown, 0.6, 0.375);
  set(LM.mouthR, 0.42, 0.6); set(LM.mouthL, 0.58, 0.6);
  set(468, 0.4, 0.36); [469, 470, 471, 472].forEach((i, k) => set(i, 0.4 + 0.02 * Math.cos(k * 1.57), 0.36 + 0.02 * Math.sin(k * 1.57)));
  set(473, 0.6, 0.36); [474, 475, 476, 477].forEach((i, k) => set(i, 0.6 + 0.02 * Math.cos(k * 1.57), 0.36 + 0.02 * Math.sin(k * 1.57)));
  return lm;
}

function solid(w, h, rgb) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) { data[i * 4] = rgb[0]; data[i * 4 + 1] = rgb[1]; data[i * 4 + 2] = rgb[2]; data[i * 4 + 3] = 255; }
  return { data, width: w, height: h };
}

test("le zone della pelle stanno dentro al viso e non si sovrappongono a naso e bocca", () => {
  const W = 400, H = 500, lm = fakeLandmarks();
  const m = faceMetrics(lm, W, H);
  const z = skinCircles(lm, W, H);
  for (const c of Object.values(z)) {
    assert.ok(c.cx - c.r > m.box.x0 && c.cx + c.r < m.box.x1, "dentro in orizzontale");
    assert.ok(c.cy - c.r > m.box.y0 && c.cy + c.r < m.box.y1, "dentro in verticale");
  }
  const nose = { x: 0.5 * W, y: 0.48 * H }, mouthY = 0.6 * H;
  for (const c of [z.cheekR, z.cheekL]) {
    assert.ok(Math.hypot(c.cx - nose.x, c.cy - nose.y) > c.r * 2, "lontano dal naso");
    assert.ok(c.cy < mouthY, "sopra la bocca");
  }
  assert.ok(z.forehead.cy < 0.33 * H, "la fronte sta sopra le sopracciglia");
  assert.ok(z.cheekR.cx < z.cheekL.cx);
});

test("anello dell'iride: esclude pupilla e palpebre", () => {
  const W = 400, H = 500, lm = fakeLandmarks();
  const rings = irisRings(lm, W, H);
  assert.ok(rings.right.rIn < rings.right.rOut && rings.right.rOut < rings.right.radius);
  const img = solid(W, H, [90, 60, 40]);
  const px = pixelsInRing(img, rings.right);
  assert.ok(px.length > 10);
});

test("pixelsInCircle conta i pixel giusti", () => {
  const img = solid(100, 100, [10, 20, 30]);
  const px = pixelsInCircle(img, { cx: 50, cy: 50, r: 10 });
  assert.ok(Math.abs(px.length - Math.PI * 100) < 25);
});

test("foglio bianco: trovato sotto il mento, assente se non c'e'", () => {
  const W = 400, H = 500, lm = fakeLandmarks();
  const m = faceMetrics(lm, W, H);
  const img = solid(W, H, [190, 150, 130]);
  assert.ok(findPaper(img, m, { skinL: 65 }) === null, "nessun foglio su un'immagine di sola pelle");
  for (let y = 420; y < 500; y++) for (let x = 100; x < 300; x++) {
    const i = (y * W + x) * 4; img.data[i] = 235; img.data[i + 1] = 228; img.data[i + 2] = 200;
  }
  const p = findPaper(img, m, { skinL: 65 });
  assert.ok(p !== null && p.fraction > 0.05, "trovato");
});

test("qualita': motivi precisi e confidenza ridotta senza foglio", () => {
  const W = 400, H = 500, lm = fakeLandmarks();
  const base = {
    faceCount: 1, metrics: faceMetrics(lm, W, H), imgWidth: W, landmarks: lm,
    blink: { l: 0.1, r: 0.1 }, skinL: 65, cheeks: { l: { L: 65, a: 15, b: 20 }, r: { L: 66, a: 15, b: 20 } },
    paper: { fraction: 0.1, cast: 4 }, hairPixels: 500, sharpness: 30, glassesLikely: false,
  };
  assert.deepEqual(checkQuality(base).reasons, []);
  assert.equal(checkQuality(base).quality, 1);
  assert.ok(checkQuality({ ...base, paper: null }).quality < 1);
  assert.deepEqual(checkQuality({ ...base, skinL: 20 }).reasons, ["tooDark"]);
  assert.deepEqual(checkQuality({ ...base, cheeks: { l: { L: 70, a: 15, b: 20 }, r: { L: 55, a: 15, b: 20 } } }).reasons, ["unevenLight"]);
  assert.deepEqual(checkQuality({ ...base, faceCount: 0 }).reasons, ["noFace"]);
  assert.deepEqual(checkQuality({ ...base, faceCount: 2 }).reasons, ["manyFaces"]);
  assert.deepEqual(checkQuality({ ...base, glassesLikely: true }).reasons, ["glasses"]);
});

test("viso girato: yawRatio alto", () => {
  const lm = fakeLandmarks();
  assert.ok(yawRatio(lm) < 0.01);
  lm[1] = { x: 0.65, y: 0.48 };
  assert.ok(yawRatio(lm) > 0.18);
});

test("nitidezza: un'immagine piatta e' sfocata, una a scacchi e' nitida", () => {
  const flat = solid(60, 60, [128, 128, 128]);
  const checker = solid(60, 60, [0, 0, 0]);
  for (let y = 0; y < 60; y++) for (let x = 0; x < 60; x++) if ((x + y) % 2) { const i = (y * 60 + x) * 4; checker.data[i] = checker.data[i + 1] = checker.data[i + 2] = 255; }
  const box = { x0: 0, x1: 59, y0: 0, y1: 59 };
  assert.ok(laplacianVariance(flat, box) < 1);
  assert.ok(laplacianVariance(checker, box) > 1000);
});

test("bandStrength: una fascia vale, un passaggio graduale o un gradino no", () => {
  const skin = [200, 160, 140];
  const flat = Array.from({ length: 30 }, () => skin);
  const band = flat.map((c, i) => (i >= 14 && i < 17 ? [30, 25, 25] : c));
  const ramp = flat.map((c, i) => c.map((v) => v - 4 * i));          // ombra che scende
  const step = flat.map((c, i) => (i < 15 ? [90, 70, 60] : c));     // sopracciglio sopra, pelle sotto
  assert.ok(bandStrength(band, 2, 5) > 0.5);
  assert.ok(bandStrength(flat, 2, 5) < 0.01);
  assert.ok(bandStrength(ramp, 2, 5) < 0.01);
  assert.ok(bandStrength(step, 2, 5) < 0.01);
});

test("clippedFraction e hairCoverage", () => {
  assert.equal(clippedFraction([[255, 200, 180], [200, 160, 140]]), 0.5);
  assert.equal(clippedFraction([]), 0);
  const m = { data: new Uint8Array(100), width: 10, height: 10 };
  for (let i = 0; i < 50; i++) m.data[i] = 1;                       // meta' alta
  const c = hairCoverage(m, { cx: 5, cy: 5, r: 3 });
  assert.ok(c > 0.3 && c < 0.7, String(c));
  assert.equal(hairCoverage(null, { cx: 5, cy: 5, r: 3 }), 0);
});
