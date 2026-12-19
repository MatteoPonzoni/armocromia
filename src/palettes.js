// Palette indicative per ognuna delle 16 stagioni. I codici esadecimali sono
// APPROSSIMAZIONI dei nomi colore delle fonti italiane (dilei.it, my-personaltrainer.it),
// non palette certificate. Da rivedere a vista.
// Formato colore: [nome it, nome en, hex].

export const COLORS = {
  nero: ["nero", "black", "#000000"], bianco: ["bianco", "white", "#FFFFFF"],
  bianco_ottico: ["bianco ottico", "optic white", "#FFFFFF"], grigio: ["grigio", "grey", "#A9A9A9"],
  argento: ["argento", "silver", "#C0C0C0"], navy: ["blu navy", "navy", "#000080"],
  viola_scuro: ["viola scuro", "dark purple", "#4B0082"], magenta: ["magenta", "magenta", "#C2185B"],
  grigio_scuro: ["grigio scuro", "dark grey", "#36454F"], arancio: ["arancio", "orange", "#FF8C00"],
  giallo: ["giallo", "yellow", "#FFC300"], lilla: ["lilla", "lilac", "#C8A2C8"],
  malva: ["malva", "mauve", "#B784A7"], verde_militare: ["verde militare", "army green", "#4B5320"],
  bordeaux: ["bordeaux", "burgundy", "#6D071A"], fucsia: ["fucsia", "fuchsia", "#FF0090"],
  rosso_vivo: ["rosso vivo", "bright red", "#E60000"], blu_elettrico: ["blu elettrico", "electric blue", "#0047FF"],
  giallo_lime: ["giallo lime", "lime yellow", "#CCFF00"], menta: ["menta", "mint", "#98FF98"],
  azzurro: ["azzurro", "light blue", "#7EC8E3"], blu_notte: ["blu notte", "midnight blue", "#191970"],
  beige: ["beige", "beige", "#D8C3A5"], ocra: ["ocra", "ochre", "#CC7722"], salmone: ["salmone", "salmon", "#FA8072"],
  marrone: ["marrone", "brown", "#7B4B2A"], mattone: ["mattone", "brick", "#B55239"],
  cammello: ["cammello", "camel", "#C19A6B"], ruggine: ["ruggine", "rust", "#B7410E"],
  blu_cielo_polveroso: ["blu cielo polveroso", "dusty sky blue", "#8FA3B8"], prugna_fredda: ["prugna fredda", "cool plum", "#580F41"],
};

const c = (k) => COLORS[k];

