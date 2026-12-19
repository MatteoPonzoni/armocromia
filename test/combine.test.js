import test from "node:test";
import assert from "node:assert/strict";
import { combineFeatures, photosDiverge, finalResult, missingZones } from "../src/combine.js";
import { applyOverrides, HAIR_PRESETS, EYE_PRESETS } from "../src/presets.js";
import { labToLch } from "../src/color.js";

const z = (L, C, h) => ({ L, C, h, a: C * Math.cos((h * Math.PI) / 180), b: C * Math.sin((h * Math.PI) / 180) });
const springish = { skin: z(75, 24, 66), hair: z(62, 30, 70), eyes: z(55, 32, 230) };
const winterish = { skin: z(72, 18, 42), hair: z(15, 5, 260), eyes: z(25, 28, 250) };

test("la media di due foto sta tra le due", () => {
  const c = combineFeatures([springish, winterish]);
  assert.ok(c.skin.L > 72 && c.skin.L < 75);
  assert.ok(c.hair.L > 15 && c.hair.L < 62);
});

test("zone mancanti in una foto: si usa l'altra", () => {
  const c = combineFeatures([{ ...springish, hair: null }, springish]);
  assert.ok(Math.abs(c.hair.L - springish.hair.L) < 1e-9);
});

test("foto molto diverse divergono, simili no", () => {
  assert.equal(photosDiverge(springish, winterish), true);
  assert.equal(photosDiverge(springish, { ...springish, skin: z(74, 24, 65) }), false);
});

test("senza capelli o occhi serve la correzione manuale", () => {
  assert.deepEqual(missingZones({ skin: springish.skin, hair: null, eyes: null }), ["hair", "eyes"]);
  const r = finalResult([{ skin: springish.skin, hair: null, eyes: springish.eyes }]);
  assert.deepEqual(r.needsManual, ["hair"]);
});

test("la correzione manuale sostituisce capelli e occhi e cambia il risultato", () => {
  const photo = { skin: z(72, 18, 50), hair: z(60, 28, 70), eyes: z(50, 30, 230) };
  const before = finalResult([photo]).result;
  const fixed = applyOverrides(photo, { hair: "black", eyes: "darkBrown" });
  assert.equal(fixed.hair, HAIR_PRESETS.black);
  assert.equal(fixed.eyes, EYE_PRESETS.darkBrown);
  const after = finalResult([fixed]).result;
  assert.ok(after.axes.V < before.axes.V, "capelli neri scuriscono il valore");
});

test("i preset hanno LCh coerente", () => {
  const p = HAIR_PRESETS.blond;
  const lch = labToLch(p);
  assert.ok(Math.abs(lch.C - p.C) < 1e-9);
});
