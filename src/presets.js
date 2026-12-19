// Colori naturali di capelli e occhi scelti a mano dall'utente (capelli tinti, lenti
// colorate). Valori Lab APPROSSIMATI, da affinare con foto di prova.

import { labToLch } from "./color.js";

const mk = (L, a, b) => ({ L, a, b, ...labToLch({ L, a, b }) });

export const HAIR_PRESETS = {
  black: mk(12, 1, 2), darkBrown: mk(22, 6, 10), brown: mk(32, 9, 16),
  lightBrown: mk(45, 9, 22), darkBlond: mk(58, 6, 25), blond: mk(72, 4, 28), red: mk(38, 22, 28),
};

export const EYE_PRESETS = {
  darkBrown: mk(22, 8, 12), brown: mk(32, 10, 20), hazel: mk(40, 6, 24),
  green: mk(48, -8, 18), blue: mk(50, -2, -20), grey: mk(55, -2, -6),
};

export function applyOverrides(features, { hair = null, eyes = null } = {}) {
  return {
    ...features,
    hair: hair ? HAIR_PRESETS[hair] : features.hair,
    eyes: eyes ? EYE_PRESETS[eyes] : features.eyes,
  };
}
