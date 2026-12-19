// Zone del viso da campionare, costruite dai landmark di MediaPipe Face Landmarker.
// I punti usati sono pochi e ben noti della mesh a 478 punti:
//   10 fronte alta, 168 tra le sopracciglia, 1 punta del naso, 152 mento,
//   33/133 angoli dell'occhio destro (della persona), 263/362 angoli del sinistro,
//   159/145 palpebra sopra/sotto occhio destro, 386/374 sinistro,
//   61/291 angoli della bocca, 234/454 bordi del viso,
//   468-472 iride destra (468 centro), 473-477 iride sinistra (473 centro).
// Le coordinate dei landmark sono normalizzate (0-1); qui si lavora in pixel.

export const LM = {
  foreheadTop: 10, glabella: 168, noseTip: 1, chin: 152,
  rEyeOuter: 33, rEyeInner: 133, lEyeOuter: 263, lEyeInner: 362,
  rLidUp: 159, rLidDown: 145, lLidUp: 386, lLidDown: 374,
  mouthR: 61, mouthL: 291, faceR: 234, faceL: 454,
  rIris: [468, 469, 470, 471, 472], lIris: [473, 474, 475, 476, 477],
};

const pt = (lm, i, w, h) => ({ x: lm[i].x * w, y: lm[i].y * h });
const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function faceMetrics(lm, w, h) {
  const faceR = pt(lm, LM.faceR, w, h), faceL = pt(lm, LM.faceL, w, h);
  const top = pt(lm, LM.foreheadTop, w, h), chin = pt(lm, LM.chin, w, h);
  return {
    width: dist(faceR, faceL),
    height: dist(top, chin),
    box: {
      x0: Math.min(faceR.x, faceL.x), x1: Math.max(faceR.x, faceL.x),
      y0: Math.min(top.y, chin.y), y1: Math.max(top.y, chin.y),
    },
    chin, top,
  };
}

// Cerchi (centro, raggio) per guance e fronte. Si evitano naso, occhiaie, bocca,
// barba (si resta alti sul viso) e sopracciglia.
export function skinCircles(lm, w, h) {
  const m = faceMetrics(lm, w, h);
  const r = 0.075 * m.width;
  const cheek = (eyeOuter, mouth, faceEdge) => {
    const base = lerp(pt(lm, eyeOuter, w, h), pt(lm, mouth, w, h), 0.5);
    const c = lerp(base, pt(lm, faceEdge, w, h), 0.12);
    return { cx: c.x, cy: c.y, r };
  };
  const fc = lerp(pt(lm, LM.glabella, w, h), pt(lm, LM.foreheadTop, w, h), 0.55);
  return {
    cheekR: cheek(LM.rEyeOuter, LM.mouthR, LM.faceR),
    cheekL: cheek(LM.lEyeOuter, LM.mouthL, LM.faceL),
    forehead: { cx: fc.x, cy: fc.y, r: 0.9 * r },
  };
}

// Anello dell'iride (tra 40% e 85% del raggio), senza palpebre.
export function irisRings(lm, w, h) {
  const ring = (ids, upId, downId) => {
    const c = pt(lm, ids[0], w, h);
    const rad = ids.slice(1).reduce((s, i) => s + dist(c, pt(lm, i, w, h)), 0) / (ids.length - 1);
    const up = pt(lm, upId, w, h), down = pt(lm, downId, w, h);
    return { cx: c.x, cy: c.y, rIn: 0.4 * rad, rOut: 0.85 * rad, yMin: up.y + 1, yMax: down.y - 1, radius: rad };
  };
  return {
    right: ring(LM.rIris, LM.rLidUp, LM.rLidDown),
    left: ring(LM.lIris, LM.lLidUp, LM.lLidDown),
  };
}

// Estrae i pixel [r,g,b] dentro un cerchio.
export function pixelsInCircle(img, { cx, cy, r }) {
  const out = [];
  const { data, width, height } = img;
  for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(height - 1, Math.ceil(cy + r)); y++) {
    for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(width - 1, Math.ceil(cx + r)); x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) {
        const i = (y * width + x) * 4;
        out.push([data[i], data[i + 1], data[i + 2]]);
      }
    }
  }
  return out;
}

export function pixelsInRing(img, { cx, cy, rIn, rOut, yMin, yMax }) {
  const out = [];
  const { data, width, height } = img;
  for (let y = Math.max(0, Math.floor(cy - rOut), Math.ceil(yMin)); y <= Math.min(height - 1, Math.ceil(cy + rOut), Math.floor(yMax)); y++) {
    for (let x = Math.max(0, Math.floor(cx - rOut)); x <= Math.min(width - 1, Math.ceil(cx + rOut)); x++) {
      const d2 = (x - cx) ** 2 + (y - cy) ** 2;
      if (d2 >= rIn * rIn && d2 <= rOut * rOut) {
        const i = (y * width + x) * 4;
        out.push([data[i], data[i + 1], data[i + 2]]);
      }
    }
  }
  return out;
}

// Pixel dei capelli: maschera categoria (1 = capelli), limitata alla parte alta del
// viso e ai lati, e erosa di 2 px per scartare i bordi con sfondo.
// mask: { data: Uint8Array, width, height } con le stesse dimensioni di img.
export function pixelsInHair(img, mask, metrics, { erode = 2, stride = 2 } = {}) {
  const out = [];
  const { data, width, height } = img;
  const yLimit = metrics.top.y + 0.35 * metrics.height;
  const x0 = metrics.box.x0 - 0.35 * metrics.width, x1 = metrics.box.x1 + 0.35 * metrics.width;
  const isHair = (x, y) => x >= 0 && y >= 0 && x < width && y < height && mask.data[y * width + x] === 1;
  for (let y = erode; y < Math.min(height - erode, yLimit); y += stride) {
    for (let x = Math.max(erode, Math.floor(x0)); x < Math.min(width - erode, x1); x += stride) {
      if (!isHair(x, y)) continue;
      if (!(isHair(x - erode, y) && isHair(x + erode, y) && isHair(x, y - erode) && isHair(x, y + erode))) continue;
      const i = (y * width + x) * 4;
      out.push([data[i], data[i + 1], data[i + 2]]);
    }
  }
  return out;
}
