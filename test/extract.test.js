import test from "node:test";
import assert from "node:assert/strict";
import { extractFeatures } from "../src/extract.js";
import { LM } from "../src/zones.js";
import { rgbToLab } from "../src/color.js";

const W = 400, H = 500;

function fakeLandmarks() {
  const lm = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5 }));
  const set = (i, x, y) => { lm[i] = { x, y }; };
  set(LM.foreheadTop, 0.5, 0.15); set(LM.glabella, 0.5, 0.33); set(LM.noseTip, 0.5, 0.48);
  set(LM.chin, 0.5, 0.75); set(LM.faceR, 0.25, 0.45); set(LM.faceL, 0.75, 0.45);
  set(LM.rEyeOuter, 0.35, 0.36); set(LM.rEyeInner, 0.45, 0.36); set(LM.lEyeOuter, 0.65, 0.36); set(LM.lEyeInner, 0.55, 0.36);
  set(LM.rLidUp, 0.4, 0.34); set(LM.rLidDown, 0.4, 0.38); set(LM.lLidUp, 0.6, 0.34); set(LM.lLidDown, 0.6, 0.38);
  set(LM.mouthR, 0.42, 0.6); set(LM.mouthL, 0.58, 0.6);
  set(468, 0.4, 0.36); [469, 470, 471, 472].forEach((i, k) => set(i, 0.4 + 0.03 * Math.cos(k * 1.57), 0.36 + 0.03 * Math.sin(k * 1.57)));
  set(473, 0.6, 0.36); [474, 475, 476, 477].forEach((i, k) => set(i, 0.6 + 0.03 * Math.cos(k * 1.57), 0.36 + 0.03 * Math.sin(k * 1.57)));
  return lm;
}

// Immagine sintetica con texture leggera (per superare il controllo di nitidezza).
function scene({ cast = [1, 1, 1], withPaper = true, frame = null, glare = false }) {
  const data = new Uint8ClampedArray(W * H * 4);
  const put = (x, y, rgb) => {
    const i = (y * W + x) * 4;
    data[i] = Math.min(255, rgb[0] * cast[0]); data[i + 1] = Math.min(255, rgb[1] * cast[1]); data[i + 2] = Math.min(255, rgb[2] * cast[2]); data[i + 3] = 255;
  };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let rgb = [60, 70, 80];                                  // sfondo
    if (y > 75 && y < 380 && x > 100 && x < 300) rgb = [205, 160, 140]; // pelle
    if (y <= 100 && y > 40 && x > 90 && x < 310) rgb = [70, 40, 25];     // capelli (maschera sotto)
    if (withPaper && y >= 400 && x > 80 && x < 320) rgb = [232, 228, 222];
    if (glare && y > 200 && y < 300 && x > 100 && x < 300) rgb = [255, 252, 250];  // pelle bruciata dal flash
    const n = ((x * 7 + y * 13) % 5) - 2;                    // texture
    put(x, y, rgb.map((v) => v + n));
  }
  // iridi marroni
  for (const cx of [160, 240]) for (let y = 165; y < 195; y++) for (let x = cx - 14; x < cx + 14; x++)
    if ((x - cx) ** 2 + (y - 180) ** 2 < 144) put(x, y, [100, 65, 40]);
  // montatura: ponte orizzontale sul naso e due cerchi intorno agli occhi
  if (frame) {
    const t = frame.thick ?? 3;
    for (let y = 172; y < 172 + t; y++) for (let x = 172; x <= 228; x++) put(x, y, frame.rgb);
    for (const cx of [160, 240]) for (let y = 140; y < 225; y++) for (let x = cx - 45; x < cx + 45; x++) {
      const r = Math.hypot((x - cx) / 38, (y - 182) / 30);
      if (r >= 1 && r < 1 + t / 30) put(x, y, frame.rgb);
    }
  }
  return { data, width: W, height: H };
}

