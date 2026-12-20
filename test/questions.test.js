import test from "node:test";
import assert from "node:assert/strict";
import { allAnswered } from "../src/questions.js";

test("Continua resta disabilitato finché le tre domande non hanno risposta", () => {
  assert.equal(allAnswered({ dyed: null, lenses: null, makeup: null }), false);
  assert.equal(allAnswered({ dyed: true, lenses: false, makeup: null }), false);
  assert.equal(allAnswered({ dyed: undefined, lenses: false, makeup: false }), false);
  assert.equal(allAnswered({ dyed: false, lenses: false, makeup: false }), true);
  assert.equal(allAnswered({ dyed: true, lenses: true, makeup: false }), true);
});
