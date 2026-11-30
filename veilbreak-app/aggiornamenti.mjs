// Fase 6: avviso «Aggiornamento disponibile» con il pulsante AGGIORNA ORA.
// - Nel browser (web app): il service worker scarica la nuova versione in silenzio; il popup la attiva e ricarica.
// - Nell'app Android: si confronta il numero dell'APK installato (versione.json, scritto alla compilazione)
//   con l'ultimo APK pubblicato su GitHub; AGGIORNA ORA apre il download del nuovo APK.
import { t } from "./i18n.mjs";

const REPO = "sgenovese37-lang/Veilbreak";
const RELEASE_API = `https://api.github.com/repos/${REPO}/releases/tags/apk-ultima`;
export const APK_URL = `https://github.com/${REPO}/releases/download/apk-ultima/VEILBREAK.apk`;

// "VEILBREAK 0.1.42" → 42
export const buildOf = text => Number(/0\.1\.(\d+)/.exec(String(text ?? ""))?.[1] ?? 0);

let shown = false;
export function showUpdatePopup({ version = "", onUpdate, note } = {}) {
  if (shown || document.querySelector(".update-pop")) return null;
  shown = true;
  const box = document.createElement("div");
  box.className = "update-pop";
  box.setAttribute("role", "alertdialog");
  box.setAttribute("aria-label", t("Aggiornamento disponibile"));
  const card = document.createElement("div");
  card.className = "update-card";
  const title = document.createElement("strong");
  title.textContent = t("Aggiornamento disponibile");
  const text = document.createElement("p");
  text.textContent = version ? t("È uscita la versione {v} di VEILBREAK.", { v: version }) : t("È uscita una nuova versione di VEILBREAK.");
  const small = document.createElement("small");
  small.textContent = note ?? t("I tuoi progressi restano salvati.");
  const now = document.createElement("button");
  now.type = "button"; now.className = "primary update-now"; now.textContent = t("AGGIORNA ORA");
  const later = document.createElement("button");
  later.type = "button"; later.className = "update-later"; later.textContent = t("Più tardi");
  now.addEventListener("click", () => { now.disabled = true; now.textContent = t("Aggiornamento…"); onUpdate?.(); });
  later.addEventListener("click", () => box.remove());
  card.append(title, text, small, now, later);
  box.append(card);
  document.body.append(box);
  return box;
}

// Web app: registra il service worker e mostra il popup quando una nuova versione è pronta.
export function watchWebUpdates(swUrl = "./sw.js") {
  if (!("serviceWorker" in navigator)) return;
  // si ricarica solo dopo «AGGIORNA ORA» (alla prima installazione il service worker prende il controllo
  // della pagina senza bisogno di ricaricarla)
  let asked = false, reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (asked && !reloading) { reloading = true; location.reload(); } });
  navigator.serviceWorker.register(swUrl).then(reg => {
    const offer = worker => showUpdatePopup({ onUpdate: () => { asked = true; worker.postMessage("aggiorna"); } });
    const track = worker => worker?.addEventListener("statechange", () => {
      if (worker.state === "installed" && navigator.serviceWorker.controller) offer(worker);
    });
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    track(reg.installing);   // l'aggiornamento può essere già partito prima che la pagina fosse pronta
    reg.addEventListener("updatefound", () => track(reg.installing));
    // si ricontrolla quando si torna sul gioco (al massimo ogni 30 minuti)
    let last = Date.now();
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && Date.now() - last > 30 * 60e3) { last = Date.now(); reg.update().catch(() => {}); }
    });
  }).catch(() => {});
}

// App Android: confronta con l'ultimo APK su GitHub (una volta all'avvio, in silenzio se offline).
export async function checkApkUpdate(fetcher = fetch) {
  try {
    const mine = buildOf((await (await fetcher("./versione.json")).json()).version);
    if (!mine) return null;
    const res = await fetcher(RELEASE_API, { headers: { Accept: "application/vnd.github+json" } });
    if (!res.ok) return null;
    const release = await res.json();
    const latest = buildOf(release.name);
    if (latest <= mine || !release.assets?.some(a => a.name === "VEILBREAK.apk")) return null;
    return { version: `0.1.${latest}`, url: APK_URL };
  } catch { return null; }
}

export async function offerApkUpdate() {
  const found = await checkApkUpdate();
  if (!found) return;
  showUpdatePopup({
    version: found.version,
    note: t("Si scarica il nuovo APK: aprilo e tocca Aggiorna. I tuoi progressi restano salvati."),
    onUpdate: () => { location.href = found.url; setTimeout(() => document.querySelector(".update-pop")?.remove(), 4000); },
  });
}
