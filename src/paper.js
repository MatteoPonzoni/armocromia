// Ricerca del foglio bianco A4 sotto il mento: il blocco piu' luminoso, uniforme e
// poco colorato nella parte bassa dell'immagine.
// Ritorna { pixels, fraction } oppure null se non trovato.

import { rgbToLab } from "./color.js";

export function findPaper(img, metrics, opts = {}) {
  const { cell = 12, minFraction = 0.02, maxBurned = 0.35, maxChroma = 40, minL = 60, maxStd = 6, skinL = 0 } = opts;
  // Il foglio deve essere nettamente piu' chiaro della pelle. La croma e' larga: con luce colorata il foglio e' giallo o blu proprio nel caso da correggere.
  const floorL = Math.max(minL, skinL + 10);
  const { data, width, height } = img;
  const yStart = Math.min(height - cell, Math.round(metrics.chin.y + 0.02 * metrics.height));
  if (yStart < 0) return null;

  // Per ogni cella: L*, croma, deviazione standard di L* e quota di pixel bruciati.
  const cells = [];
  for (let y = yStart; y + cell <= height; y += cell) {
    for (let x = 0; x + cell <= width; x += cell) {
      const Ls = [];
      let burned = 0, sa = 0, sb = 0;
      const px = [];
      for (let yy = y; yy < y + cell; yy += 2) {
        for (let xx = x; xx < x + cell; xx += 2) {
          const i = (yy * width + xx) * 4;
          const rgb = [data[i], data[i + 1], data[i + 2]];
          if (Math.min(...rgb) >= 252) burned++;
          const lab = rgbToLab(rgb);
          Ls.push(lab.L); sa += lab.a; sb += lab.b; px.push(rgb);
        }
      }
      const n = Ls.length;
      const meanL = Ls.reduce((s, v) => s + v, 0) / n;
      const std = Math.sqrt(Ls.reduce((s, v) => s + (v - meanL) ** 2, 0) / n);
      cells.push({ x, y, meanL, std, chroma: Math.hypot(sa / n, sb / n), burned: burned / n, px });
    }
  }
  const good = cells.filter((c) => c.meanL >= floorL && c.std <= maxStd && c.chroma <= maxChroma && c.burned <= maxBurned);
  if (!good.length) return null;

  // Il foglio e' il gruppo piu' luminoso: teniamo le celle entro 8 L* dalla migliore.
  const bestL = Math.max(...good.map((c) => c.meanL));
  const paper = good.filter((c) => c.meanL >= bestL - 8);
  const fraction = (paper.length * cell * cell) / (width * height);
  if (fraction < minFraction) return null;
  return { pixels: paper.flatMap((c) => c.px), fraction };
}
