// App: schermate e flusso. Stato in memoria: nessuna foto viene salvata.
// I testi sono in src/i18n/*.js (HTML fidato scritto da noi).

import it from "./i18n/it.js";
import en from "./i18n/en.js";
import { HAIR_PRESETS, EYE_PRESETS, applyOverrides } from "./presets.js";
import { extractFeatures } from "./extract.js";
import { photosDiverge, finalResult, missingZones, combineFeatures } from "./combine.js";
import { seasonLabel, SEASON_NAMES, SEASONS, allSeasons16 } from "./seasons.js";
import { paletteFor } from "./palettes.js";
import { initInstall, installCard, promptInstall } from "./install.js";
import { allAnswered } from "./questions.js";

const TEXTS = { it, en };
const $ = (s) => document.querySelector(s);
const state = {
  lang: "it", screen: "home",
  answers: { dyed: null, lenses: null, makeup: null },
  natural: { hair: null, eyes: null },
  photos: [], needThird: false, last: null,
  result: null, combined: null, tab: "res", busyMsg: "", error: "",
};

function store(key, val) { try { if (val === undefined) return localStorage.getItem(key); localStorage.setItem(key, val); } catch { return null; } }
const t = () => TEXTS[state.lang];

function initLang() {
  const saved = store("lang");
  state.lang = saved === "it" || saved === "en" ? saved : (navigator.language || "it").toLowerCase().startsWith("it") ? "it" : "en";
}
function setLang(l) { state.lang = l; store("lang", l); render(); }

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const go = (screen, extra = {}) => {
  if (screen !== "camera") stopCamera();
  Object.assign(state, { screen }, extra); render(); window.scrollTo(0, 0);
};
const maxPhotos = () => (state.needThird ? 3 : 2);

