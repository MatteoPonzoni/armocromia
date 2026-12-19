import test from "node:test";
import assert from "node:assert/strict";
import it from "../src/i18n/it.js";
import en from "../src/i18n/en.js";
import { allSeasons16 } from "../src/seasons.js";

const keys = (o, p = "") => Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" && !Array.isArray(v) ? keys(v, `${p}${k}.`) : [`${p}${k}`]));

test("italiano e inglese hanno le stesse chiavi", () => {
  assert.deepEqual(keys(it).sort(), keys(en).sort());
});

test("ognuna delle 16 stagioni ha la pagina di consigli completa, in entrambe le lingue", () => {
  for (const lang of [it, en]) {
    const ids = allSeasons16().map((s) => `${s.season}-${s.subgroup}`);
    assert.deepEqual(Object.keys(lang.season_tips).sort(), ids.sort());
    for (const id of ids) {
      for (const k of ["intro", ...Object.keys(lang.tips_sec)]) {
        const v = lang.season_tips[id][k];
        assert.ok(typeof v === "string" && v.length > 20, `${lang.lang} ${id}.${k}`);
      }
    }
  }
});

test("ogni motivo di rifiuto della foto ha un testo", () => {
  const reasons = ["noFace", "manyFaces", "tooFar", "outOfFrame", "notFrontal", "eyesClosed", "tooDark", "tooBright", "glare", "unevenLight", "blurry", "hairHidden", "hairOnFace", "glasses", "noSkin"];
  for (const lang of [it, en]) for (const r of reasons) assert.ok(lang.reason[r], `${lang.lang} ${r}`);
});
