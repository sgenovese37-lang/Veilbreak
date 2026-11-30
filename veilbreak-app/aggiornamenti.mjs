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
// elenco puntato delle novità dentro un riquadro
function changeList(items) {
  const list = document.createElement("ul");
  list.className = "update-changes";
  for (const text of items) { const li = document.createElement("li"); li.textContent = text; list.append(li); }
  return list;
}
export function showUpdatePopup({ version = "", onUpdate, note, changes = [] } = {}) {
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
  card.append(title, text);
  if (changes.length) {
    const head = document.createElement("b"); head.className = "update-what"; head.textContent = t("Cosa cambia:");
    card.append(head, changeList(changes));
  }
  card.append(small, now, later);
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
    const offer = async worker => {
      const changes = await fetchChanges("./novita.json?nuove");
      showUpdatePopup({ changes, onUpdate: () => { asked = true; worker.postMessage("aggiorna"); } });
    };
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
    return { version: `0.1.${latest}`, url: APK_URL, changes: changesFromNotes(release.body, await installedId().catch(() => null)) };
  } catch { return null; }
}

export async function offerApkUpdate() {
  const found = await checkApkUpdate();
  if (!found) return;
  showUpdatePopup({
    version: found.version,
    changes: found.changes,
    note: t("Si scarica il nuovo APK: aprilo e tocca Aggiorna. I tuoi progressi restano salvati."),
    onUpdate: () => { location.href = found.url; setTimeout(() => document.querySelector(".update-pop")?.remove(), 4000); },
  });
}

// ---------- Novità (fase 6) ----------
// novita.json: elenco delle versioni, la più recente per prima: { id, data, titolo, voci[] }.
// Le note della release su GitHub contengono le voci come righe «- …» (le scrive la compilazione).
// Righe «### id · titolo» aprono una versione; ci si ferma alla versione già installata (installedId).
export function changesFromNotes(body, installedId = null) {
  const out = [];
  for (const raw of String(body ?? "").split(/\r?\n/)) {
    const line = raw.trim();
    if (line.startsWith("### ")) { if (installedId && line.slice(4).split(" ")[0] === installedId) break; continue; }
    if (line.startsWith("- ")) out.push(line.slice(2));
  }
  return out.slice(0, 10);
}
const installedId = async () => (await loadChangelog())[0]?.id ?? null;
async function fetchChanges(url) {
  try {
    const list = await (await fetch(url, { cache: "no-store" })).json();
    const mine = await installedId();
    const i = list.findIndex(e => e.id === mine);
    return (i < 0 ? list.slice(0, 1) : list.slice(0, i)).flatMap(e => e.voci ?? []).slice(0, 10);
  } catch { return []; }
}
const seenKey = "veilbreak-novita-viste";
// Le voci da mostrare dopo un aggiornamento: quelle più nuove dell'ultima vista. Alla prima installazione nessuna.
export function unseenEntries(list, seen) {
  if (!Array.isArray(list) || !list.length) return [];
  if (!seen) return [];
  const i = list.findIndex(e => e.id === seen);
  return i < 0 ? list.slice(0, 1) : list.slice(0, i);
}
export function showChangelog(entries, { title = t("Novità di questa versione") } = {}) {
  if (!entries.length || document.querySelector(".update-pop")) return null;
  const box = document.createElement("div");
  box.className = "update-pop news-pop";
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-label", title);
  const card = document.createElement("div");
  card.className = "update-card news-card";
  const head = document.createElement("strong"); head.textContent = title;
  card.append(head);
  for (const entry of entries) {
    const sec = document.createElement("section");
    const h = document.createElement("b"); h.className = "update-what"; h.textContent = entry.titolo;
    const d = document.createElement("small"); d.textContent = entry.data;
    sec.append(h, d, changeList(entry.voci ?? []));
    card.append(sec);
  }
  const ok = document.createElement("button");
  ok.type = "button"; ok.className = "primary update-now"; ok.textContent = t("Ho capito");
  ok.addEventListener("click", () => box.remove());
  card.append(ok);
  box.append(card);
  box.addEventListener("click", e => { if (e.target === box) box.remove(); });
  document.body.append(box);
  return box;
}
export async function loadChangelog() {
  try { return await (await fetch("./novita.json")).json(); } catch { return []; }
}
// all'avvio: se c'è stato un aggiornamento, mostra le novità una volta sola
export async function showNewsAfterUpdate(store = globalThis.localStorage) {
  const list = await loadChangelog();
  if (!list.length) return;
  let seen = null;
  try {
    seen = store.getItem(seenKey);
    // chi giocava già prima che esistessero le novità le vede subito (solo l'ultima versione)
    if (!seen && store.getItem("veilbreak-profile") && !globalThis.navigator?.webdriver) seen = "prima-delle-novita";   // le prove automatiche partono da profili finti
    store.setItem(seenKey, list[0].id);
  } catch { return; }
  showChangelog(unseenEntries(list, seen));
}
