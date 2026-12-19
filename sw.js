// Service worker: scarica una volta l'app e MediaPipe (circa 19 MB non compressi) e
// li tiene in cache, cosi' l'app funziona anche offline. Le foto non passano mai da qui.
// Per rilasciare una versione nuova basta cambiare VERSION: la cache vecchia viene eliminata.

const VERSION = "v2";
const CACHE = `armocromia-${VERSION}`;
const ASSETS = [
  "./", "index.html", "style.css", "manifest.webmanifest",
  "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png",
  "src/app.js", "src/detect.js", "src/extract.js", "src/color.js", "src/zones.js", "src/paper.js",
  "src/quality.js", "src/classify.js", "src/combine.js", "src/seasons.js", "src/presets.js", "src/palettes.js",
  "src/i18n/it.js", "src/i18n/en.js",
  "vendor/mediapipe/vision_bundle.mjs", "vendor/mediapipe/wasm/vision_wasm_internal.js", "vendor/mediapipe/wasm/vision_wasm_internal.wasm",
  "models/face_landmarker.task", "models/hair_segmenter.tflite",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("armocromia-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (e) => { if (e.data === "skipWaiting") self.skipWaiting(); });

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request)));
});
