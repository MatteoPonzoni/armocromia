// Algoritmo a quattro assi: sottotono (T), valore (V), intensita' (C), contrasto (K).
// Decisione AM-05: stagione dai quadranti, sottogruppo dal tratto dominante,
// risultato = stagione principale + seconda vicina + confidenza ("indicativo").
//
// ATTENZIONE: tutte le soglie in THRESHOLDS sono valori di PARTENZA presi dalla
// letteratura. Vanno tarati con foto di prova prima di fidarsi del risultato.

import { ita } from "./color.js";
import { SUBGROUPS } from "./seasons.js";

export const THRESHOLDS = {
  // Asse T: tinta della pelle h (gradi, in LCh). Neutro circa a 55, scala 10 gradi.
  skinHueNeutral: 55, skinHueScale: 10,
  hairHueNeutral: 45, hairHueScale: 15,
  hairHueWeight: 0.2,
  // Asse V: L* di pelle (centro 62, scala 18), capelli e occhi (centro 40, scala 22).
  skinLCenter: 62, skinLScale: 18,
  darkLCenter: 40, darkLScale: 22,
  // Asse C: croma medio ponderato, centro 22, scala 10.
  chromaCenter: 22, chromaScale: 10,
  // Asse K: differenza di L* con pelle (capelli 60%, occhi 40%), centro 30, scala 15.
  contrastCenter: 30, contrastScale: 15,
  // Un tratto domina il sottogruppo se la sua forza supera questa soglia.
  dominance: 0.35,
  // Margine (nei punteggi) che da' confidenza piena.
  fullMargin: 0.6,
  // Pelli estreme (ITA): il peso della pelle nel valore scende.
  itaVeryLight: 55, itaVeryDark: 10, extremeSkinWeight: 0.2, normalSkinWeight: 0.4,
};

const clamp = (x, lo = -1, hi = 1) => Math.min(hi, Math.max(lo, x));

// Differenza di tinta con segno, in gradi, nell'intervallo (-180, 180].
function hueDiff(h, ref) {
  let d = (h - ref) % 360;
  if (d > 180) d -= 360;
  if (d <= -180) d += 360;
  return d;
}

// features: { skin:{L,a,b,C,h}, hair:{L,C,h}, eyes:{L,C,h} } da sampleZone.
export function computeAxes(f, th = THRESHOLDS) {
  const { skin, hair, eyes } = f;

  // La tinta dei capelli conta poco e solo se il colore e' abbastanza saturo:
  // un nero o un grigio hanno una tinta senza significato.
  const hairReliability = clamp(hair.C / 15, 0, 1);
  const hairTerm = clamp(hueDiff(hair.h, th.hairHueNeutral) / th.hairHueScale);
  const wHair = th.hairHueWeight * hairReliability;
  const T = clamp(
    (1 - wHair) * ((skin.h - th.skinHueNeutral) / th.skinHueScale) + wHair * hairTerm
  );

  const angle = ita(skin);
  const extreme = angle > th.itaVeryLight || angle < th.itaVeryDark;
  const wSkin = extreme ? th.extremeSkinWeight : th.normalSkinWeight;
  const wRest = (1 - wSkin) / 2;
  const vSkin = (skin.L - th.skinLCenter) / th.skinLScale;
  const vHair = (hair.L - th.darkLCenter) / th.darkLScale;
  const vEyes = (eyes.L - th.darkLCenter) / th.darkLScale;
  const V = clamp(wSkin * vSkin + wRest * vHair + wRest * vEyes);

  const chroma = 0.5 * eyes.C + 0.3 * skin.C + 0.2 * hair.C;
  const C = clamp((chroma - th.chromaCenter) / th.chromaScale);

  const dL = 0.6 * Math.abs(skin.L - hair.L) + 0.4 * Math.abs(skin.L - eyes.L);
  const Kc = clamp((dL - th.contrastCenter) / th.contrastScale);

  // Nel sistema intensita' e contrasto vanno insieme: li fondiamo nell'asse K.
  const K = clamp((C + Kc) / 2);
  return { T, V, C, Kc, K, ita: angle, extremeSkin: extreme };
}

// Stagione dai quadranti.
// Caldo: Primavera se (V + K) > 0, altrimenti Autunno.
// Freddo: Inverno se (K - V) > 0, altrimenti Estate.
function seasonFrom(T, V, K) {
  if (T >= 0) return V + K >= 0 ? "spring" : "autumn";
  return K - V >= 0 ? "winter" : "summer";
}

function marginsOf(T, V, K) {
  return { temp: Math.abs(T), tone: T >= 0 ? Math.abs(V + K) / 2 : Math.abs(K - V) / 2 };
}

// Sottogruppo: il tratto con la forza maggiore nella direzione ammessa, se supera
// la soglia di dominanza; altrimenti "true" (Assoluta).
function subgroupFor(season, axes, th) {
  let best = { id: "true", strength: 0 };
  for (const sg of SUBGROUPS[season]) {
    const strength = sg.sign * axes[sg.axis];
    if (strength > best.strength) best = { id: sg.id, strength };
  }
  return best.strength >= th.dominance ? best : { id: "true", strength: best.strength };
}

// quality in [0,1]: viene dai controlli sulle foto (luce, foglio trovato, ecc.).
export function classify(features, { quality = 1, thresholds = THRESHOLDS } = {}) {
  const th = thresholds;
  const axes = computeAxes(features, th);
  const { T, V, K } = axes;

  const season = seasonFrom(T, V, K);
  const sub = subgroupFor(season, axes, th);
  const m = marginsOf(T, V, K);

  // Seconda stagione: si ribalta il confine piu' vicino.
  let secondSeason;
  if (m.temp <= m.tone) {
    secondSeason = seasonFrom(-T - 1e-9 * Math.sign(T || 1), V, K); // altra temperatura, stessi V e K
  } else if (T >= 0) {
    secondSeason = season === "spring" ? "autumn" : "spring";
  } else {
    secondSeason = season === "winter" ? "summer" : "winter";
  }
  if (secondSeason === season) secondSeason = T >= 0 ? (season === "spring" ? "autumn" : "spring") : season === "winter" ? "summer" : "winter";

  const margin = Math.min(m.temp, m.tone);
  const baseConfidence = 0.35 + 0.65 * clamp(margin / th.fullMargin, 0, 1);
  const confidence = Math.round(baseConfidence * clamp(quality, 0, 1) * 100) / 100;

  return {
    season,
    subgroup: sub.id,
    second: { season: secondSeason },
    confidence,
    indicative: true,
    axes,
  };
}