// ---------- schermate ----------
const screens = {
  home: () => `<div class="card"><h2>${t().home_h}</h2><p>${t().home_p}</p>
    <button class="main" data-a="start">${t().start}</button>
    <button class="sec" data-a="info">${t().learn}</button>
    <p class="warn">${t().legal_short} <button type="button" class="link" data-a="privacy">${t().legal_link}</button></p></div>
    ${installCard(t())}`,

  questions: () => {
    const q = (k, label) => `<label class="q"><span>${label}</span><span class="yn">
      <button data-a="ans" data-k="${k}" data-v="1" class="${state.answers[k] === true ? "on" : ""}">${t().yes}</button>
      <button data-a="ans" data-k="${k}" data-v="0" class="${state.answers[k] === false ? "on" : ""}">${t().no}</button></span></label>`;
    const done = allAnswered(state.answers);
    return `<div class="card"><h2>${t().q_h}</h2><p>${t().q_p}</p>${q("dyed", t().q_dyed)}${q("lenses", t().q_lenses)}${q("makeup", t().q_makeup)}
      <p class="warn">${t().q_disclaimer}</p>
      <button class="main" data-a="q-next" ${done ? "" : `disabled aria-disabled="true"`}>${t().continue}</button>
      <button class="sec" data-a="home">${t().back}</button></div>`;
  },

  natural: () => {
    const sel = (id, label, list, names, cur) => `<label for="${id}">${label}</label><select id="${id}" data-a="nat" data-k="${id}">
      <option value="">${t().pick}</option>${Object.keys(list).map((k) => `<option value="${k}" ${cur === k ? "selected" : ""}>${names[k]}</option>`).join("")}</select>`;
    const needHair = state.answers.dyed, needEyes = state.answers.lenses;
    const ok = (!needHair || state.natural.hair) && (!needEyes || state.natural.eyes);
    return `<div class="card"><h2>${t().nat_h}</h2><p>${t().nat_p}</p>
      ${needHair ? sel("hair", t().nat_hair, HAIR_PRESETS, t().hair, state.natural.hair) : ""}
      ${needEyes ? sel("eyes", t().nat_eyes, EYE_PRESETS, t().eyes, state.natural.eyes) : ""}
      ${state.answers.makeup ? `<p class="warn">${t().nat_makeup}</p>` : ""}
      <button class="main" data-a="nat-next" ${ok ? "" : "disabled"}>${t().continue}</button></div>`;
  },

  shoot: () => {
    const n = state.photos.length + 1, total = maxPhotos();
    return `<div class="steps">${Array.from({ length: total }, (_, i) => `<span class="${i < n ? "on" : ""}"></span>`).join("")}</div>
      <div class="card"><h2>${t().photoN(n)}</h2><b>${t().crit_h}</b>
      <ul class="crit">${t().crit.map((c) => `<li>${c}</li>`).join("")}</ul>
      ${n === 2 && !state.needThird ? `<p class="warn">${t().crit2}</p>` : ""}${n === 3 ? `<p class="warn">${t().crit3}</p>` : ""}
      ${state.error ? `<p class="bad">${esc(state.error)}</p>` : ""}
      <button class="main" data-a="shoot">${t().shoot}</button>
      <button class="sec" data-a="gallery">${t().gallery}</button></div>`;
  },

  camera: () => `<div class="card"><div class="camwrap"><video id="cam" playsinline muted autoplay></video><div class="oval"></div><div class="paper"></div></div>
    <p class="warn">${t().cam_hint}</p>
    <button class="main" data-a="cam-capture">${t().cam_capture}</button>
    <button class="sec" data-a="cam-switch">${t().cam_switch}</button>
    <button class="sec" data-a="cam-cancel">${t().cam_cancel}</button></div>`,

  busy: () => `<div class="card"><div class="spin"></div><p style="text-align:center">${state.busyMsg}</p></div>`,

  check: () => {
    const c = state.last, usable = c.features && !c.hardFail;
    const reasons = c.reasons.map((r) => t().reason[r] || r);
    return `<div class="card"><h2>${t().check_h}</h2><img class="photo" alt="" src="${c.previewUrl}">
      <p><b class="${c.ok ? "ok" : "bad"}">${c.ok ? "✅ " + t().check_ok : "⚠️ " + t().check_bad + " " + esc(reasons.join(", "))}</b></p>
      ${c.noPaper ? `<p class="warn">${t().no_paper}</p>` : ""}
      ${c.ok ? `<button class="main" data-a="use">${t().use}</button><button class="sec" data-a="retake">${t().retake}</button>`
        : `<button class="main" data-a="retake">${t().retake}</button>${usable ? `<button class="sec" data-a="proceed">${t().proceed}</button>` : ""}`}</div>`;
  },

  manual: () => {
    const miss = state.missing;
    const sel = (id, label, list, names, cur) => `<label for="${id}">${label}</label><select id="${id}" data-a="nat" data-k="${id}">
      <option value="">${t().pick}</option>${Object.keys(list).map((k) => `<option value="${k}" ${cur === k ? "selected" : ""}>${names[k]}</option>`).join("")}</select>`;
    const ok = miss.every((z) => state.natural[z]);
    return `<div class="card"><h2>${t().manual_h}</h2><p>${t().manual_p}</p>
      ${miss.includes("hair") ? sel("hair", t().nat_hair, HAIR_PRESETS, t().hair, state.natural.hair) : ""}
      ${miss.includes("eyes") ? sel("eyes", t().nat_eyes, EYE_PRESETS, t().eyes, state.natural.eyes) : ""}
      <button class="main" data-a="manual-next" ${ok ? "" : "disabled"}>${t().continue}</button></div>`;
  },

  result: () => {
    const tabs = `<nav class="tabs">${[["res", t().tab_res], ["info", t().tab_info], ["tips", t().tab_tips]]
      .map(([k, l]) => `<button data-a="tab" data-k="${k}" class="${state.tab === k ? "on" : ""}">${l}</button>`).join("")}</nav>`;
    const r = state.result;
    if (state.tab === "info" || !r) return tabs + infoCard();
    const label = seasonLabel(r, t().lang), second = SEASON_NAMES[r.second.season][t().lang];
    if (state.tab === "tips") return tabs + tipsCard(r, label);
    const pal = paletteFor(r.season, r.subgroup);
    const swatch = (a) => `<div class="sw">${a.map((c) => { const n = state.lang === "it" ? c[0] : c[1]; const hex = c[2]; return `<div><i style="background:${hex}" title="${esc(n)}"></i>${esc(n)}</div>`; }).join("")}</div>`;
    const badList = pal.bad.map((c) => [c[0], c[1], c[2]]);
    const conf = Math.round(r.confidence * 100);
    return tabs + `<div class="card"><span class="badge">${t().indicative}</span>
      <h2 style="font-size:26px;margin:8px 0">${esc(label)}</h2>
      <div class="row"><span>${t().confidence}</span><b>${conf}%</b></div><div class="bar"><b style="width:${conf}%"></b></div>
      <div class="row"><span>${t().second}</span><b>${esc(second)}</b></div>
      <p><b>${t().why}:</b> ${whyText(r)}</p></div>
      <div class="card"><h2>${t().pal_good}</h2>${swatch(pal.good)}<h2>${t().pal_bad}</h2>${swatch(badList)}</div>
      <div class="card"><b>${t().confirm_h}</b><p>${t().confirm_p}</p>
        <label for="hair">${t().nat_hair}</label><select id="hair" data-a="nat" data-k="hair"><option value="">${t().pick}</option>${Object.keys(HAIR_PRESETS).map((k) => `<option value="${k}" ${state.natural.hair === k ? "selected" : ""}>${t().hair[k]}</option>`).join("")}</select>
        <label for="eyes">${t().nat_eyes}</label><select id="eyes" data-a="nat" data-k="eyes"><option value="">${t().pick}</option>${Object.keys(EYE_PRESETS).map((k) => `<option value="${k}" ${state.natural.eyes === k ? "selected" : ""}>${t().eyes[k]}</option>`).join("")}</select>
        <button class="sec" data-a="recalc">${t().recalc}</button></div>
      <p class="warn">${t().warn} <button type="button" class="link" data-a="privacy">${t().legal_link}</button></p><button class="main" data-a="restart">${t().again}</button>`;
  },

  info: () => infoCard() + `<button class="main" data-a="home">${t().back}</button>`,

  privacy: () => `<div class="card"><h2>${t().privacy_h}</h2><ul>${t().privacy_list.map((x) => `<li>${x}</li>`).join("")}</ul></div>
    <div class="card"><h2>${t().disclaimer_h}</h2><ul>${t().disclaimer_list.map((x) => `<li>${x}</li>`).join("")}</ul></div>
    <button class="main" data-a="back-privacy">${t().back}</button>`,
};

