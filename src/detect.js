// Rilevazione nel browser con MediaPipe (viso, iride, capelli). Tutto avviene sul
// telefono: i file di MediaPipe e i modelli sono serviti dallo stesso sito e messi in cache.

import { FilesetResolver, FaceLandmarker, ImageSegmenter } from "../vendor/mediapipe/vision_bundle.mjs";

const MAX_SIDE = 1024;
let models = null;
let loading = null;

export function loadModels() {
  if (models) return Promise.resolve(models);
  if (!loading) {
    loading = (async () => {
      const fileset = await FilesetResolver.forVisionTasks("./vendor/mediapipe/wasm");
      const face = await FaceLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: "./models/face_landmarker.task", delegate: "CPU" },
        runningMode: "IMAGE", numFaces: 2, outputFaceBlendshapes: true,
      });
      const hair = await ImageSegmenter.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: "./models/hair_segmenter.tflite", delegate: "CPU" },
        runningMode: "IMAGE", outputCategoryMask: true, outputConfidenceMasks: false,
      });
      models = { face, hair };
      return models;
    })().catch((e) => { loading = null; throw e; });
  }
  return loading;
}

async function toCanvas(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close?.();
  return { canvas, ctx, w, h };
}

function resizeMask(src, sw, sh, w, h) {
  if (sw === w && sh === h) return { data: Uint8Array.from(src), width: w, height: h };
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const sy = Math.min(sh - 1, Math.floor((y * sh) / h));
    for (let x = 0; x < w; x++) out[y * w + x] = src[sy * sw + Math.min(sw - 1, Math.floor((x * sw) / w))];
  }
  return { data: out, width: w, height: h };
}

// Ritorna { img, detection, previewUrl }. L'anteprima vive solo in memoria.
export async function detectPhoto(file) {
  const m = await loadModels();
  const { canvas, ctx, w, h } = await toCanvas(file);
  const img = ctx.getImageData(0, 0, w, h);

  const faceRes = m.face.detect(canvas);
  const faceCount = faceRes.faceLandmarks.length;
  let landmarks = null, blink = null;
  if (faceCount === 1) {
    landmarks = faceRes.faceLandmarks[0];
    const cats = faceRes.faceBlendshapes?.[0]?.categories || [];
    const get = (n) => cats.find((c) => c.categoryName === n)?.score ?? 0;
    blink = { l: get("eyeBlinkLeft"), r: get("eyeBlinkRight") };
  }

  let hairMask = null;
  if (faceCount === 1) {
    const seg = m.hair.segment(canvas);
    const cm = seg.categoryMask;
    hairMask = resizeMask(cm.getAsUint8Array(), cm.width, cm.height, w, h);
    cm.close();
  }
  return { img, detection: { faceCount, landmarks, blink, hairMask }, previewUrl: canvas.toDataURL("image/jpeg", 0.6) };
}
