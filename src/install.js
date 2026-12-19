// Installazione come app: capisce il dispositivo e mostra i passi giusti per "Aggiungi alla Home".
// Su Android/Chrome usa il prompt di installazione del browser quando c'e'.
// I testi sono in src/i18n/*.js (chiavi install_*).

let deferredPrompt = null;
let onChange = () => {};

export function initInstall(rerender) {
  onChange = rerender;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();            // niente banner automatico: mostriamo noi il pulsante
    deferredPrompt = e;
    onChange();
  });
  window.addEventListener("appinstalled", () => { deferredPrompt = null; onChange(); });
}

export function isStandalone() {
  return window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;
}

export function platform() {
  const ua = navigator.userAgent || "";
  const iOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (iOS) {
    if (/FBAN|FBAV|Instagram|Line\/|WhatsApp|Telegram/.test(ua)) return "inapp";
    if (/CriOS|EdgiOS|FxiOS/.test(ua)) return "ios-other";
    return "ios-safari";
  }
  if (/Android/.test(ua)) {
    if (/FBAN|FBAV|Instagram|; wv\)/.test(ua)) return "inapp";
    if (/SamsungBrowser/.test(ua)) return "android-samsung";
    if (/Firefox/.test(ua)) return "android-firefox";
    return "android-chrome";
  }
  return "desktop";
}

export async function promptInstall() {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  try { await deferredPrompt.userChoice; } catch {}
  deferredPrompt = null;
  onChange();
}

const steps = (list) => `<ol class="steps-list">${list.map((s) => `<li>${s}</li>`).join("")}</ol>`;

// Scheda per la home. t = testi della lingua attuale.
export function installCard(t) {
  if (isStandalone()) return "";
  const p = platform();
  const btn = deferredPrompt ? `<button class="main" data-a="install">${t.install_btn}</button>` : "";
  const mine = t.install_steps[p] ? steps(t.install_steps[p]) : "";
  const others = ["ios-safari", "android-chrome", "android-samsung"].filter((k) => k !== p)
    .map((k) => `<p><b>${t.install_names[k]}</b></p>${steps(t.install_steps[k])}`).join("");
  return `<div class="card"><h2>${t.install_h}</h2><p>${t.install_p}</p>
    ${p === "desktop" ? `<p class="warn">${t.install_desktop}</p>` : `<p><b>${t.install_names[p]}</b></p>`}
    ${btn}${mine}
    <details class="more"><summary>${t.install_other}</summary>${others}</details></div>`;
}