function infoCard() {
  const list = SEASONS.map((s) => `<li><b>${esc(SEASON_NAMES[s][t().lang])}</b>: ${allSeasons16().filter((x) => x.season === s).map((x) => esc(seasonLabel(x, t().lang))).join(", ")}</li>`).join("");
  return `<div class="card"><h2>${t().info_h}</h2>${t().info.map((p) => `<p>${p}</p>`).join("")}
    <h3>${t().info_list_h}</h3><ul>${list}</ul></div><p class="warn">${t().warn}</p>`;
}

// Pagina dei consigli per la stagione trovata (testi in i18n, season_tips).
function tipsCard(r, label) {
  const tp = t().season_tips[`${r.season}-${r.subgroup}`];
  const sec = t().tips_sec;
  const body = tp ? Object.keys(sec).map((k) => `<h3>${sec[k]}</h3><p>${tp[k]}</p>`).join("") : "";
  return `<div class="card"><h2>${t().tips} – ${esc(label)}</h2>${tp ? `<p>${tp.intro}</p>` : ""}
    <p class="warn">${t().tips_note}</p>
    <h3>${t().tips_rule_h}</h3><p>${t().tips_rule}</p>${body}</div>`;
}

function whyText(r) {
  const a = r.axes;
  const parts = [a.T >= 0 ? t().warm : t().cool, a.V >= 0 ? t().light : t().deep, (a.K >= 0 ? t().bright : t().soft)];
  const dom = r.subgroup === "true" ? t().neutral_axis : `${t().dominant}: ${t()[r.subgroup === "warm" || r.subgroup === "cool" ? r.subgroup : r.subgroup]}`;
  return `${parts.join(", ")}. ${dom}.`;
}