export const PALETTES = {
  "spring-true": {
    good: [["corallo", "coral", "#FF7F50"], ["pesca", "peach", "#FFCBA4"], ["giallo narciso", "daffodil yellow", "#FFD93B"], ["turchese", "turquoise", "#30D5C8"], ["verde mela", "apple green", "#8DB600"], ["cammello", "camel", "#C19A6B"]],
    bad: ["nero", "blu_cielo_polveroso", "prugna_fredda"].map(c),
  },
  "spring-light": {
    good: [["rosa pesca", "peach pink", "#F9B7A0"], ["giallo chiaro", "light yellow", "#FFF2A1"], ["salmone", "salmon", "#FA8072"], ["verde acqua", "aqua", "#7FD8BE"], ["beige dorato", "golden beige", "#E8D3A2"], ["bianco crema", "cream", "#FFFDD0"]],
    bad: ["nero", "navy", "viola_scuro", "magenta", "grigio_scuro"].map(c),
  },
  "spring-warm": {
    good: [["rosso fuoco", "fire red", "#E8391D"], ["arancio", "orange", "#FF8C00"], ["giallo", "yellow", "#FFC300"], ["verde prato", "grass green", "#4CBB17"], ["turchese", "turquoise", "#1CC5C5"], ["bronzo", "bronze", "#CD7F32"]],
    bad: ["grigio", "argento"].map(c),
  },
  "spring-bright": {
    good: [["rosso Ferrari", "Ferrari red", "#FF2800"], ["corallo", "coral", "#FF6F61"], ["blu cobalto", "cobalt blue", "#0047AB"], ["verde lime", "lime green", "#32CD32"], ["turchese vivo", "bright turquoise", "#00CED1"], ["giallo intenso", "vivid yellow", "#FFD300"]],
    bad: ["lilla", "malva", "verde_militare", "bordeaux", "grigio"].map(c),
  },
  "summer-true": {
    good: [["rosso lampone", "raspberry", "#C72C48"], ["verde petrolio", "teal", "#216869"], ["grigio fumo", "smoke grey", "#848884"], ["viola", "purple", "#7F5A99"], ["blu polvere", "powder blue", "#6D8EAD"]],
    bad: ["fucsia", "rosso_vivo", "giallo", "arancio"].map(c),
  },
  "summer-light": {
    good: [["lavanda", "lavender", "#B57EDC"], ["azzurro tenue", "pale blue", "#A7C7E7"], ["grigio perla", "pearl grey", "#C8C8C8"], ["acquamarina", "aquamarine", "#7FFFD4"], ["rosso anguria", "watermelon", "#FC6C85"], ["lilla", "lilac", "#C8A2C8"]],
    bad: ["nero"].map(c),
  },
  "summer-cool": {
    good: [["lilla freddo", "cool lilac", "#B399D4"], ["blu", "blue", "#4F6D9A"], ["blu ardesia", "slate blue", "#6A7BA2"], ["rosa freddo", "cool pink", "#E68FAC"], ["grigio blu", "blue grey", "#7393B3"]],
    bad: ["arancio", "nero"].map(c),
  },
  "summer-soft": {
    good: [["perla", "pearl", "#EAE0C8"], ["grigio", "grey", "#A9A9A9"], ["sabbia", "sand", "#C2B280"], ["beige rosato", "pink beige", "#D8C3B5"], ["malva", "mauve", "#B784A7"], ["salvia", "sage", "#9CAF88"]],
    bad: ["blu_elettrico"].map(c),
  },
  "autumn-true": {
    good: [["vino", "wine", "#722F37"], ["oliva", "olive", "#708238"], ["mattone", "brick", "#B55239"], ["marrone", "brown", "#7B4B2A"], ["verde bosco", "forest green", "#228B22"], ["salmone scuro", "dark salmon", "#E9967A"]],
    bad: ["bianco_ottico", "nero", "fucsia", "blu_elettrico", "menta", "azzurro"].map(c),
  },
  "autumn-deep": {
    good: [["rosso caldo profondo", "deep warm red", "#8B1A1A"], ["bordeaux", "burgundy", "#6D071A"], ["melanzana", "aubergine", "#3E1F47"], ["marrone scuro", "dark brown", "#4B2E1E"], ["verde petrolio", "teal", "#1F4E4F"], ["senape", "mustard", "#C9A227"]],
    bad: ["blu_elettrico", "giallo_lime", "fucsia"].map(c),
  },
  "autumn-warm": {
    good: [["rosso pomodoro", "tomato red", "#E5432A"], ["senape", "mustard", "#E1AD01"], ["arancio scuro", "dark orange", "#D2691E"], ["terracotta", "terracotta", "#C65A3B"], ["cammello", "camel", "#C19A6B"], ["albicocca", "apricot", "#FBCEB1"]],
    bad: ["fucsia", "magenta", "viola_scuro", "bianco", "nero"].map(c),
  },
  "autumn-soft": {
    good: [["terra di Siena", "sienna", "#A0522D"], ["oliva chiaro", "light olive", "#B5B35C"], ["pesca", "peach", "#FFDAB9"], ["grigio caldo", "warm grey", "#A89F91"], ["blu polvere", "powder blue", "#8FA3B8"], ["giallo pallido", "pale yellow", "#F3E5AB"]],
    bad: ["rosso_vivo", "fucsia", "blu_elettrico", "nero", "blu_notte"].map(c),
  },
  "winter-true": {
    good: [["nero", "black", "#000000"], ["bianco", "white", "#FFFFFF"], ["rosso ciliegia", "cherry red", "#D2042D"], ["verde bottiglia", "bottle green", "#006A4E"], ["indaco", "indigo", "#4B0082"], ["prugna", "plum", "#673147"]],
    bad: ["beige", "arancio", "giallo", "ocra", "marrone"].map(c),
  },
  "winter-deep": {
    good: [["nero", "black", "#000000"], ["bordeaux", "burgundy", "#800020"], ["fucsia", "fuchsia", "#C2185B"], ["blu notte", "midnight blue", "#191970"], ["smeraldo", "emerald", "#046307"], ["grigio antracite", "anthracite", "#36454F"]],
    bad: ["beige", "ocra", "salmone", "arancio"].map(c),
  },
  "winter-cool": {
    good: [["magenta freddo", "cool magenta", "#C71585"], ["blu notte", "midnight blue", "#191970"], ["smeraldo", "emerald", "#50C878"], ["rosso freddo", "cool red", "#C41E3A"], ["prugna", "plum", "#580F41"], ["grigio argento", "silver grey", "#C0C0C0"]],
    bad: ["cammello", "ocra", "marrone", "mattone", "salmone", "verde_militare"].map(c),
  },
  "winter-bright": {
    good: [["fucsia acceso", "hot fuchsia", "#FF0090"], ["blu elettrico", "electric blue", "#0047FF"], ["giallo lime", "lime yellow", "#CCFF00"], ["rubino", "ruby", "#E0115F"], ["verde Tiffany", "Tiffany green", "#0ABAB5"], ["bianco ghiaccio", "ice white", "#F0F8FF"]],
    bad: ["verde_militare", "malva", "beige", "ruggine", "arancio", "ocra", "grigio"].map(c),
  },
};

export function paletteFor(season, subgroup) {
  return PALETTES[`${season}-${subgroup}`];
}
