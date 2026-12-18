// Conversioni di colore e campionamento robusto. Nessuna dipendenza.
// Tutte le soglie "provvisorie" vanno tarate con foto di prova (vedi README).

const D65 = { X: 0.95047, Y: 1.0, Z: 1.08883 };

// Livello lineare a cui deve arrivare il foglio bianco A4 dopo la correzione.
// 0.85 lineare = L* circa 94: un foglio reale non e' bianco al 100%.
export const REF_WHITE_LINEAR = 0.85;

export function srgbToLinear(v) {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export function linearToSrgb(c) {
  const v = c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return Math.min(255, Math.max(0, v * 255));
}

export function rgbToLab([r, g, b]) {
  const lr = srgbToLinear(r), lg = srgbToLinear(g), lb = srgbToLinear(b);
  return linearRgbToLab([lr, lg, lb]);
}

export function linearRgbToLab([lr, lg, lb]) {
  const X = 0.4124564 * lr + 0.3575761 * lg + 0.1804375 * lb;
  const Y = 0.2126729 * lr + 0.7151522 * lg + 0.0721750 * lb;
  const Z = 0.0193339 * lr + 0.1191920 * lg + 0.9503041 * lb;
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  const fx = f(X / D65.X), fy = f(Y / D65.Y), fz = f(Z / D65.Z);
  return { L: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
}

export function labToLch({ L, a, b }) {
  const C = Math.hypot(a, b);
  let h = (Math.atan2(b, a) * 180) / Math.PI;
  if (h < 0) h += 360;
  return { L, C, h };
}

// Individual Typology Angle: misura la chiarezza della pelle, non il sottotono.
export function ita({ L, b }) {
  return (Math.atan2(L - 50, b) * 180) / Math.PI;
}

// Bilanciamento del bianco von Kries in RGB lineare, usando i pixel del foglio.
// Porta il foglio a un grigio neutro di livello REF_WHITE_LINEAR: corregge
// insieme dominante di colore ed esposizione. Ritorna i guadagni per canale.
export function whiteBalanceGains(paperPixels, target = REF_WHITE_LINEAR) {
  if (!paperPixels.length) throw new Error("nessun pixel di riferimento");
  const med = [0, 1, 2].map((i) => median(paperPixels.map((p) => srgbToLinear(p[i]))));
  if (med.some((m) => m <= 1e-4)) throw new Error("foglio troppo scuro");
  return med.map((m) => target / m);
}

export function applyGains([r, g, b], gains) {
  const lin = [srgbToLinear(r), srgbToLinear(g), srgbToLinear(b)].map((c, i) =>
    Math.min(1, c * gains[i])
  );
  return lin;
}

export function median(xs) {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function percentile(sortedXs, p) {
  const i = Math.min(sortedXs.length - 1, Math.max(0, Math.round(p * (sortedXs.length - 1))));
  return sortedXs[i];
}

// Colore rappresentativo di una zona. `pixels` e' un elenco di [r,g,b] sRGB 0-255.
// `gains` (opzionale) sono i guadagni del foglio bianco.
// Passi: Lab, scarto di bruciati e code di luminosita' (p10-p90), scarto outlier
// su a*/b* con MAD, mediana per canale.
export function sampleZone(pixels, gains = null, opts = {}) {
  const { trim = 0.1, madK = 3, minPixels = 20, burnedLinear = 0.98 } = opts;
  let labs = pixels
    .map((p) => (gains ? applyGains(p, gains) : [srgbToLinear(p[0]), srgbToLinear(p[1]), srgbToLinear(p[2])]))
    .filter((lin) => Math.max(...lin) < burnedLinear)
    .map(linearRgbToLab);
  if (labs.length < minPixels) throw new Error("troppi pochi pixel utili nella zona");

  const sortedL = labs.map((l) => l.L).sort((a, b) => a - b);
  const lo = percentile(sortedL, trim), hi = percentile(sortedL, 1 - trim);
  labs = labs.filter((l) => l.L >= lo && l.L <= hi);

  for (const ch of ["a", "b"]) {
    const m = median(labs.map((l) => l[ch]));
    const mad = median(labs.map((l) => Math.abs(l[ch] - m))) || 1e-6;
    labs = labs.filter((l) => Math.abs(l[ch] - m) <= madK * 1.4826 * mad);
  }
  if (labs.length < Math.max(5, minPixels / 4)) throw new Error("zona troppo dispersa");

  const Lab = {
    L: median(labs.map((l) => l.L)),
    a: median(labs.map((l) => l.a)),
    b: median(labs.map((l) => l.b)),
  };
  return { ...Lab, ...labToLch(Lab), n: labs.length };
}
