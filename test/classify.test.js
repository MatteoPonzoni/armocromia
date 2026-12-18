import test from "node:test";
import assert from "node:assert/strict";
import { classify, computeAxes } from "../src/classify.js";
import { allSeasons16, SUBGROUPS } from "../src/seasons.js";

// Caratteristiche sintetiche (L*, croma C, tinta h in gradi).
const f = (skin, hair, eyes) => ({
  skin: { ...skin, a: skin.C * Math.cos((skin.h * Math.PI) / 180), b: skin.C * Math.sin((skin.h * Math.PI) / 180) },
  hair, eyes,
});

test("16 stagioni, tutte distinte, nessuna combinazione impossibile", () => {
  const all = allSeasons16();
  assert.equal(all.length, 16);
  assert.equal(new Set(all.map((x) => `${x.season}-${x.subgroup}`)).size, 16);
  assert.ok(!all.some((x) => x.season === "spring" && ["soft", "cool", "deep"].includes(x.subgroup)));
  assert.ok(!all.some((x) => x.season === "autumn" && ["cool", "bright", "light"].includes(x.subgroup)));
  for (const s of Object.keys(SUBGROUPS)) assert.equal(SUBGROUPS[s].length, 3);
});

test("caldo, chiaro, brillante -> Primavera", () => {
  const r = classify(f({ L: 75, C: 24, h: 66 }, { L: 62, C: 30, h: 70 }, { L: 55, C: 32, h: 230 }));
  assert.equal(r.season, "spring");
});

test("freddo, scuro, brillante e contrastato -> Inverno", () => {
  const r = classify(f({ L: 72, C: 18, h: 42 }, { L: 15, C: 5, h: 260 }, { L: 25, C: 28, h: 250 }));
  assert.equal(r.season, "winter");
});

test("caldo, scuro, spento -> Autunno", () => {
  const r = classify(f({ L: 55, C: 20, h: 68 }, { L: 28, C: 14, h: 60 }, { L: 32, C: 10, h: 70 }));
  assert.equal(r.season, "autumn");
});

test("freddo, chiaro, spento -> Estate", () => {
  const r = classify(f({ L: 74, C: 14, h: 45 }, { L: 55, C: 8, h: 55 }, { L: 55, C: 8, h: 240 }));
  assert.equal(r.season, "summer");
});

test("il risultato e' sempre indicativo, con seconda stagione diversa e confidenza in [0,1]", () => {
  const cases = [
    f({ L: 75, C: 24, h: 66 }, { L: 62, C: 30, h: 70 }, { L: 55, C: 32, h: 230 }),
    f({ L: 55, C: 20, h: 55 }, { L: 40, C: 10, h: 50 }, { L: 40, C: 12, h: 60 }),
    f({ L: 60, C: 18, h: 48 }, { L: 25, C: 6, h: 45 }, { L: 30, C: 8, h: 55 }),
  ];
  for (const c of cases) {
    const r = classify(c);
    assert.equal(r.indicative, true);
    assert.notEqual(r.second.season, r.season);
    assert.ok(r.confidence >= 0 && r.confidence <= 1);
  }
});

test("la qualita' bassa della foto abbassa la confidenza", () => {
  const c = f({ L: 75, C: 24, h: 66 }, { L: 62, C: 30, h: 70 }, { L: 55, C: 32, h: 230 });
  assert.ok(classify(c, { quality: 0.4 }).confidence < classify(c, { quality: 1 }).confidence);
});

test("un tratto dominante forte da' il sottogruppo, uno debole 'Assoluta'", () => {
  const light = classify(f({ L: 85, C: 22, h: 62 }, { L: 80, C: 28, h: 72 }, { L: 75, C: 20, h: 230 }));
  assert.equal(light.season, "spring");
  assert.equal(light.subgroup, "light");
  const neutral = classify(f({ L: 62, C: 22, h: 57 }, { L: 40, C: 22, h: 47 }, { L: 40, C: 22, h: 100 }));
  assert.equal(neutral.subgroup, "true");
});

test("pelle estrema: il peso della pelle sul valore cala", () => {
  const extreme = computeAxes(f({ L: 25, C: 18, h: 55 }, { L: 15, C: 5, h: 45 }, { L: 15, C: 5, h: 45 }));
  assert.equal(extreme.extremeSkin, true);
  const normal = computeAxes(f({ L: 62, C: 18, h: 55 }, { L: 15, C: 5, h: 45 }, { L: 15, C: 5, h: 45 }));
  assert.equal(normal.extremeSkin, false);
});