function render() {
  const lang = state.lang;
  document.documentElement.lang = lang;
  $("#title").textContent = t().title;
  $("#note").textContent = t().privacy;
  $("#flag-it").className = lang === "it" ? "on" : "";
  $("#flag-en").className = lang === "en" ? "on" : "";
  $("#screen").innerHTML = (screens[state.screen] || screens.home)();
  if (state.screen === "camera") attachStream();
}

// ---------- fotocamera dal vivo (telefono o webcam) ----------
const cam = { stream: null, facing: "user" };

function stopCamera() {
  cam.stream?.getTracks().forEach((tr) => tr.stop());
  cam.stream = null;
}

async function openStream() {
  stopCamera();
  cam.stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: { ideal: cam.facing }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false,
  });
}

async function startCamera() {
  state.error = "";
  if (!navigator.mediaDevices?.getUserMedia) {
    state.error = t().cam_unavailable; render();
    return $("#file-camera").click();   // ripiego: fotocamera di sistema
  }
  try {
    await openStream();
    go("camera");
  } catch (e) {
    console.error(e);
    go("shoot", { error: t().cam_denied });
  }
}

function attachStream() {
  const v = $("#cam");
  if (!v || !cam.stream) return;
  v.classList.toggle("mirror", cam.facing === "user");   // anteprima a specchio, lo scatto no
  v.srcObject = cam.stream;
  v.play?.().catch(() => {});
}

async function switchCamera() {
  cam.facing = cam.facing === "user" ? "environment" : "user";
  try { await openStream(); attachStream(); } catch { cam.facing = cam.facing === "user" ? "environment" : "user"; try { await openStream(); attachStream(); } catch {} }
}

function captureFrame() {
  const v = $("#cam");
  if (!v || !v.videoWidth) return;
  // Si salva solo la parte che l'utente vede nell'anteprima (riquadro 3:4, object-fit: cover):
  // con una webcam 16:9 il video e' molto piu' largo e l'ovale di guida sembrerebbe piu' grande del vero.
  const box = v.parentElement.getBoundingClientRect();
  const aspect = box.width / box.height;
  let sw = v.videoWidth, sh = v.videoHeight;
  if (sw / sh > aspect) sw = Math.round(sh * aspect); else sh = Math.round(sw / aspect);
  const sx = Math.round((v.videoWidth - sw) / 2), sy = Math.round((v.videoHeight - sh) / 2);
  const c = document.createElement("canvas");
  c.width = sw; c.height = sh;
  c.getContext("2d").drawImage(v, sx, sy, sw, sh, 0, 0, sw, sh);
  c.toBlob((blob) => { stopCamera(); if (blob) onFile(blob); }, "image/jpeg", 0.95);
}

// ---------- flusso ----------
async function onFile(file) {
  if (!file) return;
  state.error = "";
  go("busy", { busyMsg: t().busy_models });
  let det;
  try {
    const { detectPhoto, loadModels } = await import("./detect.js");
    await loadModels();
    state.busyMsg = t().busy_photo; render();
    det = await detectPhoto(file);
  } catch (e) {
    console.error(e);
    return go("shoot", { error: t().model_error });
  }
  const res = extractFeatures(det.img, det.detection);
  const hardFail = !res.features || res.reasons.some((r) => ["noFace", "manyFaces", "noSkin"].includes(r));
  state.last = { ...res, hardFail, previewUrl: det.previewUrl };
  go("check");
}

function acceptPhoto(forced) {
  const c = state.last;
  state.photos.push({ features: c.features, quality: forced ? Math.min(0.5, c.quality || 0.5) : c.quality });
  state.last = null; // si butta l'anteprima: le foto non restano
  if (state.photos.length === 2 && !state.needThird && photosDiverge(state.photos[0].features, state.photos[1].features) &&
      state.photos[0].features.hair && state.photos[0].features.eyes && state.photos[1].features.hair && state.photos[1].features.eyes) {
    state.needThird = true;
    return go("shoot");
  }
  if (state.photos.length < maxPhotos()) return go("shoot");
  finalize();
}

function finalize() {
  go("busy", { busyMsg: t().busy_final });
  setTimeout(() => {
    const combined = combineFeatures(state.photos.map((p) => p.features));
    state.combined = combined;
    const withNat = applyOverrides(combined, { hair: state.natural.hair, eyes: state.natural.eyes });
    const miss = missingZones(withNat);
    if (miss.length) return go("manual", { missing: miss });
    computeResult(withNat);
  }, 50);
}

