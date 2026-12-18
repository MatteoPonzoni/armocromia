// Tabella canonica delle 16 stagioni (research/AM-02 della mappa).
// Ogni stagione ha 4 sottogruppi: "Assoluta" quando nessun tratto domina,
// piu' tre tratti ammessi per quella stagione. Le combinazioni impossibili
// (es. Primavera Soft, Autunno Cool) non esistono.

export const SEASONS = ["spring", "summer", "autumn", "winter"];

export const SEASON_NAMES = {
  spring: { it: "Primavera", en: "Spring" },
  summer: { it: "Estate", en: "Summer" },
  autumn: { it: "Autunno", en: "Autumn" },
  winter: { it: "Inverno", en: "Winter" },
};

export const SUBGROUP_NAMES = {
  true: { it: "Assoluta", en: "True" },
  light: { it: "Light", en: "Light" },
  deep: { it: "Deep", en: "Deep" },
  warm: { it: "Warm", en: "Warm" },
  cool: { it: "Cool", en: "Cool" },
  bright: { it: "Bright", en: "Bright" },
  soft: { it: "Soft", en: "Soft" },
};

// Sottogruppi ammessi per stagione, con l'asse e il segno che li definiscono:
// axis: T = sottotono (+ caldo), V = valore (+ chiaro), K = intensita'/contrasto (+ brillante).
export const SUBGROUPS = {
  spring: [
    { id: "light", axis: "V", sign: +1 },
    { id: "warm", axis: "T", sign: +1 },
    { id: "bright", axis: "K", sign: +1 },
  ],
  summer: [
    { id: "light", axis: "V", sign: +1 },
    { id: "cool", axis: "T", sign: -1 },
    { id: "soft", axis: "K", sign: -1 },
  ],
  autumn: [
    { id: "deep", axis: "V", sign: -1 },
    { id: "warm", axis: "T", sign: +1 },
    { id: "soft", axis: "K", sign: -1 },
  ],
  winter: [
    { id: "deep", axis: "V", sign: -1 },
    { id: "cool", axis: "T", sign: -1 },
    { id: "bright", axis: "K", sign: +1 },
  ],
};

export function allSeasons16() {
  const out = [];
  for (const s of SEASONS) {
    out.push({ season: s, subgroup: "true" });
    for (const sg of SUBGROUPS[s]) out.push({ season: s, subgroup: sg.id });
  }
  return out;
}

export function seasonLabel({ season, subgroup }, lang = "it") {
  const s = SEASON_NAMES[season][lang];
  const g = SUBGROUP_NAMES[subgroup][lang];
  if (subgroup === "true") return lang === "it" ? `${s} ${season === "autumn" || season === "winter" ? "Assoluto" : "Assoluta"}` : `True ${s}`;
  return lang === "it" && (season === "autumn" || season === "winter") && g === "Warm" ? `${s} Warm` : `${s} ${g}`;
}
