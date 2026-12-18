import test from "node:test";
import assert from "node:assert/strict";
import { rgbToLab, labToLch, whiteBalanceGains, applyGains, linearRgbToLab, sampleZone, ita, REF_WHITE_LINEAR, median } from "../src/color.js";

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ""} atteso ${b}, trovato ${a}`);

test("bianco e nero in Lab", () => {
  const w = rgbToLab([255, 255, 255]);
  near(w.L, 100, 0.1); near(w.a, 0, 0.1); near(w.b, 0, 0.1);
  near(rgbToLab([0, 0, 0]).L, 0, 0.1);
});

test("rosso sRGB in Lab (valori noti)", () => {
  const r = rgbToLab([255, 0, 0]);
  near(r.L, 53.24, 0.2); near(r.a, 80.09, 0.3); near(r.b, 67.2, 0.3);
});

test("LCh: croma e tinta", () => {
  const r = labToLch({ L: 50, a: 10, b: 10 });
  near(r.C, Math.hypot(10, 10), 1e-9); near(r.h, 45, 1e-9);
  assert.ok(labToLch({ L: 50, a: 10, b: -10 }).h > 300);
});

test("ITA: pelle chiara > pelle scura", () => {
  assert.ok(ita({ L: 75, b: 15 }) > ita({ L: 45, b: 15 }));
});

test("il foglio bianco con dominante gialla torna neutro", () => {
  const paper = Array.from({ length: 50 }, () => [250, 235, 190]);
  const g = whiteBalanceGains(paper);
  const lin = applyGains([250, 235, 190], g);
  near(lin[0], REF_WHITE_LINEAR, 1e-6); near(lin[1], REF_WHITE_LINEAR, 1e-6); near(lin[2], REF_WHITE_LINEAR, 1e-6);
  const lab = linearRgbToLab(lin);
  near(lab.a, 0, 0.5); near(lab.b, 0, 0.5);
});

test("foglio troppo scuro viene rifiutato", () => {
  assert.throws(() => whiteBalanceGains([[0, 0, 0]]));
  assert.throws(() => whiteBalanceGains([]));
});

test("sampleZone ignora highlights e outlier", () => {
  const skin = [];
  for (let i = 0; i < 200; i++) skin.push([205 + (i % 5), 160 + (i % 4), 140 + (i % 3)]);
  for (let i = 0; i < 20; i++) skin.push([255, 255, 255]);      // riflessi
  for (let i = 0; i < 20; i++) skin.push([20, 10, 10]);          // ombre/ciglia
  for (let i = 0; i < 10; i++) skin.push([200, 30, 60]);         // labbra
  const clean = sampleZone(skin.slice(0, 200));
  const dirty = sampleZone(skin);
  near(dirty.L, clean.L, 3, "L");
  near(dirty.h, clean.h, 5, "h");
});

test("sampleZone: troppi pochi pixel", () => {
  assert.throws(() => sampleZone([[200, 150, 130]]));
});

test("mediana", () => {
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([1, 2, 3, 4]), 2.5);
});