function computeResult(features) {
  const quality = state.photos.reduce((s, p) => s + p.quality, 0) / Math.max(1, state.photos.length);
  const out = finalResult([features], { quality });
  go("result", { result: out.result, tab: "res" });
}

function recalc() {
  const withNat = applyOverrides(state.combined, { hair: state.natural.hair, eyes: state.natural.eyes });
  if (missingZones(withNat).length) return;
  computeResult(withNat);
}

function restart() {
  Object.assign(state, { photos: [], needThird: false, last: null, result: null, combined: null, natural: { hair: null, eyes: null }, answers: { dyed: null, lenses: null, makeup: null }, error: "" });
  go("home");
}

// ---------- eventi ----------
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-a]");
  if (!el || el.tagName === "SELECT" || el.disabled) return;
  const a = el.dataset.a;
  if (a === "start") go("questions");
  else if (a === "home") go("home");
  else if (a === "info") go("info");
  else if (a === "privacy") { if (state.screen !== "privacy") state.prevScreen = state.screen; go("privacy"); }
  else if (a === "back-privacy") go({ camera: "shoot", busy: "home" }[state.prevScreen] || state.prevScreen || "home");
  else if (a === "install") promptInstall();
  else if (a === "ans") { state.answers[el.dataset.k] = el.dataset.v === "1"; render(); }
  else if (a === "q-next") { if (allAnswered(state.answers)) (state.answers.dyed || state.answers.lenses || state.answers.makeup) ? go("natural") : go("shoot"); }
  else if (a === "nat-next") go("shoot");
  else if (a === "shoot") startCamera();
  else if (a === "cam-capture") captureFrame();
  else if (a === "cam-switch") switchCamera();
  else if (a === "cam-cancel") go("shoot");
  else if (a === "gallery") $("#file-gallery").click();
  else if (a === "use") acceptPhoto(false);
  else if (a === "proceed") acceptPhoto(true);
  else if (a === "retake") go("shoot");
  else if (a === "manual-next") { const w = applyOverrides(state.combined, { hair: state.natural.hair, eyes: state.natural.eyes }); computeResult(w); }
  else if (a === "tab") { state.tab = el.dataset.k; render(); }
  else if (a === "recalc") recalc();
  else if (a === "restart") restart();
});
document.addEventListener("change", (e) => {
  const el = e.target;
  if (el.dataset?.a === "nat") { state.natural[el.dataset.k] = el.value || null; if (state.screen !== "result") render(); }
});
for (const id of ["#file-camera", "#file-gallery"]) {
  $(id).addEventListener("change", (e) => { const f = e.target.files[0]; e.target.value = ""; onFile(f); });
}
$("#flag-it").addEventListener("click", () => setLang("it"));
$("#flag-en").addEventListener("click", () => setLang("en"));

// ---------- service worker e aggiornamenti ----------
function showUpdate(reg) {
  const box = $("#update");
  box.innerHTML = `<span>${t().update}</span><button type="button">${t().update_btn}</button>`;
  box.classList.remove("hidden");
  box.querySelector("button").onclick = () => { reg.waiting?.postMessage("skipWaiting"); };
}
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").then((reg) => {
    if (reg.waiting && navigator.serviceWorker.controller) showUpdate(reg);
    reg.addEventListener("updatefound", () => {
      const nw = reg.installing;
      nw?.addEventListener("statechange", () => { if (nw.state === "installed" && navigator.serviceWorker.controller) showUpdate(reg); });
    });
  }).catch(() => {});
  // Quando arriva una versione nuova: si ricarica subito se non si sta analizzando una foto,
  // altrimenti si mostra l'avviso e si ricarica a richiesta.
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (["home", "info", "questions", "privacy"].includes(state.screen)) location.reload();
    else { const box = $("#update"); box.innerHTML = `<span>${t().update}</span><button type="button">${t().update_btn}</button>`; box.classList.remove("hidden"); box.querySelector("button").onclick = () => location.reload(); }
  });
}

initLang();
initInstall(() => { if (state.screen === "home") render(); });
render();