function hairMask() {
  const d = new Uint8Array(W * H);
  for (let y = 40; y <= 100; y++) for (let x = 90; x < 310; x++) d[y * W + x] = 1;
  return { data: d, width: W, height: H };
}

const det = () => ({ faceCount: 1, landmarks: fakeLandmarks(), blink: { l: 0.05, r: 0.05 }, hairMask: hairMask() });

test("scena neutra con foglio: foto valida, pelle chiara-calda, capelli scuri", () => {
  const r = extractFeatures(scene({}), det());
  assert.deepEqual(r.reasons, [], JSON.stringify(r.reasons));
  assert.equal(r.ok, true);
  assert.ok(r.features.skin.L > 60 && r.features.skin.L < 80);
  assert.ok(r.features.hair.L < 35);
  assert.ok(r.features.eyes.L < 50);
  assert.equal(r.quality, 1);
});

test("senza foglio: valida ma con confidenza ridotta", () => {
  const r = extractFeatures(scene({ withPaper: false }), det());
  assert.equal(r.noPaper, true);
  assert.ok(r.quality < 1);
});

test("la correzione col foglio annulla una luce gialla", () => {
  const neutral = extractFeatures(scene({}), det()).features.skin;
  const yellow = extractFeatures(scene({ cast: [1, 0.93, 0.7] }), det()).features.skin;
  const naive = rgbToLab([205 * 1, 160 * 0.93, 140 * 0.7]);
  assert.ok(Math.abs(yellow.b - neutral.b) < Math.abs(naive.b - neutral.b) * 0.4, `b* corretta ${yellow.b} vs neutra ${neutral.b}`);
});

test("nessun viso o piu' visi: rifiutata con motivo", () => {
  assert.deepEqual(extractFeatures(scene({}), { faceCount: 0 }).reasons, ["noFace"]);
  assert.deepEqual(extractFeatures(scene({}), { faceCount: 2 }).reasons, ["manyFaces"]);
});

test("capelli non visibili: motivo preciso", () => {
  const r = extractFeatures(scene({}), { ...det(), hairMask: { data: new Uint8Array(W * H), width: W, height: H } });
  assert.ok(r.reasons.includes("hairHidden"));
  assert.equal(r.features.hair, null);
});

test("occhiali con montatura scura: motivo 'glasses'", () => {
  const r = extractFeatures(scene({ frame: { rgb: [25, 20, 20] } }), det());
  assert.ok(r.reasons.includes("glasses"), JSON.stringify(r.details.glasses));
});

test("montatura sottile color argento su pelle chiara: rilevata dal colore", () => {
  const r = extractFeatures(scene({ frame: { rgb: [178, 178, 182], thick: 2 } }), det());
  assert.ok(r.reasons.includes("glasses"), JSON.stringify(r.details.glasses));
});

test("senza occhiali il ponte del naso e' pulito", () => {
  const r = extractFeatures(scene({}), det());
  assert.ok(r.details.glasses.bridge < 0.05, JSON.stringify(r.details.glasses));
});

test("capelli sulla fronte: motivo 'hairOnFace'", () => {
  const m = hairMask();
  for (let y = 100; y <= 140; y++) for (let x = 150; x < 250; x++) m.data[y * W + x] = 1;
  const r = extractFeatures(scene({}), { ...det(), hairMask: m });
  assert.ok(r.reasons.includes("hairOnFace"));
});

test("pelle bruciata da flash o sole: motivo 'glare'", () => {
  const r = extractFeatures(scene({ glare: true }), det());
  assert.ok(r.reasons.includes("glare"), `clipped ${r.details.clipped}`);
});

test("viso tagliato dall'inquadratura: motivo 'outOfFrame'", () => {
  const d = det();
  d.landmarks[LM.chin] = { x: 0.5, y: 1.1 };
  const r = extractFeatures(scene({}), d);
  assert.ok(r.reasons.includes("outOfFrame"));
});
