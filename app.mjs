import { cards } from "./cards.mjs";
import {
  factions, byId, createGame, mulligan, canPlay, discardFromHand, playTargets, play,
  attackTargets, attack, endTurn, stats, cardOf, price, currentPower, powerCost, canTrade, tradeCard, hasLifesteal,
  defaultDeck, copyLimit, deckSize, validDeck, rules, powerTargets, canUseHeroPower, useHeroPower,
  essenceShard, essenceShardId, isPact, isVeiled, maxAttacks, keywords, maskId, questId, maxTide, deckCards, deckAlly, maxFactions, brawls, chaosDeck, reflowMax,
} from "./game.mjs";

import { renderTutorial } from "./tutorial.mjs";
import { heroFor, heroPowerCost, heroesOf, lockedHeroesOf, heroWithId } from "./heroes.mjs";
import { illustrationFor as catalogueArt } from "./illustrations.mjs";
import { runComputer } from "./ai.mjs";
import { opponentSkill, adaptOpponent, opponentPercent } from "./avversario.mjs";
import {
  loadProfile, owned, buyPack, openPack, packPrice, collectionProgress, rewardMatch, titles,
  packOffers, buyOffer, packStock, totalPacks, cardBacks, ownedBacks, currentBack, buyBack, setBack,
  craftCost, canCraft, craftCard, addShards, addPacks,
} from "./profile.mjs";
import { currentMissions, recordEvent, claimMission, trackState, claimTrackReward, xpFor } from "./missions.mjs";
import { currentAchievements, recordAchievements, claimAchievement, lifetimeStats } from "./achievements.mjs";
import { chapters, storyTitle, storyProgress, isUnlocked, completeChapter, finalReward, unlockedHeroes, actTwoReward, actOneLength } from "./story.mjs";
import { option, setOption, speed } from "./options.mjs";
import { tribes, tribeOf } from "./tribes.mjs";
import { bands } from "./fasce.mjs";
import { artWindows } from "./finestre.mjs";
import { fairBand } from "./fiera-dati.mjs";
import { createBackup, readBackup, restoreBackup, saveBackupFile } from "./backup.mjs";
import { sound, soundEnabled, setSound, buzz, cardSound, startAmbience, stopAmbience } from "./audio.mjs";
import { environments, environmentFor } from "./environments.mjs";
import { playMusic, musicEnabled, setMusic, setMusicMood } from "./music.mjs";
import { t, languages, currentLang, setLang, translatePage } from "./i18n.mjs";
import { icon, mountIcons, shardArt as shardIcon, packArt } from "./icons.mjs";
import { voiceOf } from "./voci.mjs";
import { playIntro } from "./intro.mjs";
import { descentState, descentBest, startDescent, recordDescent, pickDescentCard, skipDescentCard, abandonDescent, maxLosses } from "./descent.mjs";
import { weekKey } from "./missions.mjs";
import { suggestDeck, analyzeDeck, curveLabels } from "./advisor.mjs";
import { scenes, cast } from "./scene.mjs";
import { startEmbers } from "./embers.mjs";
import { setupFiera, renderFairLobby, fairRecord, savedFair } from "./fiera-ui.mjs";
import { watchWebUpdates, offerApkUpdate, showNewsAfterUpdate, showChangelog, loadChangelog } from "./aggiornamenti.mjs";

const get = id => document.getElementById(id);
// Lingua: i testi fissi della pagina si traducono subito; cambiando lingua la pagina si ricarica.
mountIcons();
translatePage(document.body);
startEmbers(document.getElementById("embers"));
document.title = "VEILBREAK";
{
  const langSelect = document.getElementById("lang-select");
  for (const [code, name] of Object.entries(languages)) langSelect.append(new Option(name, code));
  langSelect.value = currentLang();
  langSelect.onchange = () => { if (setLang(langSelect.value)) location.reload(); };
}
// Il Frammento di Essenza non fa parte del catalogo: ha la sua illustrazione.
const shardArt = { src: essenceShard.art, thumb: "assets/miniature/frammento-essenza.webp", differences: [], correction: null, original: null };
const illustrationFor = id => id === essenceShardId ? shardArt : catalogueArt(id);
const form = get("settings");
const setup = get("setup");
const table = get("table");
const catalogue = get("catalogue");
const filter = get("filter");
const rarity = { Common: "Comune", Uncommon: "Non comune", Rare: "Rara", Epic: "Epica", Legendary: "Leggendaria" };
let game;
let mode;
let level;
let handover = false;
let selected = null;
let replacements = new Set();
let timer;
let editing = factions[0];
let draft;
let savedDecks;
let storyChapter = null;
let storyPick = null;
let storyFaction = factions[0];
let storyHero = factions[0];
let storyDeck = "custom";   // 0.1.55: nella Storia si sceglie il mazzo (il tuo o quello predefinito della fazione)
let outcome = null;
let previous = new Map();
let replaying = false;     // il computer sta mostrando le sue mosse una alla volta
let matchEnv = null;       // ambientazione della partita in corso
let replayRun = 0;         // cambia quando si esce dalla partita: ferma l'animazione in corso
let lastTurnKey = null;    // per annunciare il cambio di turno
let logSeenKey = null;     // turno in cui il registro è stato aperto l'ultima volta
const wait = ms => new Promise(resolve => setTimeout(resolve, ms * speed()));
const decksKey = "veilbreak-custom-decks";
try { savedDecks = new Map(Object.entries(JSON.parse(localStorage.getItem(decksKey) ?? "{}"))); }
catch { savedDecks = new Map(); }

// Riga del tipo: «Creatura Non Morta» (fase 5), per le altre carte solo il tipo.
const tribeAdjective = { Umano: "Creatura Umana", "Non Morto": "Creatura Non Morta", Spettro: "Creatura Spettrale", Bestia: "Creatura Bestiale",
  Costrutto: "Creatura Meccanica", Demone: "Creatura Demoniaca", Aberrazione: "Creatura Aberrante", Annegato: "Creatura Annegata" };
const tribeLabel = c => t(tribeAdjective[tribeOf(c)] ?? c.type);
const typeLine = c => tribeOf(c) ? tribeLabel(c) : t(c.type);

// I testi passano da t(): se la frase ha una traduzione nella lingua scelta, compare tradotta.
function element(tag, text, cls) {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = typeof text === "string" ? t(text) : text;
  if (cls) e.className = cls;
  return e;
}

function button(text, action, cls) {
  const b = element("button", text, cls);
  b.type = "button";
  b.onclick = action;
  return b;
}

// Fase 6: contatore sul pulsante Missioni (missioni, premi del Sentiero e obiettivi da riscattare)
function questsToClaim(profile = loadProfile()) {
  const now = new Date();
  const m = currentMissions(now, profile);
  return [...m.daily, ...m.weekly].filter(x => x.done && !x.claimed).length
    + trackState(now, profile).rewards.filter(r => r.ready).length
    + currentAchievements(profile).filter(a => a.done && !a.claimed).length;
}
function updateQuestBadge(profile) {
  const nav = get("quests-nav");
  if (!nav) return;
  let n = 0;
  try { n = questsToClaim(profile); } catch { n = 0; }
  let badge = nav.querySelector(".nav-badge");
  if (!n) { badge?.remove(); nav.setAttribute("aria-label", t("Missioni")); return; }
  if (!badge) { badge = element("b", undefined, "nav-badge"); nav.append(badge); }
  badge.textContent = n > 9 ? "9+" : String(n);
  nav.setAttribute("aria-label", t("Missioni: {n} premi da riscattare", { n }));
}
function updateWallet() {
  const profile = loadProfile();
  const shards = element("span", undefined, "res shards");
  shards.append(shardIcon(), element("b", profile.shards), element("small", "Schegge"));
  const packs = element("span", undefined, "res packs");
  const nPacks = totalPacks(profile);
  packs.append(packArt(), element("b", nPacks), element("small", nPacks === 1 ? "busta" : "buste"));
  get("wallet").replaceChildren(shards, packs);
  updateQuestBadge(profile);
  const toggle = get("sound-toggle");
  toggle.textContent = t(soundEnabled() ? "Suoni: sì" : "Suoni: no");
  toggle.setAttribute("aria-pressed", soundEnabled());
  const saver = get("saver-toggle");
  saver.textContent = t(energySaver() ? "Risparmio energetico: sì" : "Risparmio energetico: no");
  saver.setAttribute("aria-pressed", energySaver());
  const introButton = get("intro-toggle");
  introButton.textContent = t(introEnabled() ? "Introduzione: sì" : "Introduzione: no");
  introButton.setAttribute("aria-pressed", introEnabled());
  for (const [id, name, on, off] of [
    ["fast-toggle", "fast", "Animazioni veloci: sì", "Animazioni veloci: no"],
    ["vibration-toggle", "vibration", "Vibrazione: sì", "Vibrazione: no"],
    ["text-toggle", "bigText", "Testo grande: sì", "Testo grande: no"],
  ]) {
    const b = get(id);
    b.textContent = t(option(name) ? on : off);
    b.setAttribute("aria-pressed", option(name));
  }
  const music = get("music-toggle");
  music.textContent = t(musicEnabled() ? "Musica: sì" : "Musica: no");
  music.setAttribute("aria-pressed", musicEnabled());
}
// Risparmio energetico: meno animazioni (niente braci, sfondo fermo, effetti del tavolo ridotti, niente sfocature).
// Si attiva dalle impostazioni oppure da solo quando la batteria è sotto il 20% e il telefono non è in carica.
const saverKey = "veilbreak-risparmio";
let autoSaver = false;
// Fase 6: anche sui telefoni lenti (poca memoria, o immagini al secondo molto basse nei primi secondi).
const slowKey = "veilbreak-telefono-lento";
const weakDevice = () => (document.documentElement.classList.contains("ios") && Math.min(screen.width, screen.height) < 380) || (navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2);
let slowPhone = (() => { try { return localStorage.getItem(slowKey) === "1"; } catch { return false; } })() || weakDevice();
const energySaver = () => { try { const v = localStorage.getItem(saverKey); return v === "on" || (v !== "off" && (autoSaver || slowPhone)); } catch { return autoSaver || slowPhone; } };
function applySaver() { document.body.classList.toggle("energy-save", energySaver()); }
get("saver-toggle").onclick = () => { try { localStorage.setItem(saverKey, energySaver() ? "off" : "on"); } catch { /* solo per ora */ } applySaver(); updateWallet(); };
navigator.getBattery?.().then(battery => {
  const check = () => { autoSaver = battery.level < 0.2 && !battery.charging; applySaver(); };
  check();
  battery.addEventListener?.("levelchange", check);
  battery.addEventListener?.("chargingchange", check);
}).catch(() => {});
applySaver();
// misura per 4 secondi quante immagini al secondo riesce a disegnare: sotto le 24 il gioco si alleggerisce da solo
if (!slowPhone && !navigator.webdriver && "requestAnimationFrame" in window) {
  let frames = 0, first = 0;
  const count = time => {
    if (document.hidden) { first = 0; frames = 0; requestAnimationFrame(count); return; }
    if (!first) first = time;
    frames++;
    if (time - first < 4000) { requestAnimationFrame(count); return; }
    if (frames / ((time - first) / 1000) < 24) {
      slowPhone = true;
      try { localStorage.setItem(slowKey, "1"); } catch { /* solo per ora */ }
      applySaver(); updateWallet();
    }
  };
  setTimeout(() => requestAnimationFrame(count), 1500);
}

// Introduzione animata all'avvio (si può disattivare dalle impostazioni; le prove automatiche la saltano).
const introKey = "veilbreak-intro";
const introEnabled = () => { try { return localStorage.getItem(introKey) !== "off"; } catch { return true; } };
get("intro-toggle").onclick = () => { try { localStorage.setItem(introKey, introEnabled() ? "off" : "on"); } catch { /* solo per ora */ } updateWallet(); };
const musicTheme = () => game && document.body.classList.contains("in-match") ? matchEnv : "menu";
get("music-toggle").onclick = () => { setMusic(!musicEnabled(), musicTheme()); updateWallet(); };
get("wallet").onclick = () => showSection("shop-nav");
// Impostazioni: suoni, musica e lingua in un pannello a parte
const settingsPanel = get("settings-panel");
get("settings-open").onclick = () => { updateWallet(); settingsPanel.showModal(); };
get("settings-close").onclick = () => settingsPanel.close();
settingsPanel.addEventListener("click", event => { if (event.target === settingsPanel) settingsPanel.close(); });
get("fast-toggle").onclick = () => { setOption("fast", !option("fast")); updateWallet(); };
get("vibration-toggle").onclick = () => { setOption("vibration", !option("vibration")); updateWallet(); buzz(40); };
get("text-toggle").onclick = () => { setOption("bigText", !option("bigText")); updateWallet(); };
get("profile-open").onclick = () => { settingsPanel.close(); showSection("profile-view"); };
// Backup: salva tutto in un file e lo ripristina (poi il gioco si riavvia con i dati del file).
const backupStatus = text => { get("backup-status").textContent = text ? t(text) : ""; };
get("backup-save").onclick = async () => {
  backupStatus("");
  try {
    const how = await saveBackupFile(createBackup());
    backupStatus(how === "shared" ? "Backup pronto: scegli dove salvarlo (Drive, email, messaggi…)." : "Backup scaricato.");
  } catch (error) {
    backupStatus(/cancel/i.test(String(error?.message ?? error)) ? "Salvataggio annullato." : "Non è stato possibile salvare il backup.");
  }
};
get("backup-load").onclick = () => { backupStatus(""); get("backup-file").value = ""; get("backup-file").click(); };
get("backup-file").onchange = async event => {
  const file = event.target.files?.[0];
  if (!file) return;
  let summary;
  try { summary = readBackup(await file.text()); }
  catch (error) { backupStatus(error.message); return; }
  const when = summary.created ? new Date(summary.created).toLocaleDateString() : "?";
  const question = t("Ripristinare il backup del {date}? ({shards} Schegge, {chapters} capitoli della Storia, {won} vittorie). I progressi attuali verranno sostituiti.", { date: when, shards: summary.shards, chapters: summary.chapters, won: summary.won });
  if (!confirm(question)) { backupStatus("Ripristino annullato."); return; }
  restoreBackup(summary);
  backupStatus("Backup ripristinato: il gioco si riavvia…");
  setTimeout(() => location.reload(), 600);
};
get("sound-toggle").onclick = () => {
  setSound(!soundEnabled());
  updateWallet();
  sound("play");
  if (!soundEnabled()) stopAmbience();
  else if (game && document.body.classList.contains("in-match")) startAmbience(matchEnv);
};

// I mazzi salvati valgono solo se usano carte possedute nella collezione.
function deckOwned(deck) {
  if (!Array.isArray(deck)) return false;
  const counts = new Map();
  for (const id of deck) counts.set(id, (counts.get(id) ?? 0) + 1);
  return [...counts].every(([id, n]) => n <= owned(id));
}
// Mazzo salvato per una fazione principale: { cards, ally } (i mazzi vecchi sono solo elenchi di carte).
const playableDeck = name => {
  const saved = savedDecks.get(name);
  const list = deckCards(saved);
  return validDeck(name, saved) && deckOwned(list) ? { cards: [...list], ally: deckAlly(saved) } : null;
};

for (const select of [form.elements.first, form.elements.second, filter]) {
  for (const name of factions) select.append(new Option(name, name));
}
form.elements.second.selectedIndex = 1;

// Scelta dell'eroe: una scheda per eroe con ritratto, fazione e potere. Gli eroi della Storia
// compaiono bloccati finché non si vince il capitolo che li sblocca.
const chosenHero = { first: factions[0], second: factions[1] ?? factions[0] };
const unlockChapter = id => chapters.findIndex(chapter => chapter.reward.hero === id);
// 5 dicembre: gli eroi da sbloccare si vedono solo nella Storia (showLocked), non in Partita.
function heroChoices(current, onPick, id, only = null, showLocked = false) {
  const grid = element("div", undefined, "hero-picker");
  if (id) grid.id = id;
  const unlocked = unlockedHeroes();
  for (const faction of only ? [only] : factions) {
    const list = heroesOf(faction, unlocked);
    if (showLocked) for (const locked of lockedHeroesOf(faction)) if (!unlocked.includes(locked.id)) list.push({ ...heroWithId(locked.id), unavailable: true });
    if (!list.length) list.push({ id: faction, faction, name: faction });
    for (const hero of list) {
      const choice = button(undefined, () => onPick(hero), `hero-choice${hero.unavailable ? " locked" : ""}`);
      choice.dataset.faction = faction;
      choice.dataset.hero = hero.id;
      choice.disabled = Boolean(hero.unavailable);
      choice.setAttribute("aria-pressed", current === hero.id);
      const slug = hero.portrait?.split("/").pop();
      if (slug) { const img = element("img", undefined, "hero-art"); img.src = `assets/eroi/carte/${slug}`; img.alt = ""; img.decoding = "async"; choice.append(img); }
      else choice.append(element("span", faction.slice(0, 1), "hero-art initial"));
      if (hero.theme) { const crest = element("img", undefined, "crest"); crest.src = `assets/eroi/${hero.theme}.webp`; crest.alt = ""; choice.append(crest); }
      const text = element("span", undefined, "hero-choice-text");
      text.append(element("small", faction), element("strong", hero.name));
      if (hero.unavailable) {
        choice.append(icon("lock", "ico lock-mark"));
        text.append(element("span", t("🔒 Si sblocca vincendo il capitolo {n} della Storia", { n: unlockChapter(hero.id) + 1 }).replace(/^🔒\s*/u, ""), "hero-choice-power"));
      } else if (hero.power) {
        const power = element("span", undefined, "hero-choice-power");
        power.append(element("span", heroPowerCost, "mini-gem"), element("b", t(hero.power.name)), element("span", t(hero.power.text)));
        text.append(power);
      }
      choice.append(text);
      grid.append(choice);
    }
  }
  return grid;
}
// id dell'eroe da passare alla partita: null per quello base della fazione
const heroOption = id => heroWithId(id)?.locked ? id : null;

function mountPicker(select, heading) {
  const label = select.closest("label");
  label.hidden = true;
  const box = element("div", undefined, "picker-box");
  const title = element("h3", heading());
  const draw = (smooth = false) => {
    title.textContent = t(heading());
    if (heroWithId(chosenHero[select.name])?.faction !== select.value) chosenHero[select.name] = select.value;
    const scroller = heroChoices(chosenHero[select.name], hero => {
      select.value = hero.faction; chosenHero[select.name] = hero.id; sound("select"); draw(true);
    }, `pick-${select.name}`);
    const before = box.querySelector(".hero-picker")?.scrollLeft ?? 0;
    box.replaceChildren(title, scroller);
    scroller.scrollLeft = before;
    // l'eroe scelto scorre al centro del carosello
    requestAnimationFrame(() => {
      const chosen = scroller.querySelector('[aria-pressed="true"]');
      if (!chosen) return;
      const left = chosen.offsetLeft - (scroller.clientWidth - chosen.offsetWidth) / 2;
      if (scroller.scrollTo) scroller.scrollTo({ left, behavior: smooth ? "smooth" : "auto" }); else scroller.scrollLeft = left;
    });
  };
  label.after(box);
  draw();
  return draw;
}
const redrawFirst = mountPicker(form.elements.first, () => form.elements.mode.value === "cpu" ? "Il tuo eroe" : "Giocatore 1");
const redrawSecond = mountPicker(form.elements.second, () => form.elements.mode.value === "cpu" ? "Avversario" : "Giocatore 2");
// Fase 6: l'avversario si adatta, e lo si dice
function updateAdaptNote() {
  const box = get("difficulty");
  if (!box) return;
  let note = document.getElementById("adapt-note");
  if (!note) { note = element("small", undefined, "adapt-note"); note.id = "adapt-note"; box.after(note); }
  const lvl = form.elements.level.value;
  note.textContent = t("L’avversario si adatta a come giochi: forza {p}% del livello {level}.", { p: opponentPercent(lvl), level: t(lvl) });
  note.hidden = form.elements.mode.value !== "cpu";
}
form.elements.level.addEventListener("change", updateAdaptNote);
form.elements.mode.onchange = () => {
  get("difficulty").hidden = form.elements.mode.value !== "cpu";
  updateAdaptNote();
  redrawFirst();
  redrawSecond();
};

// Scelte a tessere al posto dei menu a tendina (le tendine restano nascoste e tengono il valore).
function segmented(select, cls, options) {
  const label = select.closest("label");
  const box = element("div", undefined, `seg ${cls}`);
  box.setAttribute("role", "group");
  box.setAttribute("aria-label", t(label.firstChild.nodeValue.trim()));
  const draw = () => box.replaceChildren(...options.map(o => {
    const b = button(undefined, () => {
      if (o.action) return o.action();
      select.value = o.value; select.dispatchEvent(new Event("change")); sound("select"); draw();
    }, "seg-item");
    b.dataset.value = o.value ?? "";
    b.dataset[o.key] = o.value ?? "";
    if (!o.action) b.setAttribute("aria-pressed", select.value === o.value);
    if (o.image) { b.style.setProperty("--thumb", `url("${o.image}")`); b.classList.add("thumb"); }
    if (o.icon) b.append(icon(o.icon));
    b.append(element("span", o.label));
    if (o.note) b.append(element("small", o.note));
    return b;
  }));
  label.classList.add("seg-label");
  select.classList.add("visually-hidden");
  label.append(box);
  draw();
  return draw;
}
segmented(form.elements.mode, "modes", [
  { key: "mode", value: "cpu", icon: "skull", label: "Contro il computer" },
  { key: "mode", value: "local", icon: "users", label: "Due giocatori" },
  { key: "mode", icon: "book", label: "Storia", action: () => showSection("story-nav") },
]);
segmented(form.elements.level, "levels", ["Facile", "Normale", "Difficile"].map(value => ({ key: "level", value, label: value })));
segmented(form.elements.env, "envs", [
  { key: "env", value: "auto", label: "Automatica", icon: "moon" },
  ...Object.entries(environments).map(([value, env]) => ({ key: "env", value, label: env.name, image: `assets/sfondi/home-${value}.webp` })),
]);

function drawCard(c, options = {}) {
  const e = options.action ? button(undefined, options.action) : element("article");
  e.className = `card ${c.rarity ?? ""}${options.target ? " target" : ""}`;
  if (c.faction) e.dataset.faction = c.faction;
  if (options.action) e.disabled = options.disabled ?? false;
  if (options.pressed !== undefined) e.setAttribute("aria-pressed", options.pressed);
  const art = options.art !== false && illustrationFor(c.id);
  if (!art && options.art !== false && c.set === 2) {
    const ph = element("div", undefined, `art placeholder${options.art === "full" ? " full" : ""}`);
    ph.style.setProperty("--ph", `url("${placeholderArt(c)}")`);
    ph.append(crestOf(c), element("strong", c.name), element("small", "Illustrazione in arrivo"));
    e.append(ph);
  }
  if (art && options.art === "full" && art.circles) {
    e.append(cardFace(c, art, { cost: options.cost, attack: options.attack, health: options.health }, { thumb: true, className: "art full" }));
  } else if (art) {
    const img = element("img", undefined, options.art === "full" ? "art full" : "art");
    img.src = art.thumb;
    img.alt = "";
    img.loading = "lazy";
    img.decoding = "async";
    e.append(img);
  }
  const head = element("div", undefined, "card-head");
  head.append(element("strong", c.name));
  if (c.cost !== undefined && options.cost !== false) head.append(element("span", options.cost ?? c.cost, "cost"));
  e.append(head);
  e.append(element("small", [options.remaining ?? typeLine(c), options.meta ? t(rarity[c.rarity]) : ""].filter(Boolean).join(" · ")));
  if (options.meta) e.append(element("small", c.faction));
  if (options.text !== false && c.text) e.append(element("p", c.text));
  if (c.type === "Creatura") {
    const strip = element("div", undefined, "stats");
    strip.append(element("span", `${t("ATT")} ${options.attack ?? c.attack}`, "att"), element("span", `${t("DIF")} ${options.health ?? c.health}`, "dif"));
    e.append(strip);
  }
  if (options.copies !== undefined) e.append(element("small", t("Copie possedute {n}/{max}", { n: options.copies, max: copyLimit(c) }), "copies"));
  if (options.meta && art && ruleDifferences(art).length) e.append(element("small", "⚠ L’illustrazione differisce dal catalogo", "warning"));
  if (options.badge) e.append(element("small", options.badge, "badge"));
  return e;
}

// Le differenze solo grafiche (maiuscole, punteggiatura) non cambiano le regole: niente avviso.
const ruleDifferences = art => art.differences.filter(text => !text.startsWith("Differenza solo grafica"));

function withDetails(cardElement, c) {
  const wrap = element("div", undefined, "card-wrap");
  const info = button("Dettagli", () => showCard(c), "details");
  info.setAttribute("aria-label", t("Dettagli di {card}", { card: c.name }));
  wrap.append(cardElement, info);
  return wrap;
}

const viewer = get("card-viewer");
function showCard(c) {
  const art = illustrationFor(c.id);
  const body = element("div", undefined, "viewer-body");
  if (art) {
    const face = cardFace(c, art, {}, { className: "viewer-art" });
    face.setAttribute("role", "img");
    face.setAttribute("aria-label", t("Illustrazione di {card}", { card: c.name }));
    body.append(face);
  }
  const rules = element("div", undefined, "viewer-rules");
  rules.append(element("h2", c.name));
  rules.append(element("p", [c.faction, t(c.type), t(rarity[c.rarity]), t("{n} Essenza", { n: c.cost })].join(" · "), "muted"));
  if (c.type === "Creatura") rules.append(element("p", t("Attacco {a} · Difesa {d}", { a: c.attack, d: c.health })));
  rules.append(element("h3", "Regole in partita (catalogo)"));
  rules.append(element("p", c.text || "Nessun effetto."));
  const notesCard = keywordNotes(c); if (notesCard) rules.append(notesCard);
  if (!art && c.set === 2) rules.append(element("p", "Illustrazione in arrivo: per ora la carta usa una grafica provvisoria.", "muted"));
  if (art?.differences.length) {
    rules.append(element("h3", "Differenze dell’illustrazione"));
    const list = element("ul", undefined, "differences");
    for (const text of art.differences) list.append(element("li", text));
    if (currentLang() !== "it") rules.append(element("p", "Le note sulle illustrazioni sono in italiano, come le immagini delle carte.", "muted"));
    rules.append(list);
  } else if (art) {
    rules.append(element("p", "L’illustrazione coincide con il catalogo.", "muted"));
  }
  if (art?.correction) {
    rules.append(element("h3", "Illustrazione corretta"));
    rules.append(element("p", art.correction, "muted"));
    const face = body.querySelector(".viewer-art");
    const img = face.querySelector("img");
    let showingOriginal = false;
    const toggle = button("Vedi originale", () => {
      showingOriginal = !showingOriginal;
      img.src = showingOriginal ? art.original : art.src;
      face.classList.toggle("original", showingOriginal);   // l'originale ha già i numeri stampati
      toggle.textContent = t(showingOriginal ? "Vedi versione corretta" : "Vedi originale");
    });
    rules.append(toggle);
  }
  // Creare una copia con le Schegge (solo carte del catalogo che non hai al completo)
  if (byId.get(c.id) === c && owned(c.id) < copyLimit(c)) {
    const cost = craftCost[c.rarity];
    rules.append(element("p", t("Ne possiedi {n} su {max}.", { n: owned(c.id), max: copyLimit(c) }), "muted"));
    const craft = button(t("Crea una copia · {n} Schegge", { n: cost }), () => {
      if (craftCard(c.id)) { sound("reward"); updateWallet(); showCard(c); viewer.querySelector(".viewer-rules")?.append(element("p", "Copia creata: ora puoi metterla nei tuoi mazzi.", "reward-line")); }
    }, "craft");
    craft.disabled = !canCraft(c.id);
    if (craft.disabled) craft.title = t("Ti servono {n} Schegge.", { n: cost });
    rules.append(craft);
  }
  const close = button("Chiudi", () => viewer.close(), "primary");
  rules.append(close);
  body.append(rules);
  viewer.replaceChildren(body);
  viewer.showModal();
  close.focus();
}
viewer.addEventListener("click", event => { if (event.target === viewer) viewer.close(); });

// Collezione: contatore delle copie (totale e della fazione scelta), filtri per fazione, tipo e carte incomplete.
function drawCatalogue() {
  const tribe = get("tribe-filter").value;
  const missing = get("missing-filter").checked;
  const shown = cards.filter(c => (!filter.value || c.faction === filter.value) && (!tribe || tribeOf(c) === tribe) && (!missing || owned(c.id) < copyLimit(c)));
  const { have, max } = collectionProgress();
  const bar = (label, n, total) => {
    const row = element("div", undefined, "progress-row");
    if (factions.includes(label)) row.dataset.faction = label;
    const pct = total ? Math.round(n / total * 100) : 0;
    row.append(element("span", label), element("b", `${n}/${total}`), element("i", undefined, "stat-bar"));
    row.lastChild.style.setProperty("--p", `${pct}%`);
    row.setAttribute("aria-label", `${label}: ${n}/${total}`);
    return row;
  };
  const box = get("collection-progress");
  box.replaceChildren(bar(t("Collezione"), have, max));
  if (filter.value) {
    const list = cards.filter(c => c.faction === filter.value);
    box.append(bar(filter.value, list.reduce((s, c) => s + owned(c.id), 0), list.reduce((s, c) => s + copyLimit(c), 0)));
  }
  const complete = cards.filter(c => owned(c.id) >= copyLimit(c)).length;
  box.append(element("small", t("Carte complete {n} su {max} · tocca una carta per crearne una copia con le Schegge", { n: complete, max: cards.length }), "muted"));
  // 0.1.55: la collezione è un libro, come nei grandi giochi di carte: una pagina alla volta, frecce ai lati
  // (o scorrimento col dito), filtro per costo e ricerca in basso, i tuoi mazzi sulla destra.
  const query = collQuery.trim().toLowerCase();
  const list = shown.filter(c => (collCost === null || (collCost === 7 ? c.cost >= 7 : c.cost === collCost))
    && (!query || `${t(c.name)} ${c.name} ${t(c.text ?? "")}`.toLowerCase().includes(query)))
    .sort((a, b) => factions.indexOf(a.faction) - factions.indexOf(b.faction) || a.cost - b.cost || a.name.localeCompare(b.name));
  const per = collPerPage();
  const pages = Math.max(1, Math.ceil(list.length / per));
  collPage = Math.min(Math.max(0, collPage), pages - 1);
  drawCollTools();
  const book = get("cards");
  book.dataset.total = list.length;
  book.style.setProperty("--per-row", per === 9 ? 3 : 4);
  const page = element("div", undefined, "coll-page");
  const slice = list.slice(collPage * per, collPage * per + per);
  if (slice.length) for (const c of slice) {
    const n = owned(c.id);
    const cell = element("div", undefined, `coll-cell${n ? "" : " missing"}`);
    cell.append(drawCard(c, { meta: true, art: "full", copies: n, action: () => showCard(c) }));
    if (n > 1) cell.append(element("span", `×${n}`, "coll-copies"));
    page.append(cell);
  } else page.append(element("p", "Nessuna carta con questi filtri: hai già tutte le copie!", "muted coll-empty"));
  const head = element("div", undefined, "coll-page-head");
  const first = slice[0];
  head.append(element("strong", first ? t(first.faction) : t("Collezione")), element("small", t("Pagina {n} di {max}", { n: collPage + 1, max: pages }), "coll-pageno"));
  if (first) head.dataset.faction = first.faction;
  const prev = button("‹", () => turnPage(-1), "coll-arrow prev");
  const next = button("›", () => turnPage(1), "coll-arrow next");
  prev.setAttribute("aria-label", t("Pagina precedente")); next.setAttribute("aria-label", t("Pagina successiva"));
  prev.disabled = collPage === 0; next.disabled = collPage >= pages - 1;
  book.replaceChildren(head, prev, page, next);
  drawCollDecks();
}
let collPage = 0, collCost = null, collQuery = "", collTurn = 0;
const collPerPage = () => (matchMedia("(orientation: portrait)").matches ? 9 : 8);
// 5 dicembre: girando il telefono la pagina del libro si ridisegna (9 carte in verticale, 8 in orizzontale)
matchMedia("(orientation: portrait)").addEventListener("change", () => {
  const book = get("cards");
  if (book?.querySelector(".coll-page") && book.offsetParent) { collPage = 0; drawCatalogue(); }
});
function turnPage(step) {
  const before = collPage;
  collPage += step;
  drawCatalogue();
  if (collPage !== before) {
    sound("select");
    const page = get("cards").querySelector(".coll-page");
    page?.classList.add(step > 0 ? "flip-next" : "flip-prev");
  }
}
// scorrimento col dito per girare pagina
{
  let x0 = null, y0 = 0;
  const book = get("cards");
  book.addEventListener("touchstart", e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  book.addEventListener("touchend", e => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    x0 = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) turnPage(dx < 0 ? 1 : -1);
  }, { passive: true });
}
function drawCollTools() {
  const box = get("coll-tools");
  // schede delle fazioni con il loro colore
  const tabs = element("div", undefined, "coll-tabs");
  for (const f of ["", ...factions]) {
    const b = button(undefined, () => { filter.value = f; collPage = 0; drawCatalogue(); }, "coll-tab");
    if (f) b.dataset.faction = f;
    b.setAttribute("aria-pressed", filter.value === f);
    b.title = f ? t(f) : t("Tutte");
    b.append(f ? icon(factionIcon[heroFor(f)?.theme] ?? "veil") : icon("cards"), element("span", f ? t(f) : t("Tutte")));
    tabs.append(b);
  }
  const costs = element("div", undefined, "coll-costs");
  for (let n = 0; n <= 7; n++) {
    const b = button(n === 7 ? "7+" : String(n), () => { collCost = collCost === n ? null : n; collPage = 0; drawCatalogue(); }, "coll-cost");
    b.setAttribute("aria-pressed", collCost === n);
    b.setAttribute("aria-label", t("Costo {n}", { n: n === 7 ? "7+" : n }));
    costs.append(b);
  }
  let search = box.querySelector(".coll-search");
  if (!search) {
    search = element("input", undefined, "coll-search");
    search.type = "search"; search.placeholder = t("Cerca una carta…"); search.setAttribute("aria-label", t("Cerca una carta"));
    search.addEventListener("input", () => { collQuery = search.value; collPage = 0; drawCatalogue(); search.focus(); });
  }
  box.replaceChildren(tabs, costs, search);
}
// colonna «I miei mazzi»: un mazzo per fazione, si tocca per aprirlo nel costruttore
function drawCollDecks() {
  const side = get("coll-decks");
  const list = element("div", undefined, "coll-deck-list");
  for (const faction of factions) {
    const ready = playableDeck(faction);
    const b = button(undefined, () => { showSection("decks"); openBuilder(faction); }, `coll-deck${ready ? " custom" : ""}`);
    b.dataset.faction = faction;
    b.style.setProperty("--art", `url("${heroArt(faction)}")`);
    b.append(element("strong", ready?.ally ? `${t(faction)} + ${t(ready.ally)}` : t(faction)), element("small", ready ? t("{n}/{max} carte", { n: ready.cards.length, max: deckSize }) : t("Predefinito")));
    list.append(b);
  }
  const add = button("＋ Nuovo mazzo", () => { showSection("decks"); deckScreen = "pick"; pickFaction = pickFaction ?? factions[0]; renderDeckEditor(); }, "coll-deck new");
  side.replaceChildren(element("h3", "I miei mazzi"), list, add);
}
for (const name of tribes) get("tribe-filter").append(new Option(t(name), name));
get("tribe-filter").onchange = () => { collPage = 0; drawCatalogue(); };
get("missing-filter").onchange = () => { collPage = 0; drawCatalogue(); };

let draftAlly = null;   // fazione alleata del mazzo in costruzione (al massimo 2 fazioni)
let choosingAlly = false;
function loadDraft() {
  const saved = savedDecks.get(editing);
  draft = [...(deckCards(saved) ?? defaultDeck(editing))];
  draftAlly = deckAlly(saved);
  choosingAlly = false;
}

// ---------- Fase 7 · Mazzi, organizzati come la collezione dei grandi giochi di carte ----------
// Tre schermate: «I tuoi mazzi» (le scatole dei mazzi), «Scegli la fazione» (griglia degli eroi e modelli di partenza)
// e il costruttore (collezione a sinistra con filtri per costo e ricerca, lista del mazzo a destra con N/30 e Fine).
let deckScreen = "list";   // "list" | "pick" | "build"
let buildTab = null;       // fazione mostrata nella collezione del costruttore
let buildCost = null;      // filtro per costo (0-7, 7 = 7 o più)
let buildQuery = "";
let buildMessage = "";
let pickFaction = null;
let deckListOpen = false;  // telefono in verticale: lista del mazzo aperta sopra la collezione
const heroArt = faction => `assets/eroi/carte/${heroFor(faction)?.portrait?.split("/").pop() ?? ""}`;
function playDeck(faction) {
  mode = "cpu"; level = form.elements.level.value;
  const rivals = factions.filter(f => f !== faction);
  startMatch([faction, rivals[Math.floor(Math.random() * rivals.length)]], [playableDeck(faction), null]);
}
function openBuilder(faction, cards = null, ally = undefined) {
  editing = faction;
  loadDraft();
  if (cards) { draft = [...cards]; draftAlly = ally ?? null; }
  buildTab = editing; buildCost = null; buildQuery = ""; buildMessage = ""; deckListOpen = false;
  deckScreen = "build";
  renderDeckEditor();
  get("deck-editor").scrollIntoView({ block: "start" });
}

function renderDeckList(panel) {
  const head = element("div", undefined, "db-head");
  head.append(element("h2", "I tuoi mazzi"));
  const box = element("section", undefined, "my-decks");
  box.setAttribute("aria-label", t("I tuoi mazzi"));
  box.append(element("p", "Ogni fazione ha il suo mazzo: quando giochi con quella fazione il gioco usa il tuo mazzo salvato, altrimenti quello predefinito. Tocca un mazzo per modificarlo, o «Nuovo mazzo» per crearne uno.", "muted"));
  const grid = element("div", undefined, "deck-boxes");
  for (const faction of factions) {
    const saved = savedDecks.get(faction);
    const ready = playableDeck(faction);
    const list = ready ? ready.cards : defaultDeck(faction);
    const ally = ready?.ally ?? null;
    const tile = element("article", undefined, `deck-box${ready ? " custom" : ""}`);
    tile.dataset.faction = faction;
    const art = button(undefined, () => openBuilder(faction), "deck-box-art");
    art.setAttribute("aria-label", t("Modifica il mazzo di {name}", { name: faction }));
    art.dataset.deck = faction;
    const img = element("img"); img.src = heroArt(faction); img.alt = ""; img.loading = "lazy";
    art.append(img, element("span", ally ? `${t(faction)} + ${t(ally)}` : t(faction), "deck-box-name"));
    const kind = ready ? t("{n}/{max} carte", { n: list.length, max: deckSize }) : saved ? t("Incompleto: {n}/{max}", { n: deckCards(saved)?.length ?? 0, max: deckSize }) : t("Predefinito");
    const badge = element("span", kind, `deck-box-count${ready ? " ok" : saved ? " warn" : ""}`);
    const actions = element("div", undefined, "deck-box-actions");
    const see = button("Vedi", () => showDeck(faction, list, ally), "small");
    const play = button("Gioca", () => playDeck(faction), "small primary");
    see.dataset.deck = faction; play.dataset.deck = faction;
    actions.append(see, play);
    tile.append(art, badge, actions);
    grid.append(tile);
  }
  const add = button(undefined, () => { deckScreen = "pick"; pickFaction = pickFaction ?? factions[0]; renderDeckEditor(); }, "deck-box new");
  add.id = "new-deck";
  add.append(element("span", "＋", "deck-box-plus"), element("span", "Nuovo mazzo", "deck-box-name"));
  grid.append(add);
  box.append(grid);
  panel.replaceChildren(head, box);
}

function renderDeckPick(panel) {
  const head = element("div", undefined, "db-head");
  const back = button("‹ Indietro", () => { deckScreen = "list"; renderDeckEditor(); }, "db-back");
  head.append(back, element("h2", "Scegli la fazione"));
  const wrap = element("div", undefined, "db-pick");
  const grid = element("div", undefined, "db-heroes");
  for (const faction of factions) {
    const b = button(undefined, () => { pickFaction = faction; renderDeckEditor(); }, "db-hero");
    b.dataset.faction = faction;
    b.setAttribute("aria-pressed", faction === pickFaction);
    const img = element("img"); img.src = heroArt(faction); img.alt = ""; img.loading = "lazy";
    b.append(img, element("span", t(faction), "db-hero-name"));
    grid.append(b);
  }
  const side = element("aside", undefined, "db-pick-side");
  side.dataset.faction = pickFaction;
  const hero = heroFor(pickFaction);
  const big = element("img", undefined, "db-pick-art"); big.src = heroArt(pickFaction); big.alt = "";
  side.append(big, element("strong", hero?.name ?? pickFaction), element("small", t(pickFaction)));
  if (hero?.power) side.append(element("p", `${t(hero.power.name)}: ${t(hero.power.text)}`, "db-pick-power"));
  side.append(element("b", "Come vuoi partire?", "db-pick-label"));
  const templates = element("div", undefined, "db-templates");
  const tpl = (title, text, action, id) => {
    const t1 = button(undefined, action, "db-template");
    t1.id = id;
    t1.append(element("strong", title), element("small", text));
    templates.append(t1);
  };
  tpl("Mazzo predefinito", "30 carte già pronte: il mazzo con cui gioca il computer.", () => openBuilder(pickFaction, defaultDeck(pickFaction), null), "tpl-default");
  tpl("✦ Crea per me", "Il Consigliere sceglie 30 carte tra quelle che possiedi.", () => { openBuilder(pickFaction, suggestDeck(pickFaction, null, id => owned(id)), null); sound("reward"); }, "tpl-advisor");
  tpl("Mazzo vuoto", "Parti da zero e scegli tu tutte le 30 carte.", () => openBuilder(pickFaction, [], null), "tpl-empty");
  side.append(templates);
  wrap.append(grid, side);
  panel.replaceChildren(head, wrap);
}

function buildAdd(c) {
  const count = draft.filter(id => id === c.id).length;
  if (draft.length >= deckSize) buildMessage = t("Il mazzo è pieno ({n}/{max}): togli una carta dalla lista per aggiungerne un’altra.", { n: draft.length, max: deckSize });
  else if (count >= copyLimit(c)) buildMessage = t("Al massimo {n} copie di {card}.", { n: copyLimit(c), card: c.name });
  else if (count >= owned(c.id)) buildMessage = owned(c.id) ? t("Hai solo {n} copie di {card}: creane altre nella Collezione.", { n: owned(c.id), card: c.name }) : t("Non possiedi {card}: puoi crearla nella Collezione con le Schegge.", { card: c.name });
  else { draft.push(c.id); buildMessage = ""; sound("select"); }
  renderDeckEditor("", `card-${c.id}`);
}
function buildRemove(id) {
  const i = draft.indexOf(id);
  if (i >= 0) draft.splice(i, 1);
  buildMessage = "";
  renderDeckEditor("", `row-${id}`);
}
function saveDraft() {
  savedDecks.set(editing, draftAlly ? { cards: [...draft], ally: draftAlly } : [...draft]);
  try { localStorage.setItem(decksKey, JSON.stringify(Object.fromEntries(savedDecks))); } catch { /* solo per questa sessione */ }
}

function renderDeckBuild(panel, focus) {
  const root = element("div", undefined, `db${deckListOpen ? " list-open" : ""}`);
  root.dataset.faction = editing;
  // barra in alto: indietro, nome del mazzo, schede delle fazioni del mazzo
  const top = element("div", undefined, "db-top");
  const back = button("‹ I tuoi mazzi", () => { deckScreen = "list"; renderDeckEditor(); }, "db-back");
  back.id = "deck-back";
  const tabs = element("div", undefined, "db-tabs");
  for (const faction of [editing, draftAlly].filter(Boolean)) {
    const tab = button(t(faction), () => { buildTab = faction; renderDeckEditor(); }, "db-tab");
    tab.dataset.faction = faction;
    tab.setAttribute("aria-pressed", buildTab === faction);
    if (faction === draftAlly) {
      const x = button("✕", () => {
        const removed = draft.filter(id => byId.get(id)?.faction === draftAlly).length;
        draft = draft.filter(id => byId.get(id)?.faction !== draftAlly);
        buildMessage = t("Seconda fazione tolta: {n} carte uscite dal mazzo.", { n: removed });
        draftAlly = null; buildTab = editing; renderDeckEditor();
      }, "db-tab-x");
      x.id = "remove-ally";
      x.setAttribute("aria-label", t("Togli la fazione {name}", { name: draftAlly }));
      tab.append(x);
    }
    tabs.append(tab);
  }
  if (!draftAlly) {
    const add = button("＋ Seconda fazione", () => { choosingAlly = !choosingAlly; renderDeckEditor(); }, "db-tab add");
    add.id = "add-ally";
    add.setAttribute("aria-expanded", choosingAlly);
    tabs.append(add);
  }
  tabs.append(element("small", t("Fazioni {n}/{max}", { n: draftAlly ? 2 : 1, max: maxFactions }), `db-limit${draftAlly ? " full" : ""}`));
  top.append(back, tabs);
  if (choosingAlly && !draftAlly) {
    const options = element("div", undefined, "ally-options");
    options.append(element("small", "Scegli la seconda fazione (al massimo 2 per mazzo):", "muted"));
    for (const name of factions.filter(f => f !== editing)) {
      const pick = button(t(name), () => { draftAlly = name; choosingAlly = false; buildTab = name; buildMessage = t("Ora puoi aggiungere anche le carte di {name}.", { name }); renderDeckEditor(); }, "ally-option");
      pick.dataset.ally = name; pick.dataset.faction = name;
      options.append(pick);
    }
    top.append(options);
  }
  // filtri: costo e ricerca
  const filters = element("div", undefined, "db-filters");
  const costs = element("div", undefined, "db-costs");
  for (let n = 0; n <= 7; n++) {
    const b = button(n === 7 ? "7+" : String(n), () => { buildCost = buildCost === n ? null : n; renderDeckEditor(); }, "db-cost");
    b.setAttribute("aria-pressed", buildCost === n);
    b.setAttribute("aria-label", t("Costo {n}", { n: n === 7 ? "7+" : n }));
    costs.append(b);
  }
  const search = element("input", undefined, "db-search");
  search.type = "search"; search.placeholder = t("Cerca una carta"); search.value = buildQuery;
  search.setAttribute("aria-label", t("Cerca una carta"));
  search.oninput = () => { buildQuery = search.value; renderDeckEditor("", "db-search"); };
  search.id = "db-search";
  filters.append(costs, search);
  // collezione della fazione scelta
  const grid = element("div", undefined, "db-grid");
  const q = buildQuery.trim().toLowerCase();
  const shown = cards.filter(c => c.faction === buildTab
    && (buildCost === null || (buildCost === 7 ? c.cost >= 7 : c.cost === buildCost))
    && (!q || `${c.name} ${t(c.name)} ${c.text ?? ""}`.toLowerCase().includes(q)))
    .sort((x, y) => x.cost - y.cost || x.name.localeCompare(y.name));
  for (const c of shown) {
    const count = draft.filter(id => id === c.id).length;
    const have = owned(c.id);
    const max = Math.min(copyLimit(c), have);
    const tile = button(undefined, () => buildAdd(c), `db-card${have ? "" : " not-owned"}${count >= max || draft.length >= deckSize ? " full" : ""}`);
    tile.id = `card-${c.id}`;
    tile.dataset.card = c.id;
    tile.setAttribute("aria-label", t("Aggiungi {card}", { card: c.name }));
    const art = illustrationFor(c.id);
    if (art?.circles) tile.append(cardFace(c, art, {}, { thumb: true }));
    else tile.append(drawCard(c, { art: "full" }));
    tile.append(element("span", have ? t("{n}/{max} nel mazzo", { n: count, max: Math.min(copyLimit(c), have) }) : t("Non posseduta"), `db-card-count${count ? " in" : ""}`));
    attachPeek(tile, c);
    grid.append(tile);
  }
  if (!shown.length) grid.append(element("p", "Nessuna carta con questi filtri.", "muted"));
  // lista del mazzo a destra
  const aside = element("aside", undefined, "db-deck");
  aside.setAttribute("aria-label", t("Il tuo mazzo"));
  const deckHead = element("button", undefined, "db-deck-head");
  deckHead.type = "button";
  deckHead.onclick = () => { deckListOpen = !deckListOpen; renderDeckEditor(); };
  const portrait = element("img"); portrait.src = heroArt(editing); portrait.alt = "";
  deckHead.append(portrait, element("strong", draftAlly ? `${t(editing)} + ${t(draftAlly)}` : t(editing)), element("small", heroFor(editing)?.name ?? ""));
  const list = element("ol", undefined, "db-list");
  const counts = new Map();
  for (const id of draft) counts.set(id, (counts.get(id) ?? 0) + 1);
  for (const [id, n] of [...counts].sort((x, y) => byId.get(x[0]).cost - byId.get(y[0]).cost || byId.get(x[0]).name.localeCompare(byId.get(y[0]).name))) {
    const c = byId.get(id);
    const row = element("li");
    const b = button(undefined, () => buildRemove(id), "db-row");
    b.id = `row-${id}`;
    b.dataset.card = id;
    b.dataset.rarity = c.rarity;
    b.dataset.faction = c.faction;
    b.setAttribute("aria-label", t("Togli {card}", { card: c.name }));
    const thumb = illustrationFor(id)?.thumb;
    if (thumb) b.style.setProperty("--row-art", `url("${thumb}")`);
    b.append(element("span", c.cost, "db-row-cost"), element("span", c.name, "db-row-name"), element("span", c.rarity === "Legendary" ? "★" : `×${n}`, "db-row-n"));
    row.append(b);
    list.append(row);
  }
  if (!draft.length) list.append(element("li", "Tocca le carte a sinistra per aggiungerle al mazzo.", "db-empty"));
  const foot = element("div", undefined, "db-deck-foot");
  const counter = element("strong", t("{n}/{max} carte", { n: draft.length, max: deckSize }), `db-counter${draft.length === deckSize ? " full" : ""}`);
  const meter = element("div", undefined, "deck-meter"); meter.append(element("i")); meter.firstChild.style.width = `${Math.min(100, draft.length / deckSize * 100)}%`;
  const report = analyzeDeck(draft);
  const curve = element("div", undefined, "curve db-curve");
  const peak = Math.max(1, ...report.curve);
  report.curve.forEach((n, i) => { const col = element("div", undefined, "curve-col"); const bar = element("span", undefined, "curve-bar"); bar.style.height = `${Math.round((n / peak) * 100)}%`; col.append(bar, element("small", curveLabels[i])); curve.append(col); });
  const done = button("Fine", () => {
    saveDraft();
    sound("reward");
    deckScreen = "list";
    renderDeckEditor();
    const ok = validDeck(editing, draft, draftAlly) && deckOwned(draft);
    showToast(ok ? t("Mazzo salvato: lo userai giocando con {name}.", { name: t(editing) }) : t("Mazzo salvato ma incompleto ({n}/{max}): finché non è completo il gioco usa quello predefinito.", { n: draft.length, max: deckSize }));
  }, "primary db-done");
  done.id = "deck-done";
  const tools = element("div", undefined, "db-tools");
  const make = button("✦ Crea per me", () => { draft = suggestDeck(editing, draftAlly, id => owned(id)); sound("reward"); buildMessage = t("Mazzo creato con le carte che possiedi ({n} carte). Controllalo e tocca Fine.", { n: draft.length }); renderDeckEditor(); }, "small");
  make.id = "make-deck";
  const clear = button("Svuota", () => { draft = []; buildMessage = ""; renderDeckEditor(); }, "small");
  clear.id = "clear-deck";
  tools.append(make, clear);
  foot.append(counter, meter, curve, tools, done);
  aside.append(deckHead, list, foot);
  const status = element("p", buildMessage, `db-message${buildMessage ? " on" : ""}`);
  status.setAttribute("role", "status");
  const main = element("div", undefined, "db-main");
  main.append(filters, status, grid);
  root.append(top, main, aside);
  panel.replaceChildren(root);
  if (focus === "db-search") { const el = get("db-search"); el?.focus(); el?.setSelectionRange?.(el.value.length, el.value.length); }
  else if (focus) get(focus)?.focus({ preventScroll: true });
}

function renderDeckEditor(message = "", focus) {
  if (message) buildMessage = message;
  const panel = get("deck-editor");
  panel.classList.toggle("building", deckScreen === "build");
  if (deckScreen === "pick") return renderDeckPick(panel);
  if (deckScreen === "build") return renderDeckBuild(panel, focus);
  return renderDeckList(panel);
}

// Elenco delle carte di un mazzo, con le copie, nella finestra delle carte.
function showDeck(faction, list, ally) {
  const body = element("div", undefined, "deck-view");
  body.append(element("h2", ally ? `${faction} + ${ally}` : faction));
  const report = analyzeDeck(list);
  body.append(element("p", t("{n} carte · {c} creature · costo medio {a}", { n: list.length, c: report.creatures, a: report.average.toFixed(1) }), "muted"));
  const grid = element("div", undefined, "deck-view-grid");
  const counts = new Map();
  for (const id of list) counts.set(id, (counts.get(id) ?? 0) + 1);
  for (const [id, n] of [...counts].sort((a, b) => byId.get(a[0]).cost - byId.get(b[0]).cost || a[0] - b[0])) {
    const c = byId.get(id);
    const art = illustrationFor(id);
    const cell = button(undefined, () => showCard(c), "deck-view-card");
    cell.setAttribute("aria-label", `${c.name} ×${n}`);
    if (art) cell.append(cardFace(c, art, {}, { thumb: true })); else cell.append(drawCard(c));
    cell.append(element("span", `×${n}`, "deck-view-count"));
    grid.append(cell);
  }
  body.append(grid, button("Chiudi", () => viewer.close(), "primary"));
  viewer.replaceChildren(body);
  viewer.showModal();
}

const sections = ["match", "story-nav", "quests-nav", "shop-nav", "library", "decks", "missions"];
function showSection(name) {
  updateWallet();
  if (name === "match") updateAdaptNote();
  document.body.classList.toggle("in-match", name === "match" && Boolean(game));
  playMusic(musicTheme());
  get("story").hidden = name !== "story-nav";
  get("modes-view").hidden = name !== "modes-view";
  get("profile-view").hidden = name !== "profile-view";
  if (name === "profile-view") renderProfile();
  get("quests").hidden = name !== "quests-nav";
  catalogue.hidden = name !== "library";
  get("negozio").hidden = name !== "shop-nav";
  if (name === "shop-nav") drawShop();
  get("tutorial").hidden = name !== "missions";
  get("deck-editor").hidden = name !== "decks";
  setup.hidden = name !== "match" || Boolean(game);
  table.hidden = name !== "match" || !game;
  for (const id of sections) get(id).setAttribute("aria-pressed", id === name);
  if (name === "story-nav") renderStory();
  if (name === "quests-nav") renderQuests();
  if (name === "library") drawCatalogue();
  if (name === "missions") renderTutorial(get("tutorial"));
  if (name === "decks") {
    if (!draft) loadDraft();
    renderDeckEditor();
  }
}

for (const id of sections) get(id).onclick = () => showSection(id);
get("tutorial").addEventListener("click", () => setTimeout(updateWallet));
filter.onchange = () => { collPage = 0; drawCatalogue(); };
form.onsubmit = event => {
  event.preventDefault();
  mode = form.elements.mode.value;
  level = form.elements.level.value;
  const names = [form.elements.first.value, form.elements.second.value];
  const env = form.elements.env.value;
  const heroes = [heroOption(chosenHero.first), heroOption(chosenHero.second)];
  startMatch(names, names.map((name, side) => side === 1 && mode === "cpu" ? null : playableDeck(name)), { heroes, ...(env === "auto" ? {} : { env }) });
};

let lastMatch = null;   // per la rivincita
let matchKind = null;   // null, "descent" (Discesa nel Velo) o "brawl" (Rissa della settimana)
function startMatch(names, decks, options = {}) {
  matchKind = options.kind ?? null;
  if (!matchKind) matchExtras = null;
  lastMatch = { names: [...names], decks, options: { ...options }, mode, level, chapter: storyChapter };
  replayRun++;
  replaying = false;
  lastTurnKey = null;
  // chi inizia si tira a sorte (chi gioca per secondo ha una carta in più e il Frammento di Essenza)
  const first = options.first ?? (navigator.webdriver ? (window.__vbFirst ?? 0) : Math.random() < .5 ? 0 : 1);   // nelle prove automatiche si sceglie
  game = createGame(names, Math.random, decks, { ...options, first, chooseDiscard: mode === "cpu" ? [true, false] : [true, true] });
  // ambientazione: scelta nella partita, altrimenti quella della fazione avversaria
  matchEnv = environmentFor(options.env) ?? environmentFor(heroFor(names[1])?.theme) ?? environmentFor(heroFor(names[0])?.theme);
  startAmbience(matchEnv);
  handover = false;
  selected = null;
  outcome = null;
  previous = new Map();
  replacements.clear();
  showSection("match");
  render();
  announceFirst(first);
  if (mode === "cpu" && game.active === 1) timer = setTimeout(playComputer, 1500 * speed());
}

// Lancio della moneta a inizio partita: chi comincia e cosa riceve l'altro.
function announceFirst(first) {
  const splash = element("div", undefined, `turn-splash coin ${first === 0 || mode !== "cpu" ? "mine" : "enemy"}`);
  splash.setAttribute("aria-hidden", "true");
  const text = mode === "cpu" ? (first === 0 ? "Inizi tu" : "Inizia l’avversario") : t("Inizia {name}", { name: game.players[first].name });
  const note = mode === "cpu"
    ? (first === 0 ? "L’avversario avrà una carta in più e il Frammento di Essenza." : "Avrai una carta in più e il Frammento di Essenza.")
    : t("{name} avrà una carta in più e il Frammento di Essenza.", { name: game.players[1 - first].name });
  splash.append(element("strong", text), element("small", note));
  document.body.append(splash);
  sound("turn");
  setTimeout(() => splash.remove(), 1900 * speed());
}

// Rivincita: stessi eroi, mazzi e regole (in Storia, lo stesso capitolo).
function rematch() {
  if (!lastMatch) return reset();
  if (lastMatch.chapter !== null) return playChapter(lastMatch.chapter);
  mode = lastMatch.mode; level = lastMatch.level;
  startMatch(lastMatch.names, lastMatch.decks, lastMatch.options);
}

function reset() {
  clearTimeout(timer);
  replayRun++;
  replaying = false;
  lastTurnKey = null;
  document.body.classList.remove("in-match");
  stopAmbience();
  hidePeek();
  const fromStory = storyChapter !== null;
  const fromMode = matchKind;
  // lasciare a metà una partita della Discesa conta come sconfitta
  if (matchKind === "descent" && game && game.phase !== "finished") recordDescent(false);
  game = null;
  storyChapter = null;
  matchKind = null;
  if (fromMode) return openModes(fromMode);
  showSection(fromStory ? "story-nav" : "match");
}

// Ricompense di fine partita: solo contro il computer (anche in Storia), una volta per partita.
function settleOutcome() {
  if (outcome || game.phase !== "finished") return;
  outcome = { lines: [] };
  if (mode !== "cpu") {
    sound("win");
    return;
  }
  const won = game.winner === 0;
  sound(won ? "win" : "lose");
  const shards = rewardMatch(won, level);
  outcome.lines.push(`+${t("{n} Schegge", { n: shards })}`);
  if (game.winner !== "draw") adaptOpponent(level, won, game.players[0].life, game.players[1].life);
  const event = { won, level, faction: game.players[0].name, hero: heroFor(game.players[0])?.id ?? null, kind: storyChapter !== null ? "story" : matchKind ?? "normal", turns: game.stats[0].turns, stats: game.stats[0] };
  if (storyChapter !== null && won) {
    const chapter = chapters[storyChapter];
    const granted = completeChapter(storyChapter);
    event.chapterCleared = true;
    outcome.story = chapter.outro;
    if (granted?.chapter) outcome.lines.push(t("Premio del capitolo: {reward}", { reward: rewardText(granted.chapter) }));
    if (granted?.hero) outcome.lines.push(t("Nuovo eroe sbloccato: {hero}. Sceglilo prima della partita!", { hero: heroWithId(granted.hero).name }));
    if (granted?.actTwo) outcome.lines.push(t("Premio dell’Atto II: {reward} e il titolo {title}", { reward: rewardText(granted.actTwo), title: t(titles[actTwoReward.title].name) }));
    if (granted?.final) outcome.lines.push(t("Premio finale della Storia: {reward} e il titolo {title}", { reward: rewardText(granted.final), title: t(titles[finalReward.title].name) }));
  }
  Object.assign(event, matchExtras?.(won) ?? {});   // Discesa nel Velo e Rissa aggiungono i loro dati
  const levelBefore = trackState().level;
  recordEvent(event);
  recordAchievements(event);
  // 7 dicembre: l'esperienza guadagnata per il Percorso si vede a fine partita
  outcome.lines.push(t("+{n} XP Percorso", { n: won ? xpFor.win : xpFor.loss }));
  const levelNow = trackState().level;
  if (levelNow > levelBefore) outcome.lines.push(t("Percorso ricompense: livello {n} raggiunto, riscatta il premio in Missioni!", { n: levelNow }));
  updateWallet();
}
let matchExtras = null;

function rewardText(reward) {
  return [reward.shards ? t("{n} Schegge", { n: reward.shards }) : "", reward.packs ? t(reward.packs === 1 ? "{n} busta" : "{n} buste", { n: reward.packs }) : ""].filter(Boolean).join(t(" e "));
}

function afterTurn() {
  selected = null;
  replacements.clear();
  handover = mode === "local" && game.phase !== "finished";
  render();
  if (mode === "cpu" && game.active === 1 && game.phase !== "finished") {
    // prima si vedono gli effetti di fine turno, poi il computer comincia
    const run = replayRun;
    timer = setTimeout(async () => { await fxIdle(); if (run === replayRun && game?.active === 1) playComputer(); }, (game.phase === "mulligan" ? 300 : 900) * speed());
  }
}

// Il computer gioca tutto il turno su una copia, registrando ogni mossa; poi le mosse
// vengono mostrate una alla volta con le loro animazioni.
const snapshot = g => ({ ...structuredClone({ ...g, random: undefined }), random: g.random });
async function playComputer() {
  const run = ++replayRun;
  const real = game;
  const frames = [];
  runComputer(real, level, action => frames.push({ state: snapshot(real), action }), opponentSkill(level));
  if (!frames.length || real.phase === "mulligan") { render(); return; }
  replaying = true;
  try {
    // 5 dicembre: il computer «pensa» prima di muovere, più a lungo se ha più scelte e al livello Difficile
    const ponder = Math.min(2600, 900 + 220 * frames.length + 120 * (real.players[1].hand?.length ?? 0)) * (level === "Difficile" ? 1.2 : 1);
    await think(ponder * (0.85 + Math.random() * 0.3));
    if (run !== replayRun) return;
    for (const [i, frame] of frames.entries()) {
      if (i > 0 && frame.action.kind === "play") { await think(350 + Math.random() * 450); if (run !== replayRun) return; }
      await showAction(frame.action, frame.state);
      if (run !== replayRun) return;
      game = frame.state;
      render();
      await wait(frame.action.kind === "play" ? 650 : 450);
      await fxIdle();
      if (run !== replayRun) return;
    }
  } finally {
    replaying = false;
  }
  if (run !== replayRun) return;
  game = real;
  render();
}

// Fumetto «sta pensando…» accanto al ritratto dell'avversario
async function think(ms) {
  const host = document.querySelector('.hero-portrait[data-side="1"]');
  let bubble = null;
  if (host) {
    bubble = element("span", undefined, "thinking");
    bubble.setAttribute("aria-label", t("L’avversario sta pensando…"));
    bubble.append(element("i"), element("i"), element("i"));
    host.append(bubble);
  }
  try { await wait(ms); } finally { bubble?.remove(); }
}

async function showAction(action, after) {
  if (action.kind === "play") {
    cardSound(byId.get(action.card), "enter");
    if (isPact(byId.get(action.card))) popSymbols(document.querySelector(`.hero-portrait[data-side="${action.side}"]`), ["pact"]);
    const played = byId.get(action.card);
    if (played?.type === "Segreto") await castPreview(played, "L’avversario prepara un Segreto", 1000, true);
    else if (played?.rarity === "Legendary") await legendaryEntrance(played, action.side);
    else await castPreview(played, "L’avversario gioca", 1100);
  } else if (action.kind === "attack") {
    if (after && action.target?.uid == null && after.phase === "finished" && after.winner === action.side) {
      await finishingBlow(action.side, action.uid, action.target, Math.max(0, game.players[action.target.side].life - after.players[action.target.side].life));
    } else await lunge(action.side, action.uid, action.target);
  } else if (action.kind === "power") {
    sound("power");
    document.querySelector(".hero-strip.enemy .hero-power")?.classList.add("flash");
    await wait(550);
  }
}

// ---------- Fase 6: freccia di mira tratteggiata (incantesimi, potere, attacchi) ----------
// Parte dalla carta, dal potere o dalla creatura scelti e segue il dito; sopra un bersaglio valido
// diventa rossa e mostra un mirino. Con il tocco semplice (senza trascinare) punta al centro del campo nemico.
const aim = { svg: null, from: null, to: null, snap: null, moved: false };
function aimLayer() {
  if (aim.svg) return aim.svg;
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("class", "aim-layer");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = '<defs><filter id="aim-glow" filterUnits="userSpaceOnUse" x="-100" y="-100" width="5000" height="5000"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>'
    + '<path class="aim-line" filter="url(#aim-glow)"/><path class="aim-head" filter="url(#aim-glow)"/><circle class="aim-ring" r="0"/><circle class="aim-ring inner" r="0"/>';
  document.body.append(svg);
  aim.svg = svg;
  return svg;
}
function drawAim() {
  if (!aim.from || !aim.to) return;
  const svg = aimLayer();
  svg.classList.add("on");
  svg.classList.toggle("locked", Boolean(aim.snap));
  const { x: x1, y: y1 } = aim.from;
  let { x: x2, y: y2 } = aim.to;
  if (aim.snap) { const r = aim.snap.getBoundingClientRect(); x2 = r.left + r.width / 2; y2 = r.top + r.height / 2; }
  // curva: il punto di controllo sta sopra la metà, spostato di lato come un arco
  const mx = (x1 + x2) / 2 + (x2 - x1) * 0.15, my = Math.min(y1, y2) - Math.abs(x2 - x1) * 0.12 - 30;
  const ang = Math.atan2(y2 - my, x2 - mx);
  const back = 20;   // la linea finisce sotto la punta
  const ex = x2 - Math.cos(ang) * back, ey = y2 - Math.sin(ang) * back;
  svg.querySelector(".aim-line").setAttribute("d", `M${x1},${y1} Q${mx},${my} ${ex},${ey}`);
  const w = 16, l = 30;
  const p = (a, d) => `${x2 - Math.cos(ang + a) * d},${y2 - Math.sin(ang + a) * d}`;
  svg.querySelector(".aim-head").setAttribute("d", `M${x2},${y2} L${p(0.5, l)} L${p(0, l * 0.62)} L${p(-0.5, l)} Z`);
  const rings = svg.querySelectorAll(".aim-ring");
  const size = aim.snap ? Math.max(aim.snap.getBoundingClientRect().width, aim.snap.getBoundingClientRect().height) / 2 + 6 : 0;
  rings.forEach((c, i) => { c.setAttribute("cx", x2); c.setAttribute("cy", y2); c.setAttribute("r", i ? size * 0.55 : size); });
  void w;
}
function hideAim() { aim.from = aim.to = aim.snap = null; aim.svg?.classList.remove("on", "locked"); }
function aimFromElement(el) {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height * 0.3 };
}
// bersaglio valido sotto il dito (se c'è)
function aimSnapAt(x, y, valid) {
  const hit = document.elementFromPoint(x, y)?.closest(".token[data-side], .hero-portrait[data-side]");
  if (!hit) return null;
  const side = Number(hit.dataset.side), uid = hit.dataset.uid !== undefined ? Number(hit.dataset.uid) : null;
  return valid(side, uid) ? hit : null;
}
// dopo ogni disegno del tavolo: la freccia segue la scelta in corso
function syncAim() {
  if (!game || busy || !selected || game.phase !== "play" || !selectedTargets().length) { hideAim(); return; }
  let source = null;
  if (selected.kind === "play") source = document.querySelector(".hand-card[aria-pressed=\"true\"]");
  else if (selected.kind === "power") source = document.querySelector(".hero-strip.mine .hero-power") ?? document.querySelector(".hero-power.ready");
  else if (selected.kind === "attack") source = document.querySelector(".token.attacking");
  if (!source) { hideAim(); return; }
  aim.from = aimFromElement(source);
  if (!aim.moved || !aim.to) {
    // tocco semplice: la freccia indica il primo bersaglio valido (preferendo quelli nemici)
    const list = selectedTargets().sort((a, b) => (b.side !== game.active) - (a.side !== game.active));
    const first = list[0];
    const el = first && document.querySelector(first.uid === null ? `.hero-portrait[data-side="${first.side}"]` : `.token[data-side="${first.side}"][data-uid="${first.uid}"]`);
    const r = el?.getBoundingClientRect();
    aim.to = r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: aim.from.x, y: aim.from.y - 200 };
    aim.snap = el ?? null;
  } else aim.snap = aimSnapAt(aim.to.x, aim.to.y, available);
  drawAim();
}
document.addEventListener("pointermove", e => {
  if (!aim.from || document.body.classList.contains("dragging-card")) return;
  aim.moved = true;
  aim.to = { x: e.clientX, y: e.clientY };
  aim.snap = aimSnapAt(e.clientX, e.clientY, available);
  drawAim();
}, { passive: true });
window.addEventListener("resize", () => { if (aim.from) syncAim(); });

// Mentre si sceglie il bersaglio: cosa farà la carta o il potere (prima diceva solo «Scegli un bersaglio»)
function targetHint() {
  if (selected?.kind === "play") {
    const c = byId.get(game.players[game.active].hand[selected.index]);
    if (c) return `${c.name}: ${t(c.text)} · ${t("scegli il bersaglio")}`;
  }
  if (selected?.kind === "power") {
    const power = currentPower(game.players[game.active]);
    if (power) return `${t(power.name)}: ${t(power.evolved ? power.evolvedText ?? power.text : power.text)} · ${t("scegli il bersaglio")}`;
  }
  return t("Scegli un bersaglio");
}

function selectedTargets() {
  if (selected?.kind === "play") return playTargets(game, game.players[game.active].hand[selected.index]);
  if (selected?.kind === "attack") {
    // bersagli raggiungibili da almeno una delle creature scelte
    const all = selected.uids.flatMap(uid => attackTargets(game, uid));
    return all.filter((t, i) => all.findIndex(o => o.side === t.side && o.uid === t.uid) === i);
  }
  if (selected?.kind === "power") return powerTargets(game);
  return [];
}

function available(side, uid) {
  return selectedTargets().some(target => target.side === side && target.uid === uid);
}

let busy = false;
async function target(side, uid) {
  if (busy || !available(side, uid)) return;
  const choice = { side, uid };
  const action = selected;
  selected = null;
  busy = true;
  render(); // tavolo bloccato finché l'azione non è finita
  try {
    if (action.kind === "play") {
      const c = byId.get(game.players[game.active].hand[action.index]);
      if (play(game, action.index, choice)) playedFx(c);
    } else if (action.kind === "power") {
      if (useHeroPower(game, choice)) sound("power");
    } else {
      // le creature scelte attaccano una dopo l'altra finché il bersaglio è in piedi
      for (const uid of action.uids) {
        const stillThere = choice.uid === null || game.players[choice.side].board.some(u => u.uid === choice.uid);
        if (!stillThere || game.phase !== "play") break;
        if (!attackTargets(game, uid).some(t => t.side === choice.side && t.uid === choice.uid)) continue;
        if (choice.uid === null) {
          // contro l'eroe l'attacco si risolve prima: se vince la partita parte il colpo finale
          const side = game.active, lifeBefore = game.players[choice.side].life;
          attack(game, uid, choice);
          if (game.phase === "finished" && game.winner === side) await finishingBlow(side, uid, choice, lifeBefore - game.players[choice.side].life);
          else await lunge(side, uid, choice);
        } else {
          await lunge(game.active, uid, choice);
          attack(game, uid, choice);
        }
        if (action.uids.length > 1) { render(); await wait(180); }
      }
    }
  } finally {
    busy = false;
  }
  render();
}

function chooseCard(index) {
  if (busy) return;
  const id = game.players[game.active].hand[index];
  if (playTargets(game, id).length) { selected = { kind: "play", index }; sound("select"); }
  else {
    const c = byId.get(id);
    if (play(game, index)) playedFx(c);
    selected = null;
  }
  render();
}

function playedFx(c) {
  if (isPact(c)) popSymbols(document.querySelector(`.hero-portrait[data-side="${game.active}"]`), ["pact"]);
  sound("mana");
  cardSound(c, "enter");
  if (c.rarity === "Legendary") legendaryEntrance(c, game.active);
  else if (c.type !== "Creatura") { sound("cast"); castPreview(c, "Hai giocato", 800); }
}

// ---------- Effetti ----------
// Carta grande al centro dello schermo (incantesimi, artefatti, mosse dell'avversario).
function castPreview(c, label, ms, hidden = false) {
  const layer = element("div", undefined, "cast-preview");
  layer.setAttribute("aria-hidden", "true");
  layer.append(element("small", label));  // label già tradotta da element()
  const art = illustrationFor(c.id);
  if (hidden) { const img = element("img", undefined, "back"); img.src = cardBackSrc(); img.alt = ""; layer.append(img); }
  else if (art) layer.append(cardFace(c, art, {}, { className: "cast-face" }));
  else layer.append(drawCard(c));
  if (!hidden && c.type !== "Creatura" && voiceOf(c.id)) layer.append(element("q", voiceOf(c.id), "cast-voice"));
  document.body.append(layer);
  return wait(ms).then(() => { layer.classList.add("leaving"); return wait(250); }).then(() => layer.remove());
}

// Impatto dell'attacco, diverso per fazione: sigillo d'oro (Corte), scariche al neon (Patto Neon),
// raggi di luce (Senza Santi), artigli (Sottocittà).
function impactFx(target, faction) {
  if (!target || document.body.classList.contains("energy-save")) return;
  const theme = heroFor(faction)?.theme ?? "plain";
  const r = target.getBoundingClientRect();
  const fx = element("div", undefined, `impact impact-${theme}`);
  fx.setAttribute("aria-hidden", "true");
  Object.assign(fx.style, { left: `${r.left + r.width / 2}px`, top: `${r.top + r.height / 2}px` });
  if (theme === "neon") fx.innerHTML = `<svg viewBox="-50 -50 100 100"><polyline points="-44,-10 -20,-4 -26,8 0,2 -4,16 30,6"/><polyline points="40,-30 18,-12 26,-2 4,10 12,24"/><polyline points="-30,34 -8,14 -2,26 16,8"/></svg>`;
  else if (theme === "undercity") fx.innerHTML = `<i></i><i></i><i></i>`;
  else if (theme === "saints") fx.innerHTML = `<b></b>`;
  else if (theme === "hollow") fx.innerHTML = `<b></b><span>✠</span>`;
  else if (theme === "venice") fx.innerHTML = `<b></b>`;
  else fx.innerHTML = `<b></b>`;
  document.body.append(fx);
  setTimeout(() => fx.remove(), 700 * speed());
}

// Entrata delle carte Leggendarie: lo schermo si scurisce, esplode la luce della fazione e la carta entra in grande con la sua battuta.
function legendaryEntrance(c, side) {
  const theme = heroFor(c.faction)?.theme ?? "hollow";
  const art = illustrationFor(c.id);
  const layer = element("div", undefined, `legend-entrance legend-${theme}${side === 0 || mode !== "cpu" ? "" : " foe"}`);
  layer.setAttribute("aria-hidden", "true");
  layer.append(element("div", undefined, "legend-burst"));
  layer.append(element("small", side === 0 || mode !== "cpu" ? "Leggendaria" : "Leggendaria dell’avversario", "legend-label"));
  if (art) layer.append(cardFace(c, art, {}, { className: "legend-card" })); else layer.append(drawCard(c));
  if (voiceOf(c.id)) layer.append(element("q", voiceOf(c.id), "legend-voice"));
  document.body.append(layer);
  sound("reward"); buzz(120, "heavy");
  const quick = document.body.classList.contains("energy-save");
  const close = () => { if (!layer.isConnected) return; layer.classList.add("leaving"); setTimeout(() => layer.remove(), 300); };
  layer.addEventListener("click", close);
  return wait(quick ? 900 : 2100).then(close).then(() => wait(300));
}

// L'attaccante scatta verso il bersaglio e torna indietro.
async function lunge(side, uid, targetChoice) {
  const from = document.querySelector(`.token[data-side="${side}"][data-uid="${uid}"]`);
  const to = targetChoice?.uid == null
    ? document.querySelector(`.hero-portrait[data-side="${targetChoice?.side}"]`)
    : document.querySelector(`.token[data-side="${targetChoice.side}"][data-uid="${targetChoice.uid}"]`);
  const attacker = game.players[side]?.board.find(u => u.uid === uid);
  if (attacker?.card) cardSound(byId.get(attacker.card), "attack"); else sound("attack");
  if (!from || !to || !from.animate) { await wait(200); return; }
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  const dx = (b.left + b.width / 2 - (a.left + a.width / 2)) * 0.82;
  const dy = (b.top + b.height / 2 - (a.top + a.height / 2)) * 0.82;
  from.style.zIndex = 20;
  // Fase 5: carica all'indietro, scatto con scia, rinculo del bersaglio e, per i colpi forti, tremore dello schermo
  const power = attacker ? stats(game, side, attacker).attack : 1;
  const back = `translate(${-dx * 0.12}px, ${-dy * 0.12}px) scale(1.05) rotate(${dx > 0 ? -4 : 4}deg)`;
  const hitPos = `translate(${dx}px, ${dy}px) scale(1.14) rotate(${dx > 0 ? 3 : -3}deg)`;
  from.classList.add("lunging");
  await from.animate([{ transform: "none" }, { transform: back }], { duration: 140 * speed(), easing: "ease-out", fill: "forwards" }).finished;
  const go = from.animate([{ transform: back }, { transform: hitPos }], { duration: 190 * speed(), easing: "cubic-bezier(.6,0,.9,.4)", fill: "forwards" });
  await go.finished;
  if (targetChoice?.uid == null) sound("hit"); // le creature colpite hanno il loro suono (vedi track)
  impactFx(to, attacker?.card ? byId.get(attacker.card)?.faction : null);
  buzz(25, targetChoice?.uid == null && targetChoice?.side === 0 && mode === "cpu" ? "heavy" : "medium");
  const push = Math.min(14, 4 + power * 1.5);
  const ux = dx / (Math.hypot(dx, dy) || 1), uy = dy / (Math.hypot(dx, dy) || 1);
  to.animate([{ transform: "none" }, { transform: `translate(${ux * push}px, ${uy * push}px) rotate(${ux * 4}deg)`, filter: "brightness(1.8)" },
    { transform: `translate(${-ux * 3}px, ${-uy * 3}px)` }, { transform: "none" }], { duration: 300 * speed(), easing: "ease-out" });
  if (power >= 5 && !document.body.classList.contains("energy-save")) {
    const arena = document.querySelector(".arena");
    arena?.animate([{ transform: "none" }, { transform: "translate(-4px, 3px)" }, { transform: "translate(4px, -2px)" }, { transform: "translate(-2px, 1px)" }, { transform: "none" }], { duration: 260 * speed() });
  }
  await from.animate([{ transform: hitPos }, { transform: "none" }], { duration: 220 * speed(), easing: "ease-out", fill: "forwards" }).finished;
  from.classList.remove("lunging");
}

// Colpo finale (0.1.72): quando un attacco vince la partita il tempo rallenta, la creatura carica
// con una scia del colore della fazione, poi lampo, onde, crepe sul ritratto, danno gigante,
// schermo che trema e titolo VITTORIA / SCONFITTA prima della schermata di fine partita.
async function finishingBlow(side, uid, targetChoice, damage) {
  const from = document.querySelector(`.token[data-side="${side}"][data-uid="${uid}"]`);
  const to = document.querySelector(`.hero-portrait[data-side="${targetChoice.side}"]`);
  if (!to) return lunge(side, uid, targetChoice);
  const attacker = game.players[side]?.board.find(u => u.uid === uid);
  const theme = heroFor(attacker?.card ? byId.get(attacker.card)?.faction : null)?.theme ?? "hollow";
  const mine = mode !== "cpu" || side === 0;
  const label = mode === "cpu" ? (side === 0 ? t("VITTORIA") : t("SCONFITTA")) : t("{name} VINCE", { name: game.players[side].name });
  const lite = document.body.classList.contains("energy-save") || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const k = speed();
  const [hx, hy] = (r => [r.left + r.width / 2, r.top + r.height / 2])(to.getBoundingClientRect());
  const layer = element("div", undefined, `finale finale-${theme}${mine ? "" : " foe"}`);
  layer.setAttribute("aria-hidden", "true");
  layer.style.setProperty("--x", `${hx}px`);
  layer.style.setProperty("--y", `${hy}px`);
  const veil = element("div", undefined, "finale-veil");
  layer.append(veil);
  document.body.append(layer);
  const parts = [];
  const add = (cls, style = {}, html = "") => { const el = element("div", undefined, cls); Object.assign(el.style, style); if (html) el.innerHTML = html; layer.append(el); parts.push(el); return el; };
  const arena = document.querySelector(".arena");
  let ghost = null;
  try {
    requestAnimationFrame(() => veil.classList.add("on"));
    if (!lite && from && from.animate) {
      // 1. il tempo rallenta e il tavolo si avvicina; 2. la creatura si stacca e carica
      const a = from.getBoundingClientRect();
      const [ax, ay] = [a.left + a.width / 2, a.top + a.height / 2];
      arena?.animate([{ transform: "none" }, { transform: "scale(1.06)" }], { duration: 900 * k, easing: "cubic-bezier(.2,.7,.2,1)", fill: "forwards" })
        .ready?.then(() => { if (arena) arena.style.transformOrigin = `${(ax + hx) / 2}px ${(ay + hy) / 2}px`; });
      ghost = from.cloneNode(true);
      ghost.classList.add("finale-ghost");
      Object.assign(ghost.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px` });
      layer.append(ghost);
      from.style.visibility = "hidden";
      if (attacker?.card) cardSound(byId.get(attacker.card), "attack");
      await ghost.animate([{ transform: "none" }, { transform: "scale(1.25) rotate(-4deg)" }], { duration: 520 * k, easing: "ease-out", fill: "forwards" }).finished;
      const dx = hx - ax, dy = hy - ay;
      const trail = add("finale-trail", { left: `${ax}px`, top: `${ay - 5}px`, width: `${Math.hypot(dx, dy)}px` });
      const ang = Math.atan2(dy, dx) * 180 / Math.PI;
      sound("finaleCharge");
      trail.animate([{ opacity: 0, transform: `rotate(${ang}deg) scaleX(0)` }, { opacity: 1, transform: `rotate(${ang}deg) scaleX(1)` }], { duration: 900 * k, easing: "cubic-bezier(.7,0,.9,.4)", fill: "forwards" });
      await ghost.animate([{ transform: "scale(1.25) rotate(-4deg)" }, { transform: `translate(${dx * .85}px, ${dy * .85}px) scale(1.15) rotate(3deg)` }], { duration: 900 * k, easing: "cubic-bezier(.7,0,.9,.4)", fill: "forwards" }).finished;
      ghost.animate([{ transform: `translate(${dx * .85}px, ${dy * .85}px) scale(1.15)` }, { transform: `translate(${dx * .5}px, ${dy * .5}px) scale(1)`, opacity: 0 }], { duration: 600 * k, easing: "ease-out", fill: "forwards" });
    } else await wait(350 * k);
    // 3. impatto
    sound("finaleHit");
    buzz(220, "heavy");
    add("finale-flash");
    if (!lite) {
      add("finale-ring");
      setTimeout(() => add("finale-ring"), 120 * k);
      add("finale-crack", { left: `${hx}px`, top: `${hy}px` }, `<svg viewBox="-100 -100 200 200"><path d="M0 0 L-30 -22 L-48 -60 M-30 -22 L-70 -18"/><path d="M0 0 L34 -14 L62 -44 M34 -14 L80 6"/><path d="M0 0 L8 36 L-10 70 M8 36 L40 62"/><path d="M0 0 L-38 20 L-74 34"/></svg>`);
      if (damage > 0) add("finale-damage", { left: `${hx}px`, top: `${Math.max(hy + 70, innerHeight * .32)}px` }).textContent = `−${damage}`;
      document.body.classList.add("finale-shake");
      setTimeout(() => document.body.classList.remove("finale-shake"), 560);
    }
    await wait(700 * k);
    ghost?.remove();
    // 4. titolo
    add("finale-title", {}, "<i></i><b></b>").querySelector("b").textContent = label;
    await wait(1700 * k);
  } finally {
    if (from) from.style.visibility = "";
    arena?.getAnimations().forEach(an => an.cancel());
    if (arena) arena.style.transformOrigin = "";
    document.body.classList.remove("finale-shake");
    layer.classList.add("gone");
    setTimeout(() => layer.remove(), 450);
  }
}

// Tenere premuto: anteprima ingrandita della carta con le regole del catalogo.
const peekLayer = element("div", undefined, "peek-layer");
peekLayer.hidden = true;
peekLayer.setAttribute("role", "dialog");
peekLayer.setAttribute("aria-label", t("Anteprima della carta"));
document.body.append(peekLayer);
function showPeek(c, current) {
  const art = illustrationFor(c.id);
  const box = element("div", undefined, "peek-card");
  const statsNow = current && current.attack !== undefined ? current : null;
  if (art) box.append(cardFace(c, art, statsNow ? { attack: statsNow.attack, health: statsNow.health, cost: statsNow.cost } : {}, { className: "peek-face" }));
  else box.append(drawCard(c));
  const rulesBox = element("div", undefined, "peek-rules");
  rulesBox.append(element("strong", c.name, "peek-name"));
  const cost = isPact(c) ? t("{n} punti vita (Patto)", { n: c.cost }) : t("{n} Essenza", { n: c.cost });
  rulesBox.append(element("span", `${typeLine(c)} · ${cost}`, "peek-meta"));
  if (c.type === "Creatura") rulesBox.append(element("span", statsNow ? t("Ora: Attacco {a} · Difesa {d}", { a: current.attack, d: current.health }) : t("Attacco {a} · Difesa {d}", { a: c.attack, d: c.health }), "peek-meta"));
  rulesBox.append(element("h4", "Abilità"), element("p", c.text || "Nessun effetto.", "peek-text"));
  // schede delle parole chiave, come nei giochi di carte
  const notes = element("div", undefined, "peek-notes");
  for (const [word, text] of Object.entries(glossary)) {
    if (!(c.text ?? "").includes(word)) continue;
    const kw = keywordOf(c);
    const sym = { Provocazione: kw.taunt && "shield", Rapidità: kw.rush && "bolt", Velato: kw.veiled && "veil", Furia: kw.fury && "fury", Patto: "drop", Lascito: "skull", "Urlo di battaglia": "horn", Rubavita: "heart", Scambio: "cards" }[word];
    const note = element("div", undefined, "peek-note");
    const head = element("b"); if (sym) head.append(icon(sym)); head.append(document.createTextNode(t(word)));
    note.append(head, element("span", text));
    notes.append(note);
  }
  if (typeNotes[c.type]) {
    const note = element("div", undefined, "peek-note type");
    note.append(element("b", c.type), element("span", typeNotes[c.type]));
    notes.append(note);
  }
  rulesBox.append(notes);
  // Scambio: dalla mano si può rimettere la carta nel mazzo per 1 Essenza
  if (current?.tradeIndex !== undefined) {
    const trade = button(t("Scambia (1 Essenza)"), () => {
      if (tradeCard(game, current.tradeIndex)) { sound("play"); hidePeek(); render(); }
    }, "primary peek-trade");
    trade.disabled = !canTrade(game, current.tradeIndex);
    rulesBox.append(trade);
  }
  box.append(rulesBox, element("small", "Tocca lo schermo per chiudere", "peek-hint"));
  peekLayer.replaceChildren(box);
  peekLayer.hidden = false;
}
function hidePeek() { peekLayer.hidden = true; peekLayer.dataset.open = ""; }
// Resta aperta dopo aver alzato il dito: si chiude con un nuovo tocco in qualunque punto.
peekLayer.addEventListener("pointerdown", e => {
  if (peekLayer.dataset.open !== "ready" || e.target.closest?.(".peek-trade")) return;
  e.preventDefault();
  e.stopPropagation();
  hidePeek();
});
peekLayer.addEventListener("click", e => { if (e.target.closest?.(".peek-trade")) return; e.preventDefault(); e.stopPropagation(); });
function attachPeek(el, c, current) {
  let timerId = null, shown = false, x = 0, y = 0;
  el.addEventListener("pointerdown", e => {
    shown = false; x = e.clientX; y = e.clientY;
    timerId = setTimeout(() => {
      shown = true;
      showPeek(c, current);
      peekLayer.dataset.open = "holding";
      buzz(15, "light");
    }, 420);
  });
  el.addEventListener("pointermove", e => { if (!shown && Math.hypot(e.clientX - x, e.clientY - y) > 14) clearTimeout(timerId); });
  // dito alzato (o gesto annullato dal sistema): l'anteprima resta e da ora un tocco la chiude
  const release = () => {
    clearTimeout(timerId);
    if (shown && peekLayer.dataset.open === "holding") setTimeout(() => { peekLayer.dataset.open = "ready"; }, 60);
  };
  for (const ev of ["pointerup", "pointercancel", "pointerleave"]) el.addEventListener(ev, release);
  el.addEventListener("click", e => { if (shown) { e.stopImmediatePropagation(); e.preventDefault(); shown = false; } }, true);
  el.addEventListener("contextmenu", e => e.preventDefault());
}

// Trascinare una carta dalla mano al tavolo. Verso l'alto parte il trascinamento (in orizzontale la mano
// continua a scorrere). Rilasciata sul tavolo la carta si gioca; quelle con un bersaglio si rilasciano
// sul bersaglio (creatura o eroe), altrimenti si apre la scelta del bersaglio. Rilasciata sulla mano, si annulla.
function attachDrag(el, index, c) {
  let start = null, ghost = null, dragged = false, targets = [], lastHover = null;
  const handTop = () => (document.querySelector(".hand")?.getBoundingClientRect().top ?? window.innerHeight) - 8;
  const targetAt = (x, y) => {
    const hit = document.elementFromPoint(x, y)?.closest(".token[data-side], .hero-portrait[data-side]");
    if (!hit) return null;
    const choice = { side: Number(hit.dataset.side), uid: hit.dataset.uid !== undefined ? Number(hit.dataset.uid) : null };
    return targets.some(t => t.side === choice.side && t.uid === choice.uid) ? { choice, hit } : null;
  };
  const cleanup = () => {
    if (ghost && targets.length) hideAim();
    ghost?.remove(); ghost = null; start = null;
    document.body.classList.remove("dragging-card");
    document.querySelectorAll(".drop-target, .drop-hover, .drop-zone").forEach(n => n.classList.remove("drop-target", "drop-hover", "drop-zone"));
    el.classList.remove("drag-source");
  };
  el.style.touchAction = "pan-x";
  el.addEventListener("dragstart", e => e.preventDefault());   // niente trascinamento nativo dell'immagine
  el.querySelectorAll("img").forEach(img => { img.draggable = false; });
  el.addEventListener("pointerdown", e => {
    if (busy || e.button > 0) return;
    start = { x: e.clientX, y: e.clientY, id: e.pointerId };
    dragged = false;
  });
  el.addEventListener("pointermove", e => {
    if (!start || e.pointerId !== start.id) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (!ghost) {
      if (dy > -16 || Math.abs(dy) < Math.abs(dx)) return;   // solo verso l'alto
      dragged = true;
      try { el.setPointerCapture(e.pointerId); } catch { /* non disponibile */ }
      const rect = el.getBoundingClientRect();
      ghost = el.cloneNode(true);
      ghost.classList.add("drag-ghost");
      Object.assign(ghost.style, { width: `${rect.width}px`, height: `${rect.height}px` });
      document.body.append(ghost);
      el.classList.add("drag-source");
      document.body.classList.add("dragging-card");
      targets = playTargets(game, game.players[game.active].hand[index]);
      if (targets.length) {
        for (const t of targets) {
          const sel = t.uid === null ? `.hero-portrait[data-side="${t.side}"]` : `.token[data-side="${t.side}"][data-uid="${t.uid}"]`;
          document.querySelector(sel)?.classList.add("drop-target");
        }
      } else document.querySelector(".board.mine")?.classList.add("drop-zone");
      sound("select");
    }
    const over = targets.length ? targetAt(e.clientX, e.clientY)?.hit ?? null : null;
    if (targets.length) {
      // incantesimo con bersaglio: la carta resta sopra la mano e parte la freccia tratteggiata
      const r = el.getBoundingClientRect();
      ghost.style.transform = `translate(${r.left + r.width / 2 - ghost.offsetWidth / 2}px, ${r.top - ghost.offsetHeight * .55}px) scale(1.15)`;
      aim.from = { x: r.left + r.width / 2, y: r.top - ghost.offsetHeight * .4 };
      aim.to = { x: e.clientX, y: e.clientY };
      aim.snap = over;
      drawAim();
    } else ghost.style.transform = `translate(${e.clientX - ghost.offsetWidth / 2}px, ${e.clientY - ghost.offsetHeight * .6}px) rotate(${Math.max(-8, Math.min(8, dx / 20))}deg) scale(1.15)`;
    if (over !== lastHover) { lastHover?.classList.remove("drop-hover"); over?.classList.add("drop-hover"); lastHover = over; }
    ghost.classList.toggle("will-play", e.clientY < handTop());
  });
  const finish = e => {
    if (!start) return;
    if (!ghost) { start = null; return; }
    const x = e.clientX, y = e.clientY;
    const hit = targets.length ? targetAt(x, y) : null;
    const above = y < handTop();
    cleanup();
    if (e.type === "pointercancel" || busy) return;
    if (hit) { selected = { kind: "play", index }; target(hit.choice.side, hit.choice.uid); }
    else if (above) chooseCard(index);
  };
  el.addEventListener("pointerup", finish);
  el.addEventListener("pointercancel", finish);
  // dopo un trascinamento il «clic» del dito alzato non deve rigiocare la carta
  el.addEventListener("click", e => { if (dragged) { e.stopImmediatePropagation(); e.preventDefault(); dragged = false; } }, true);
}

// ---------- Tavolo di gioco ----------
const keywordOf = c => ({
  taunt: /Provocazione/.test(c.text ?? ""),
  rush: /Rapidità/.test(c.text ?? ""),
  fury: /Furia/.test(c.text ?? ""),
  legacy: /Lascito/.test(c.text ?? ""),
  battlecry: /Urlo di battaglia/.test(c.text ?? ""),
  veiled: /Velato/.test(c.text ?? ""),
  lifesteal: /Rubavita/.test(c.text ?? ""),
  trade: /Scambio/.test(c.text ?? ""),
  masked: keywords.masked.has(c.id),
  tide: /Acqua alta/.test(c.text ?? ""),
  quest: /Missione:/.test(c.text ?? ""),
});

// Simboli delle meccaniche: icona, nome (per chi legge lo schermo) e classe di colore.
const mechanicSymbols = {
  taunt: ["shield", "Provocazione"], rush: ["bolt", "Rapidità"], veiled: ["veil", "Velato"], fury: ["fury", "Furia"],
  legacy: ["skull", "Lascito"], battlecry: ["horn", "Urlo di battaglia"], pact: ["drop", "Patto"],
  lifesteal: ["heart", "Rubavita"], trade: ["cards", "Scambio"],
  masked: ["mask", "Maschera"], tide: ["wave", "Acqua alta"], quest: ["scroll", "Missione"],
  stunned: ["chain", "Bloccata: non può attaccare in questo turno"], silenced: ["mute", "Silenziata"],
  borrowed: ["roll", "Presa in prestito: torna dal suo proprietario"],
};
function symbolBadge(kind, extra) {
  const [name, label] = mechanicSymbols[kind];
  const b = element("span", undefined, `kw kw-${kind}`);
  b.title = t(label);
  b.append(icon(name));
  if (extra !== undefined) b.append(element("b", extra));
  return b;
}
// Fumetto con la battuta della carta appena entrata in gioco.
let lastSpeech = 0;
function speak(anchor, line, side) {
  if (!line || !anchor || Date.now() - lastSpeech < 900) return;
  lastSpeech = Date.now();
  const show = () => {
    const rect = anchor.getBoundingClientRect();
    if (!rect.width) return;
    const bubble = element("div", line, `speech ${side === 0 || side === undefined ? "mine" : "enemy"}`);
    bubble.setAttribute("aria-live", "polite");
    const x = Math.min(window.innerWidth - 150, Math.max(150, rect.left + rect.width / 2));
    Object.assign(bubble.style, { left: `${x}px`, top: `${rect.top - 8}px` });
    document.body.append(bubble);
    setTimeout(() => bubble.classList.add("leaving"), 3400);
    setTimeout(() => bubble.remove(), 3800);
  };
  requestAnimationFrame(() => requestAnimationFrame(show));
}

// Simboli che compaiono in grande sopra un elemento quando una meccanica si attiva.
function popSymbols(anchor, kinds) {
  if (!anchor || !kinds.length) return;
  const show = () => {
    const rect = anchor.getBoundingClientRect();
    if (!rect.width) return;
    const layer = element("div", undefined, "kw-pop");
    layer.setAttribute("aria-hidden", "true");
    Object.assign(layer.style, { left: `${rect.left + rect.width / 2}px`, top: `${rect.top + rect.height / 2}px` });
    for (const kind of kinds) layer.append(symbolBadge(kind));
    document.body.append(layer);
    setTimeout(() => layer.remove(), 1300 * speed());
  };
  if (anchor.isConnected) show(); else requestAnimationFrame(() => requestAnimationFrame(show));
}

// Spiegazione delle parole chiave che compaiono nel testo di una carta (anteprima e scheda).
const glossary = {
  Provocazione: "I nemici devono attaccare prima questa creatura: finché è in campo non possono colpire le altre né il tuo eroe. Lei può attaccare chiunque.",
  Rapidità: "Può attaccare nel turno in cui entra in gioco.",
  "Urlo di battaglia": "Effetto che si attiva quando la carta viene giocata.",
  Lascito: "Effetto che si attiva quando la creatura muore.",
  Velato: "Non può essere bersagliato da attacchi, incantesimi e poteri nemici finché non attacca.",
  Furia: "Può attaccare due volte in ogni turno.",
  Patto: "Si paga con punti vita invece che con Essenza.",
  Silenzia: "Toglie alla creatura tutti i suoi effetti e le sue abilità.",
  "Prendi il controllo": "La creatura passa dalla tua parte del tavolo.",
  Rimanda: "La creatura torna nella mano del suo proprietario e perde i potenziamenti.",
  Evoca: "Mette in campo una nuova creatura (se c’è posto: massimo 7).",
  "Riporta in campo": "Rimette in gioco una creatura morta, come nuova.",
  Rubavita: "I danni inflitti da questa carta curano il tuo eroe della stessa quantità.",
  Scambio: "Mentre è nella tua mano puoi pagare 1 Essenza per rimetterla nel mazzo e pescare un’altra carta.",
  // Fase 6 · Carnevale degli Annegati
  Maschera: "Entra in campo travestita da Maschera 1/1 senza abilità: l’avversario non sa chi è. Si rivela, con Attacco, Difesa e abilità vere, la prima volta che attacca o subisce danni.",
  "Acqua alta": "Indicatore da 0 a 10 accanto al tuo eroe: sale di 1 ogni volta che muore una creatura, tua o nemica. Alcune carte la consumano per effetti più forti; se non basta, l’effetto in più non avviene.",
  Missione: "Resta accanto al tuo eroe con un contatore. Quando completi l’obiettivo, la ricompensa arriva nella tua mano.",
  Marionetta: "Una pedina 1/1 senza abilità.",
};
// Spiegazione del tipo di carta
const typeNotes = {
  Creatura: "Resta sul tavolo e può attaccare dal turno dopo (subito se ha Rapidità). Muore quando la Difesa arriva a 0.",
  Incantesimo: "Si usa una volta sola: il suo effetto avviene subito, poi la carta va negli scarti.",
  Artefatto: "Resta in gioco accanto al tuo eroe e il suo effetto continua a funzionare.",
  Segreto: "Resta nascosto all’avversario e si attiva da solo quando succede quello che c’è scritto.",
};
function keywordNotes(c) {
  const box = element("dl", undefined, "keyword-notes");
  for (const [word, text] of Object.entries(glossary)) {
    if (!(c.text ?? "").includes(word)) continue;
    box.append(element("dt", word), element("dd", text));
  }
  return box.childElementCount ? box : null;
}
// Grafica provvisoria delle carte senza illustrazione (secondo set): sfondo della fazione.
// Grafica provvisoria: il dorso delle carte (si capisce subito che l'illustrazione deve ancora arrivare).
const placeholderArt = () => "assets/originali-chatgpt/dorso-carte.webp";
// Dorso delle carte scelto nel Negozio (piccolo per il tavolo, grande per le buste).
const backSrc = (id, big = false) => `assets/dorsi/${id}${big ? "-grande" : ""}.webp`;
const cardBackSrc = () => backSrc(currentBack());
function applyCardBack() { document.documentElement.style.setProperty("--card-back", `url("${cardBackSrc()}")`); }
applyCardBack();
const crestOf = c => { const img = element("img", undefined, "ph-crest"); img.src = `assets/eroi/${heroFor(c.faction)?.theme ?? "hollow"}.webp`; img.alt = ""; return img; };

// Numero di danno o cura che compare sopra un elemento appena aggiornato.
function floatNumber(node, delta) {
  if (!delta) return;
  const n = element("span", delta < 0 ? `${delta}` : `+${delta}`, delta < 0 ? "float damage" : "float heal");
  n.setAttribute("aria-hidden", "true");
  node.append(n);
}

function track(key, value, node, card) {
  const old = previous.get(key);
  previous.set(key, value);
  if (old === undefined) return true;
  if (old !== value) {
    if (card && value < old) cardSound(card, "hurt");
    floatNumber(node, value - old);
    node.classList.add(value < old ? "hit" : "healed");
  }
  return false;
}

function heroPortrait(side, allow) {
  const p = game.players[side];
  const hero = heroFor(p);
  const isTarget = allow && available(side, null);
  const portrait = isTarget ? button(undefined, () => target(side, null), "hero-portrait target") : element("div", undefined, "hero-portrait");
  portrait.setAttribute("aria-label", t("{hero}: {life} punti vita su {max}", { hero: hero?.name ?? p.name, life: p.life, max: p.maxLife }));
  portrait.dataset.side = side;
  if (hero?.theme || hero?.portrait) {
    const img = element("img", undefined, "emblem");
    img.src = hero.portrait ?? `assets/eroi/${hero.theme}.webp`;
    img.alt = "";
    portrait.append(img);
  } else {
    portrait.append(element("span", p.name.slice(0, 1), "emblem initial"));
  }
  const life = element("span", p.life, p.life <= 8 ? "life low" : p.life > p.maxLife ? "life over" : "life");
  portrait.append(life);
  track(`hero-${side}`, p.life, portrait);
  return portrait;
}

// Simbolo dentro il cerchio del potere, secondo cosa fa il potere.
function powerIcon(power) {
  if (power.transform) return "mask";   // Dottore della Peste: Marionetta
  if (power.damage || power.heroDamage) return "bolt";
  if (power.health || power.defense) return "shield";
  if (power.heal) return "heart";
  if (power.attack) return "swords";
  if (power.buff) return "crown";
  if (power.summon) return "users";
  return "gem";
}

function powerButton(side, own, allow) {
  const hero = heroFor(game.players[side]);
  if (!hero) return element("span");
  const p = game.players[side];
  const power = currentPower(p) ?? hero.power;
  const cost = powerCost(p);
  const usable = allow && own && !selected && canUseHeroPower(game);
  const used = game.players[side].powerUsed;
  const b = button(undefined, () => {
    if (powerTargets(game).length) selected = { kind: "power" };
    else if (useHeroPower(game)) sound("power");
    render();
  }, `hero-power${used ? " used" : ""}${usable ? " ready" : ""}`);
  b.disabled = !usable;
  const text = power.evolved ? power.evolvedText ?? power.text : power.text;
  b.title = `${t(power.name)}: ${t(text)}`;
  b.setAttribute("aria-label", `${t(power.name)}, ${t("{n} Essenza", { n: cost })}: ${t(text)}`);
  b.append(element("span", cost, "gem"), icon(powerIcon(power), "ico glyph"));
  // potere che si evolve: puntini che mostrano quanti usi mancano, poi una corona
  if (hero.power.evolve) {
    const after = hero.power.evolve.after;
    const pips = element("span", undefined, `evolve-pips${power.evolved ? " evolved" : ""}`);
    if (power.evolved) pips.append(icon("crown"));
    else for (let i = 0; i < after; i++) pips.append(element("i", undefined, i < (p.powerUses ?? 0) ? "on" : ""));
    b.append(pips);
    b.classList.toggle("evolved", Boolean(power.evolved));
  }
  return b;
}

function crystals(p, side, small = false) {
  const row = element("div", undefined, `crystals${small ? " small" : ""}`);
  row.setAttribute("aria-label", t("Essenza {n} su {max}", { n: p.essence, max: p.capacity }));
  const key = `essence-${side}`;
  const old = previous.get(key);
  previous.set(key, p.essence);
  const count = element("span", undefined, "count");
  count.append(element("b", p.essence), element("span", `/${p.capacity}`));
  row.append(count);
  for (let i = 0; i < rules.maxEssence; i++) {
    const gem = element("i", undefined, i < p.essence ? "full" : i < p.capacity ? "spent" : "locked");
    if (old !== undefined && old > p.essence && i >= p.essence && i < old) gem.classList.add("draining");
    if (old !== undefined && old < p.essence && i >= old && i < p.essence) gem.classList.add("filling");
    row.append(gem);
  }
  if (old !== undefined && old !== p.essence) {
    const f = element("span", old > p.essence ? `-${old - p.essence}` : `+${p.essence - old}`, `float mana ${old > p.essence ? "down" : "up"}`);
    f.setAttribute("aria-hidden", "true");
    row.append(f);
  }
  return row;
}

// Carte che restano in gioco (artefatti e segreti): miniature visibili accanto all'eroe.
function permanents(p, own) {
  const row = element("div", undefined, "permanents");
  for (const id of p.artifacts) {
    const c = byId.get(id);
    const card = button(undefined, () => showCard(c), "perm relic");
    card.dataset.card = id;
    attachPeek(card, c);
    card.setAttribute("aria-label", t("Artefatto: {card}", { card: c.name }));
    const art = illustrationFor(id);
    if (art) { const img = element("img"); img.src = art.thumb; img.alt = ""; img.decoding = "async"; card.append(img); }
    else card.append(element("span", c.name, "perm-name"));
    card.append(element("span", undefined, "perm-tag artifact"));
    row.append(card);
  }
  p.secrets.forEach(id => {
    const c = byId.get(id);
    const card = own ? button(undefined, () => showCard(c), "perm secret mine") : element("span", undefined, "perm secret");
    card.dataset.card = id;
    if (own) attachPeek(card, c);
    card.setAttribute("aria-label", own ? t("Segreto: {card}", { card: c.name }) : t("Segreto nascosto"));
    const img = element("img"); img.alt = "";
    img.src = own ? (illustrationFor(id)?.thumb ?? cardBackSrc()) : cardBackSrc();
    card.append(img, element("span", "?", "perm-tag secret-mark"));
    row.append(card);
  });
  return row;
}

function tideMeter(p) {
  const tide = p.tide ?? 0;
  const box = element("span", undefined, `tide-meter${tide >= 6 ? " high" : ""}`);
  box.setAttribute("aria-label", t("Acqua alta {n} su {max}", { n: tide, max: maxTide }));
  box.title = t(glossary["Acqua alta"]);
  box.append(icon("wave"), element("b", tide));
  const bar = element("i", undefined, "tide-bar");
  bar.style.setProperty("--tide", `${tide / maxTide * 100}%`);
  box.append(bar);
  return box;
}
function deckStack(p, who) {
  const n = p.deck.length;
  const box = element("div", undefined, `deck-stack ${who}${n === 0 ? " empty" : n <= 3 ? " low" : ""}`);
  box.setAttribute("aria-label", t(who === "mine" ? "Il tuo mazzo: {n} carte" : "Mazzo dell’avversario: {n} carte", { n }));
  box.title = box.getAttribute("aria-label");
  box.style.setProperty("--layers", Math.min(6, Math.ceil(n / 5)));
  const pile = element("span", undefined, "deck-pile");
  if (n) pile.style.backgroundImage = `url("${cardBackSrc()}")`;
  box.append(pile, element("b", n, "deck-n"));
  return box;
}
function heroStrip(side, own, allow) {
  const p = game.players[side];
  const hero = heroFor(p);
  const strip = element("div", undefined, `hero-strip ${own ? "mine" : "enemy"}`);
  const info = element("div", undefined, "hero-info");
  info.append(element("strong", hero?.name ?? p.name), element("small", p.ally ? `${p.name} + ${p.ally}` : p.name));
  // Mazzo e mano sempre in vista: in rosso il mazzo vuoto (danni a ogni pescata) e la mano piena.
  const counts = element("div", undefined, "pile-counts");
  const deckChip = element("span", p.deck.length ? t("Mazzo {n}", { n: p.deck.length }) : !p.reflowed ? t("Mazzo vuoto: arriva il Riflusso") : t("Mazzo vuoto: −{n} PV a turno", { n: (p.fatigue ?? 0) + 1 }),
    `pile pile-deck${p.deck.length === 0 ? " empty" : p.deck.length <= 3 ? " low" : ""}`);
  deckChip.prepend(icon("layers"));
  const handChip = element("span", t("Mano {n}/{max}", { n: p.hand.length, max: rules.handLimit }), `pile pile-hand${p.hand.length >= rules.handLimit ? " full" : ""}`);
  handChip.prepend(icon("cards"));
  counts.append(deckChip, handChip);
  info.append(counts);
  if (!own) {
    const backs = element("div", undefined, "card-backs");
    backs.setAttribute("aria-hidden", "true");
    for (let i = 0; i < p.hand.length; i++) backs.append(element("i"));
    info.append(backs);
  }
  if (p.artifacts.length || p.secrets.length) info.append(permanents(p, own));
  // Fase 6 · Carnevale: Acqua alta e Missione accanto all'eroe
  const carnival = p.name === "Carnevale degli Annegati" || p.ally === "Carnevale degli Annegati";
  if (carnival) info.append(tideMeter(p));
  for (const quest of p.quests ?? []) if (!quest.done) {
    const chip = element("span", t("Missione {n}/{max}", { n: quest.progress, max: quest.goal }), "pile quest-chip");
    chip.prepend(icon("scroll"));
    chip.title = t(byId.get(questId).text);
    info.append(chip);
  }
  strip.append(heroPortrait(side, allow), powerButton(side, own, allow), info);
  strip.append(crystals(p, side, !own));
  // in verticale il mazzo sta accanto all'eroe (in orizzontale ai lati di «Fine turno»)
  { const stack = deckStack(p, own ? "mine" : "enemy"); stack.classList.add("in-strip"); strip.append(stack); }
  return strip;
}

function token(side, unit, own, allow) {
  // Fase 6 · Maschera: l'avversario vede solo una Maschera 1/1; il proprietario vede la carta vera con il simbolo
  const hidden = unit.masked && !own;
  const c = hidden ? byId.get(maskId) : cardOf(unit);
  const current = stats(game, side, unit);
  const isTarget = allow && available(side, unit.uid);
  const canAttack = allow && own && (!selected || selected.kind === "attack") && attackTargets(game, unit.uid).length > 0;
  const chosen = selected?.kind === "attack" && selected.uids.includes(unit.uid);
  const details = unit.card ? () => showCard(c) : undefined;
  const action = isTarget ? () => target(side, unit.uid)
    : canAttack ? () => toggleAttacker(unit.uid)
    : details;
  const kw = unit.silenced || unit.masked ? {} : keywordOf(c);
  const tok = button(undefined, action, ["token", c.rarity ?? "", kw.taunt ? "taunt" : "", canAttack ? "can-attack" : "",
    isTarget ? "target" : "", unit.silenced ? "silenced" : "", chosen ? "attacking" : ""].filter(Boolean).join(" "));
  tok.setAttribute("aria-label", `${c.name}, ${t("Attacco {a} · Difesa {d}", { a: current.attack, d: current.health })}${kw.taunt ? `, ${t("Provocazione")}` : ""}${canAttack ? `, ${t("può attaccare")}` : ""}`);
  tok.dataset.side = side;
  tok.dataset.uid = unit.uid;
  if (unit.card) attachPeek(tok, c, current);
  const art = illustrationFor(c.id);
  const face = element("span", undefined, "face");
  if (art) { const img = element("img"); img.src = art.thumb; img.alt = ""; img.decoding = "async"; face.append(img); }
  else { face.classList.add("placeholder"); face.style.setProperty("--ph", `url("${placeholderArt(c)}")`); face.append(crestOf(c), element("span", c.name, "face-name")); }
  tok.append(face);
  if (isVeiled(unit)) tok.classList.add("veiled");
  // fila di simboli in alto: meccaniche della carta e stati della creatura
  const badges = element("span", undefined, "kw-row");
  if (kw.taunt) badges.append(symbolBadge("taunt"));
  if (kw.rush) badges.append(symbolBadge("rush"));
  if (isVeiled(unit)) badges.append(symbolBadge("veiled"));
  if (unit.masked) { badges.append(symbolBadge("masked")); tok.classList.add("masked"); }
  if (kw.fury) badges.append(symbolBadge("fury", Math.max(0, maxAttacks(unit) - (unit.attacks ?? 0))));
  if (kw.legacy) badges.append(symbolBadge("legacy"));
  if (kw.lifesteal && !unit.silenced) badges.append(symbolBadge("lifesteal"));
  if (unit.stunned || unit.held) badges.append(symbolBadge("stunned"));
  // presa in prestito: torna al proprietario alla fine del turno (la Sposa del Canale alla fine del prossimo)
  if (unit.borrowed !== null && unit.borrowed !== undefined) { badges.append(symbolBadge("borrowed")); tok.classList.add("borrowed"); }
  if (unit.silenced && unit.card) badges.append(symbolBadge("silenced"));
  if (badges.childElementCount) tok.append(badges);
  // 4 dicembre: valori verdi se migliorati, rossi se peggiorati rispetto alla carta; anche l'Attacco mostra +n/−n quando cambia
  const base = hidden ? [1, 1] : unit.masked ? [1, 1] : unit.size ?? [c.attack, c.health];
  const attEl = element("span", current.attack, `att${current.attack > base[0] ? " up" : current.attack < base[0] ? " down" : ""}`);
  const difEl = element("span", current.health, `dif${current.health < current.maxHealth ? " wounded" : current.maxHealth > base[1] ? " up" : ""}`);
  tok.append(attEl, difEl);
  track(`${unit.uid}-att`, current.attack, attEl);
  tok.dataset.card = unit.card;
  if (track(unit.uid, current.health, tok, unit.card ? c : null)) {
    tok.classList.add("summoned");
    // appena entrata in gioco: i simboli delle sue meccaniche compaiono in grande
    const kinds = ["battlecry", "taunt", "rush", "veiled", "fury", "legacy", "lifesteal"].filter(k => kw[k]);
    popSymbols(tok, kinds);
    if (unit.card) speak(tok, voiceOf(unit.card), side);
  }
  return tok;
}

// Tocca una o più creature per attaccare insieme; un secondo tocco la toglie dalla selezione.
function toggleAttacker(uid) {
  const uids = selected?.kind === "attack" ? [...selected.uids] : [];
  const at = uids.indexOf(uid);
  if (at >= 0) uids.splice(at, 1); else uids.push(uid);
  selected = uids.length ? { kind: "attack", uids } : null;
  sound("select");
  render();
}
function selectAllAttackers() {
  const uids = game.players[game.active].board.filter(u => attackTargets(game, u.uid).length).map(u => u.uid);
  selected = uids.length ? { kind: "attack", uids } : null;
  sound("select");
  render();
}

// Decorazioni della metà del tavolo, diverse per ambientazione: filigrane di rame agli angoli,
// fregio sul bordo e un dettaglio vivo (candele, tubi al neon, gocce, lanterne).
function zoneDecor(theme) {
  const box = element("div", undefined, `zone-decor decor-${theme}`);
  box.setAttribute("aria-hidden", "true");
  box.append(element("i", undefined, "orn orn-l"), element("i", undefined, "orn orn-r"), element("i", undefined, "frieze"));
  const live = element("span", undefined, "decor-live");
  for (let i = 0; i < 4; i++) live.append(element("b"));
  box.append(live);
  return box;
}

function boardRow(side, own, allow) {
  const row = element("div", undefined, `board ${own ? "mine" : "enemy"}`);
  row.setAttribute("aria-label", t(own ? "Il tuo campo" : "Campo avversario"));
  row.dataset.count = game.players[side].board.length;   // con tante creature le carte si stringono
  for (const unit of game.players[side].board) row.append(token(side, unit, own, allow));
  if (!game.players[side].board.length) row.append(element("span", own ? "Il tuo campo è vuoto" : "", "empty"));
  if (game.players[side].board.length >= rules.boardLimit) row.append(element("span", t("Campo pieno · {n}/{n}", { n: rules.boardLimit }), "board-full"));
  return row;
}

// Gemma del costo: verde se scontata, rossa se rincarata; goccia di sangue con «PV» per i Patti.
// Carta illustrata con i cerchi di costo, Attacco e Difesa. Le scritte stampate sono state tolte dalle
// immagini (tools/pulisci_carte.py): i cerchi mostrano i valori attuali, verdi se migliorati, rossi se peggiorati.
// Stemma delle Leggendarie: due ali d'ombra bordate d'oro, una corona e l'occhio del Velo (disegno originale di VEILBREAK).
const legendCrest = `<svg class="legend-crest" viewBox="0 0 240 90" aria-hidden="true">
<defs><linearGradient id="lc-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff1c2"/><stop offset=".45" stop-color="#e0a23a"/><stop offset="1" stop-color="#6b3a08"/></linearGradient>
<linearGradient id="lc-w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2a3a"/><stop offset="1" stop-color="#120a12"/></linearGradient>
<radialGradient id="lc-e" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffe6ff"/><stop offset=".4" stop-color="#c45bff"/><stop offset="1" stop-color="#3a0b6b"/></radialGradient></defs>
<g fill="url(#lc-w)" stroke="url(#lc-g)" stroke-width="2.2" stroke-linejoin="round">
<path d="M104 52 C80 20 46 10 6 18 C26 24 34 30 38 38 C24 36 14 40 8 48 C26 46 36 50 42 56 C30 58 22 64 18 72 C40 64 66 64 100 66 Z"/>
<path d="M136 52 C160 20 194 10 234 18 C214 24 206 30 202 38 C216 36 226 40 232 48 C214 46 204 50 198 56 C210 58 218 64 222 72 C200 64 174 64 140 66 Z"/></g>
<g fill="none" stroke="#e0a23a" stroke-width="1.2" opacity=".8"><path d="M96 54 C76 34 50 26 22 26"/><path d="M98 60 C74 48 46 46 26 50"/><path d="M144 54 C164 34 190 26 218 26"/><path d="M142 60 C166 48 194 46 214 50"/></g>
<path d="M92 50 L98 18 L109 36 L120 8 L131 36 L142 18 L148 50 Z" fill="url(#lc-g)" stroke="#3a1a04" stroke-width="2" stroke-linejoin="round"/>
<circle cx="98" cy="17" r="3.5" fill="#ffe9a8"/><circle cx="120" cy="7" r="4" fill="#ffe9a8"/><circle cx="142" cy="17" r="3.5" fill="#ffe9a8"/>
<ellipse cx="120" cy="58" rx="24" ry="20" fill="url(#lc-g)" stroke="#3a1a04" stroke-width="2"/><ellipse cx="120" cy="58" rx="17" ry="13" fill="#140a14"/>
<path d="M105 58 Q120 46 135 58 Q120 70 105 58 Z" fill="url(#lc-e)"/><circle cx="120" cy="58" r="4" fill="#140a14"/><path d="M120 50 L118 56 L122 60 L120 66" stroke="#fff" stroke-width="1" fill="none"/></svg>`;
function cardFace(c, art, values = {}, { thumb = false, className = "" } = {}) {
  const face = element("div", undefined, `card-face ${className} rar-${c?.rarity ?? "Common"}`.trim());
  if (c?.faction) face.dataset.faction = c.faction;
  const img = element("img"); img.src = thumb ? art.thumb : art.src; img.alt = ""; img.decoding = "async";
  face.append(img);
  const at = art.circles;
  if (!at) return face;
  const ring = (kind, value, better) => {
    const r = element("span", undefined, `stat-ring ring-${kind}${better === true ? " up" : better === false ? " down" : ""}`);
    r.append(element("b", String(value)));
    r.style.left = `${at[kind][0]}%`; r.style.top = `${at[kind][1]}%`;
    face.append(r);
    return r;
  };
  // fascia del tipo (fase 5): copre quella stampata e mostra fazione e tipo, tradotti
  // Venezia Sommersa (id 91-123): il nastro vuoto è sempre nello stesso punto, anche per incantesimi e artefatti
  const venice = c.id >= 91 && c.id <= 123;
  const fair = c.id >= 201 && c.id <= 230;   // La Fiera del Velo: fascia vuota sopra il testo
  const band = bands[c.id] ?? (venice ? [63.5, 2.6] : fair ? fairBand : null);
  if (band && (c.type === "Creatura" || venice)) {
    const tag = element("span", undefined, `type-band${c.id <= 30 ? " wide" : ""}${venice ? " ven" : ""}`);   // la prima serie ha fasce più larghe
    tag.style.top = `${band[0]}%`;
    tag.style.height = `${Math.max(band[1] * 1.35, 3.2)}%`;
    tag.append(element("b", fair ? (c.tribe ? `${t(c.faction)} • ${t(c.tribe)}` : t(c.faction)) : c.type === "Creatura" ? `${t(c.faction)} • ${tribeLabel(c)}` : `${t(c.faction)} • ${t(c.type)}`));
    face.append(tag);
  }
  // Fase 7: gemma della rarità sul medaglione in basso al centro (bianca, verde, blu, viola, arancio con corona)
  if (c?.rarity && !c.token) {
    const gem = element("span", undefined, `rarity-gem gem-${c.rarity}`);
    gem.style.left = "50%";
    gem.style.top = `${(at.att ?? at.dif ?? [0, 90.4])[1]}%`;
    gem.title = t(rarity[c.rarity]);
    face.append(gem);
    // contorno dell'illustrazione del colore della rarità; stemma alato in cima alle Leggendarie (approvati il 3 dicembre)
    const win = artWindows[c.id] ?? art.window;
    const ring = element("i", undefined, "art-ring");
    if (win) Object.assign(ring.style, { left: `${win[0]}%`, top: `${win[1]}%`, right: `${100 - win[2]}%`, height: `${win[3] - win[1]}%` });
    // chiazze del colore della rarità sulla cornice (non sull'illustrazione né sul testo)
    if (c.rarity !== "Common") face.append(element("i", undefined, "rar-tint"));
    face.append(ring);
    if (c.rarity === "Legendary") face.insertAdjacentHTML("beforeend", legendCrest);
  }
  const cmp = (now, base, lowerIsBetter = false) => now === base ? undefined : (lowerIsBetter ? now < base : now > base);
  if (at.cost && c.cost !== undefined) {
    const cost = values.cost ?? c.cost;
    const r = ring("cost", cost, cmp(cost, c.cost, true));
    if (isPact(c)) { r.classList.add("pact"); r.append(element("small", "PV")); }
  }
  if (c.type === "Creatura" && at.att) {
    ring("att", values.attack ?? c.attack, cmp(values.attack ?? c.attack, c.attack));
    ring("dif", values.health ?? c.health, cmp(values.health ?? c.health, c.health));
  }
  return face;
}

function costGem(c, cost) {
  const gem = element("span", undefined, `gem big${isPact(c) ? " pact" : cost < c.cost ? " cheaper" : cost > c.cost ? " pricier" : ""}`);
  gem.append(element("b", cost));
  if (isPact(c)) gem.append(element("small", "PV"));
  return gem;
}

function handCard(side, id, i) {
  const c = byId.get(id);
  const mull = game.phase === "mulligan";
  const wrap = element("div", undefined, "hand-slot");
  const playable = !mull && side === game.active && canPlay(game, i);
  // mano oltre il limite: toccare una carta la scarta
  const discarding = !mull && game.players[side].mustDiscard > 0 && game.active === side && !(mode === "cpu" && side === 1);
  const card = button(undefined, () => {
    if (discarding) { discardFromHand(game, side, i); sound("death"); buzz(20, "light"); render(); return; }
    if (!mull) return chooseCard(i);
    if (replacements.has(i)) replacements.delete(i);
    else if (replacements.size < rules.mulliganLimit) replacements.add(i);
    render();
  }, `hand-card ${c.rarity}${playable ? " playable" : ""}${discarding ? " discardable" : ""}`);
  card.disabled = !mull && !playable && !discarding;
  card.setAttribute("aria-pressed", mull ? replacements.has(i) : selected?.index === i);
  card.setAttribute("aria-label", t("{card}, costo {n}", { card: c.name, n: mull ? c.cost : price(game, side, c) }));
  const art = illustrationFor(id);
  const cost = mull ? c.cost : price(game, side, c);
  if (art) {
    // l'illustrazione è già una carta completa: si aggiunge il costo solo se è cambiato
    if (art.circles) card.append(cardFace(c, art, { cost }, { thumb: true, className: "mini-art" }));
    else {
      const img = element("img", undefined, "mini-art"); img.src = art.thumb; img.alt = ""; card.append(img);
      card.append(costGem(c, cost));
    }
  } else {
    card.classList.add("placeholder");
    card.style.setProperty("--ph", `url("${placeholderArt(c)}")`);
    card.append(crestOf(c), costGem(c, cost), element("span", c.name, "mini-name"));
    if (c.type === "Creatura") card.append(element("span", c.attack, "att"), element("span", c.health, "dif"));
    else card.append(element("span", t(c.type), "mini-type"));
  }
  if (mull && replacements.has(i)) card.append(element("span", "Da cambiare", "swap-mark"));
  attachPeek(card, c, !mull && keywordOf(c).trade && game.active === side ? { tradeIndex: i } : undefined);
  if (playable) attachDrag(card, i, c);
  // niente pulsante «i»: i dettagli si vedono tenendo premuta la carta
  wrap.append(card);
  const off = i - (game.players[side].hand.length - 1) / 2;
  wrap.style.setProperty("--tilt", `${off * 1.5}deg`);
  wrap.style.setProperty("--off", Math.abs(off));   // distanza dal centro: in orizzontale il ventaglio scende ai lati
  return wrap;
}

function handRow(side) {
  const p = game.players[side];
  const hand = element("div", undefined, `hand${game.phase === "mulligan" ? " mulligan" : ""}${p.mustDiscard && game.active === side ? " discarding" : ""}`);
  hand.setAttribute("aria-label", t("La tua mano"));
  hand.dataset.count = p.hand.length;   // con tante carte il ventaglio si stringe
  hand.style.setProperty("--n", Math.max(1, p.hand.length));
  p.hand.forEach((id, i) => hand.append(handCard(side, id, i)));
  return hand;
}

// Prima di ridisegnare: posizione delle creature in campo, per far svanire quelle distrutte.
function captureTokens() {
  const map = new Map();
  for (const t of table.querySelectorAll(".token[data-uid]")) map.set(`${t.dataset.side}:${t.dataset.uid}`, { rect: t.getBoundingClientRect(), node: t.cloneNode(true) });
  return map;
}
function fadeDestroyed(before) {
  let died = 0;
  let voiced = 0;
  for (const [key, { rect, node }] of before) {
    const [side, uid] = key.split(":");
    if (table.querySelector(`.token[data-side="${side}"][data-uid="${uid}"]`)) continue;
    died++;
    node.classList.add("ghost");
    node.removeAttribute("data-uid");
    // ogni carta ha il suo suono di morte (al massimo due insieme, per non coprire tutto)
    const card = byId.get(Number(node.dataset.card));
    if (card && voiced < 2) { cardSound(card, "death"); voiced++; }
    if (card && /Lascito/.test(card.text ?? "") && !node.classList.contains("silenced")) setTimeout(() => popSymbols(node, ["legacy"]), 60);
    Object.assign(node.style, { position: "fixed", left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px`, margin: 0 });
    document.body.append(node);
    setTimeout(() => node.remove(), 750 * speed());
  }
  if (died && !voiced) sound("death");
}

// ---------- 4 dicembre: effetti che si attivano da soli ----------
// Il motore annota in game.fx ogni effetto automatico (Lascito, Segreti, artefatti, inizio e fine turno...).
// Qui ognuno diventa un avviso con la miniatura della carta che lo causa, che intanto si illumina sul tavolo;
// i Segreti svelati e le carte rivelate compaiono in grande al centro.
let fxSeen = 0;
let fxChain = Promise.resolve();
function showEffects() {
  const list = game?.fx ?? [];
  if (list.length < fxSeen) fxSeen = 0;   // nuova partita
  const fresh = list.slice(fxSeen);
  fxSeen = list.length;
  for (const e of fresh) queueEffect(e);
}
// 7 dicembre: gli effetti vanno in fila, uno alla volta, in grande; la partita (e il computer)
// aspetta che la fila si svuoti, così si vede sempre cosa succede e perché.
let fxPending = 0;
const fxHold = () => (document.body.classList.contains("energy-save") ? 1300 : 1900);   // wait() applica già la velocità
function queueEffect(e) {
  fxPending++;
  document.body.classList.add("fx-busy");
  fxChain = fxChain.then(() => effectNote(e)).catch(() => {}).finally(() => {
    if (--fxPending <= 0) { fxPending = 0; document.body.classList.remove("fx-busy"); }
  });
}
async function fxIdle() {
  while (fxPending > 0) await fxChain;
}
async function effectNote(e) {
  if (!game) return;
  const c = byId.get(e.card);
  const mine = mode !== "cpu" ? e.side === game.active : e.side === 0;
  // la sorgente si illumina: creatura (uid), artefatto o segreto accanto all'eroe, altrimenti il ritratto dell'eroe
  const source = (e.uid !== undefined && document.querySelector(`.token[data-uid="${e.uid}"]`))
    || document.querySelector(`.hero-strip .perm[data-card="${e.card}"]`)
    || document.querySelector(`.hero-portrait[data-side="${e.side}"]`);
  source?.classList.remove("fx-glow"); void source?.offsetWidth; source?.classList.add("fx-glow");
  setTimeout(() => source?.classList.remove("fx-glow"), 1800 * speed());
  if (e.kind === "secret" || e.kind === "reveal") {
    const shown = byId.get(e.kind === "secret" ? e.card : e.show);
    if (shown) {
      sound(e.kind === "secret" ? "reward" : "cast");
      await castPreview(shown, e.kind === "secret" ? (mine ? "Il tuo Segreto si attiva" : "Segreto dell’avversario svelato") : e.text, document.body.classList.contains("energy-save") ? 1100 : 1700);
    }
  } else sound("select");
  let stack = document.querySelector(".fx-stack");
  if (!stack) { stack = element("div", undefined, "fx-stack"); stack.setAttribute("aria-live", "polite"); document.body.append(stack); }
  for (const old of stack.querySelectorAll(".fx-note.now")) old.classList.remove("now");
  const box = element("div", undefined, `fx-note now ${mine ? "mine" : "enemy"}${e.kind ? ` ${e.kind}` : ""}`);
  const art = c && illustrationFor(c.id);
  if (art) { const img = element("img"); img.src = art.thumb; img.alt = ""; box.append(img); }
  const words = element("span");
  words.append(element("em", mine ? t("Effetto tuo") : t("Effetto dell’avversario")), element("b", c?.name ?? ""), element("small", e.text));
  box.append(words);
  stack.append(box);
  while (stack.children.length > 3) stack.firstChild.remove();
  setTimeout(() => box.classList.add("leaving"), 5200 * speed());
  setTimeout(() => box.remove(), 5600 * speed());
  await wait(fxHold());
  box.classList.remove("now");
}

// Annuncio grande al cambio di turno.
function announceTurn(text, mine) {
  const splash = element("div", undefined, `turn-splash ${mine ? "mine" : "enemy"}`);
  splash.setAttribute("aria-hidden", "true");
  splash.append(element("strong", text));
  document.body.append(splash);
  sound(mine ? "turn" : "enemy");
  if (mine) buzz(40);
  setTimeout(() => splash.remove(), 1500 * speed());
}

function render() {
  const before = captureTokens();
  renderTable();
  fadeDestroyed(before);
  showEffects();
  if (!selected) aim.moved = false;
  syncAim();
  if (game.phase === "play") {
    const key = `${game.round}:${game.active}`;
    if (key !== lastTurnKey) {
      lastTurnKey = key;
      const mine = mode !== "cpu" || game.active === 0;
      announceTurn(mode === "cpu" ? (mine ? "Il tuo turno" : "Turno avversario") : t("Turno di {name}", { name: game.players[game.active].name }), mine);
    }
  }
}

// Avvisi grandi al centro dello schermo: mazzo finito, danni da mazzo vuoto, carta persa per mano piena.
// messaggio breve in basso, che sparisce da solo (fase 7)
function showToast(text) {
  document.querySelectorAll(".toast").forEach(old => old.remove());
  const box = element("div", text, "toast");
  box.setAttribute("role", "status");
  document.body.append(box);
  setTimeout(() => box.classList.add("leaving"), 3200);
  setTimeout(() => box.remove(), 3700);
}
let alertState = null;
let resultShownFor = null;   // la schermata finale si anima solo la prima volta
function centerAlert(title, text, kind = "") {
  const box = element("div", undefined, `center-alert ${kind}`);
  box.setAttribute("role", "alert");
  box.append(icon(kind === "alert-hand" ? "cards" : kind.includes("rescue") ? "veil" : "skull"), element("strong", title), element("p", text));
  document.querySelectorAll(".center-alert").forEach(old => old.remove());
  document.body.append(box);
  setTimeout(() => box.classList.add("leaving"), 3200);
  setTimeout(() => box.remove(), 3700);
}
// Musica che segue la partita: tensione quando un eroe ha poca vita, finale quando il campo
// avversario può chiudere la partita in un turno (somma degli attacchi ≥ vita rimasta).
function matchMood() {
  if (!game || game.phase === "finished") { setMusicMood("calm"); return; }
  let level = "calm";
  game.players.forEach((p, side) => {
    const foe = game.players[1 - side];
    const threat = foe.board.reduce((sum, u) => sum + stats(game, 1 - side, u).attack, 0);
    if (p.life > 0 && threat >= p.life) level = "finale";
    else if (level === "calm" && p.life <= Math.ceil(p.maxLife * 0.4)) level = "tension";
  });
  setMusicMood(level);
}

function matchAlerts() {
  if (alertState?.game !== game) {
    alertState = { game, fatigue: game.players.map(p => p.fatigue ?? 0), burned: game.players.map(p => p.burned ?? 0), empty: game.players.map(p => !p.deck.length), reflowed: game.players.map(p => Boolean(p.reflowed)) };
    return;
  }
  game.players.forEach((p, side) => {
    const mine = mode !== "cpu" || side === 0;
    const who = mode === "cpu" ? (side === 0 ? t("Tu") : t("L'avversario")) : p.name;
    if ((p.fatigue ?? 0) > alertState.fatigue[side]) {
      centerAlert(t("Mazzo esaurito!"), t("{who}: nessuna carta da pescare, {damage}. Il danno aumenta di 1 a ogni turno.", { who, damage: p.fatigue === 1 ? t("1 danno") : t("{n} danni", { n: p.fatigue }) }), mine ? "" : "foe");
      sound("hit");
    } else if (p.reflowed && !alertState.reflowed?.[side]) {
      // Riflusso del Velo: una volta per partita le carte già usate tornano nel mazzo
      centerAlert(t("Riflusso del Velo"), mine && mode === "cpu"
        ? t("Il tuo mazzo era finito: {n} carte già usate tornano nel mazzo. Succede una volta sola: la prossima volta arriveranno i danni da esaurimento.", { n: game.reflow?.side === side ? game.reflow.n : reflowMax })
        : t("{who}: il mazzo era finito, {n} carte già usate tornano nel mazzo.", { who, n: game.reflow?.side === side ? game.reflow.n : reflowMax }), mine ? "rescue" : "rescue foe");
      sound("reward");
    } else if (!p.deck.length && !alertState.empty[side] && mine) {
      centerAlert(t("Ultima carta pescata"), p.reflowed
        ? t("Il tuo mazzo è finito di nuovo: da ora, a ogni turno senza carte da pescare subirai danni crescenti (1, poi 2, poi 3…).")
        : t("Il tuo mazzo è finito: al prossimo turno il Riflusso del Velo rimescola nel mazzo fino a {n} carte già usate.", { n: reflowMax }), "");
    }
    else if (p.mustDiscard && mine && game.active === side && !alertState.asked?.[side]) {
      centerAlert(t("Mano piena"), t("Puoi tenere al massimo {max} carte: tocca la carta da scartare ({n}).", { max: rules.handLimit, n: p.mustDiscard }), "alert-hand");
      alertState.asked = { ...alertState.asked, [side]: true };
    }
    else if ((p.burned ?? 0) > alertState.burned[side] && mine && !p.chooseDiscard) {
      centerAlert(t("Mano piena"), t("Puoi tenere al massimo {max} carte in mano: la carta pescata è andata persa.", { max: rules.handLimit }), "alert-hand");
    }
    if ((p.rescues ?? 0) > (alertState.rescues?.[side] ?? 0)) {
      centerAlert(t("Soccorso del Velo"), mode === "cpu" && side === 0 ? t("Sei molto indietro sul tavolo: peschi una carta in più (al massimo ogni 3 turni).")
        : t("{who} è molto indietro sul tavolo: pesca una carta in più.", { who: mode === "cpu" ? t("L'avversario") : p.name }), mine ? "rescue" : "rescue foe");
      sound("reward");
    }
    alertState.rescues = { ...alertState.rescues, [side]: p.rescues ?? 0 };
    alertState.reflowed = { ...alertState.reflowed, [side]: Boolean(p.reflowed) };
    if (!p.mustDiscard && alertState.asked?.[side]) alertState.asked = { ...alertState.asked, [side]: false };
    alertState.fatigue[side] = p.fatigue ?? 0;
    alertState.burned[side] = p.burned ?? 0;
    alertState.empty[side] = !p.deck.length;
  });
}

function renderTable() {
  matchAlerts();
  matchMood();
  const active = game.active;
  const cpu = mode === "cpu" && (active === 1 || replaying);
  const finished = game.phase === "finished";
  const mull = game.phase === "mulligan";
  document.body.classList.add("in-match");
  table.replaceChildren();
  if (handover) {
    const box = element("div", undefined, "handover");
    box.append(element("p", t("Passa il dispositivo al giocatore di {name}.", { name: game.players[active].name })));
    box.append(button("Mostra la mia mano", () => { handover = false; render(); }, "primary"));
    table.append(box);
    return;
  }
  let message = mull ? t("Scegli fino a {n} carte da cambiare", { n: rules.mulliganLimit }) : cpu ? "Turno avversario" : t("Turno di {name}", { name: game.players[active].name });
  if (mode === "cpu" && !cpu && !mull) message = "Il tuo turno";
  if (mode === "cpu" && cpu && mull) message = "L’avversario sceglie le carte da cambiare";
  if (!cpu && !mull && game.players[active].mustDiscard) message = t("Mano piena: scegli {n} carta da scartare", { n: game.players[active].mustDiscard });
  if (selected) message = selected.kind === "attack"
    ? (game.players[1 - game.active].board.some(u => !u.silenced && keywordOf(cardOf(u)).taunt && !isVeiled(u))
      ? t("Provocazione: scegli come bersaglio una creatura con lo scudo")
      : t(selected.uids.length === 1 ? "{n} creatura pronta: scegli il bersaglio" : "{n} creature pronte: scegli il bersaglio", { n: selected.uids.length }))
    : targetHint();
  if (finished) {
    settleOutcome();
    message = game.winner === "draw" ? "Pareggio" : mode === "cpu" ? (game.winner === 0 ? "Vittoria!" : "Sconfitta") : t("Vince {name}!", { name: game.players[game.winner].name });
  }
  const view = mode === "cpu" ? 0 : active;
  const allow = !cpu && !finished;
  const arena = element("div", undefined, `arena ${cpu ? "enemy-turn" : "my-turn"}${busy ? " busy" : ""}`);
  if (matchEnv) {
    arena.dataset.env = matchEnv;
    const amb = element("div", undefined, "ambience");
    amb.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 6; i++) amb.append(element("i"));
    amb.append(element("b", undefined, "env-flash"));
    arena.append(amb);
    // 5 dicembre: plancia di gioco solida (in verticale); l'ambientazione resta intorno
    arena.append(element("div", undefined, "slab"));
    if (mull) arena.append(element("div", `${t("Ambientazione")} · ${t(environments[matchEnv].name)}`, "env-name"));
  }
  if (mull && !cpu) {
    arena.append(element("p", view === 0
      ? "Giochi per primo: nel tuo primo turno non peschi."
      : "Giochi per secondo: hai una carta in più, 2 punti vita in più e, dopo il cambio, ricevi il Frammento di Essenza (0 Essenza: +1 Essenza per un turno).", "order-note"));
  }
  const top = element("div", undefined, "topbar");
  top.append(button("☰ Menu", () => {
    if (finished || confirm(t("Abbandonare la partita?"))) reset();
  }, "small menu-exit"));
  const status = element("strong", message, `banner${selected ? " targeting" : ""}${cpu ? " waiting" : ""}`);
  status.setAttribute("role", "status");
  top.append(status);
  const fresh = !mull && logSeenKey !== lastTurnKey ? previousTurn().length : 0;
  const logButton = button(fresh ? `${t("Registro")} · ${fresh}` : "Registro", () => { logSeenKey = lastTurnKey; showLog(); }, `small${fresh ? " has-new" : ""}`);
  logButton.setAttribute("aria-label", fresh ? t("Registro, {n} mosse nuove", { n: fresh }) : t("Registro della partita"));
  top.append(logButton);
  arena.append(top);
  if (storyChapter !== null && !finished && game.round <= 1) {
    const box = element("div", undefined, "recap");
    box.append(element("strong", `${t("Capitolo {n}", { n: storyChapter + 1 })} · ${t(chapters[storyChapter].title)}`), element("p", chapters[storyChapter].intro));
    arena.append(box);
  }
  const enemyTheme = heroFor(game.players[1 - view])?.theme ?? "default";
  const myTheme = heroFor(game.players[view])?.theme ?? "default";
  const enemyZone = element("section", undefined, "zone enemy");
  enemyZone.dataset.theme = enemyTheme;
  const myZone = element("section", undefined, "zone mine");
  myZone.dataset.theme = myTheme;
  enemyZone.append(zoneDecor(enemyTheme));
  myZone.append(zoneDecor(myTheme));
  if (!mull) {
    enemyZone.append(heroStrip(1 - view, false, allow), boardRow(1 - view, false, allow));
    myZone.append(boardRow(view, true, allow), heroStrip(view, true, allow));
  } else {
    myZone.append(heroStrip(view, true, false));
  }
  const veil = element("div", undefined, "veil-line");
  if (mull) enemyZone.hidden = true;
  // Azione principale a destra del tavolo
  const side = element("div", undefined, "turn-bar");
  if (finished) {
    const end = element("div", undefined, "result");
    end.append(element("strong", message, "result-title"));
    if (outcome?.lines.length) end.append(element("span", outcome.lines.join(" · "), "reward-line"));
    if (storyChapter !== null && game.winner === 0 && outcome && !outcome.scenePlayed && scenes[storyChapter]?.after?.length) {
      outcome.scenePlayed = true;
      const chapter = chapters[storyChapter];
      setTimeout(() => playScene(scenes[chapters.indexOf(chapter)].after, chapter), 900);
    }
    if (outcome?.story) {
      const box = element("div", undefined, "recap story-outro");
      box.append(element("strong", chapters[storyChapter]?.title ?? "Storia"), element("p", outcome.story));
      end.append(box);
    }
    // riepilogo della partita
    const tally = game.stats[view];
    const sum = element("div", undefined, "result-stats");
    for (const [label, value] of [["Turni", tally.turns], ["Carte giocate", tally.cards], ["Danni all’eroe", tally.heroDamage], ["Creature distrutte", tally.kills]]) {
      const cell = element("div"); cell.append(element("b", value), element("small", label)); sum.append(cell);
    }
    end.append(sum);
    const actions = element("div", undefined, "result-actions");
    const won = game.winner === view || (mode !== "cpu" && game.winner !== "draw");
    if (storyChapter !== null) {
      const next = storyChapter + 1;
      if (game.winner === 0 && next < chapters.length) actions.append(button("Prossimo capitolo", () => playChapter(next), "primary"));
      else if (game.winner !== 0) actions.append(button("Riprova il capitolo", rematch, "primary"));
      actions.append(button("Torna alla Storia", reset));
    } else if (matchKind === "descent") {
      actions.append(button(descentState() ? "Continua la discesa" : "Torna alla Discesa", reset, "primary"));
    } else if (matchKind === "brawl") {
      actions.append(button("Gioca ancora la Rissa", () => { const f = lastMatch.names[0]; reset(); startBrawl(f); }, "primary"), button("Torna alle modalità", reset));
    } else {
      actions.append(button("Rivincita", rematch, "primary"), button("Torna al menu principale", reset));
    }
    end.append(actions);
    end.classList.add(won ? "won" : "lost");
    if (resultShownFor !== lastMatch) { resultShownFor = lastMatch; end.classList.add("appear"); }
    arena.append(end);
  } else if (!cpu && selected) {
    if (selected.kind === "attack") {
      const ready = game.players[active].board.filter(u => attackTargets(game, u.uid).length).length;
      if (ready > selected.uids.length) side.append(button("Tutte", selectAllAttackers, "end-turn all"));
    }
    side.append(button("Annulla", () => { selected = null; render(); }, "end-turn cancel"));
  }
  else if (!cpu && mull) side.append(button("Conferma mano", () => { mulligan(game, [...replacements]); afterTurn(); }, "end-turn primary"));
  else if (!cpu) {
    const anyMove = game.players[active].hand.some((_, i) => canPlay(game, i)) || canUseHeroPower(game)
      || game.players[active].board.some(u => attackTargets(game, u.uid).length);
    const endBtn = button("Fine turno", () => { if (endTurn(game)) afterTurn(); }, `end-turn primary${anyMove ? "" : " done"}`);
    endBtn.disabled = Boolean(game.players[active].mustDiscard);
    side.append(endBtn);
  } else side.append(button("Turno avversario", () => {}, "end-turn waiting"));
  side.querySelector("button")?.toggleAttribute("disabled", cpu);
  if (game.players[view].peek !== null && game.players[view].peek === game.players[view].deck[0] && !mull) {
    myZone.append(element("p", t("In cima al mazzo: {card}", { card: byId.get(game.players[view].peek).name }), "peek"));
  }
  arena.append(enemyZone, veil, myZone);
  arena.classList.toggle("mulligan", mull);
  if (mull) {
    if (!cpu) arena.append(handRow(view));
    side.classList.add("inline");
    arena.append(side);
  } else {
    if (!finished) veil.append(side);
    // 0.1.55: i due mazzi in vista sul bordo destro, sopra e sotto «Fine turno» (più carte, più spessi)
    if (!finished) veil.append(deckStack(game.players[1 - view], "enemy"), deckStack(game.players[view], "mine"));
    // la tua mano resta sempre in vista, anche nel turno dell'avversario (scurita: non si può giocare);
    // con due giocatori sullo stesso telefono si vede solo la mano di chi sta giocando
    if (allow || (mode === "cpu" && !finished)) arena.append(handRow(view));
  }
  table.append(arena);
}

function showLog() {
  const body = element("div", undefined, "viewer-rules");
  body.append(element("h2", "Registro della partita"));
  const list = element("ol", undefined, "log");
  for (const entry of game.log.slice(-30)) list.append(element("li", entry));
  const close = button("Chiudi", () => viewer.close(), "primary");
  body.append(list, close);
  const wrap = element("div", undefined, "viewer-body single");
  wrap.append(body);
  viewer.replaceChildren(wrap);
  viewer.showModal();
  close.focus();
}

function previousTurn() {
  const starts = game.turnStarts ?? [];
  if (starts.length < 2) return [];
  return game.log.slice(starts.at(-2) + 1, starts.at(-1)).slice(-6);
}

// ---------- Storia ----------
async function playChapter(index, { skipScene = false } = {}) {
  const chapter = chapters[index];
  if (!chapter) return;
  const scene = scenes[index];
  if (!skipScene && scene?.before?.length) await playScene(scene.before, chapter);
  storyChapter = index;
  storyPick = index;
  mode = "cpu";
  level = chapter.level;
  startMatch([storyFaction, chapter.opponent], [storyDeck === "custom" ? playableDeck(storyFaction) : null, null], { lives: chapter.lives, env: heroFor(chapter.opponent)?.theme, heroes: [heroOption(storyHero), scene?.enemyHero ?? null] });
}

// ---------- Scene di dialogo della Storia ----------
// Mostra le battute una alla volta: un tocco completa la frase, un altro passa alla successiva.
function playScene(lines, chapter) {
  return new Promise(resolve => {
    const theme = heroFor(chapter?.opponent)?.theme ?? "hollow";
    const layer = element("div", undefined, "scene");
    layer.style.setProperty("--bg", `url("assets/sfondi/home-${theme}.webp")`);
    layer.setAttribute("role", "dialog");
    layer.setAttribute("aria-label", t(chapter?.title ?? "Storia"));
    const skip = button("Salta ›", () => finish(), "scene-skip");
    const title = element("div", chapter ? `${t("Capitolo {n}", { n: chapters.indexOf(chapter) + 1 })} · ${t(chapter.title)}` : "", "scene-title");
    const box = element("div", undefined, "scene-box");
    const face = element("div", undefined, "scene-face");
    const name = element("strong", undefined, "scene-name");
    const text = element("p", undefined, "scene-text");
    const hint = element("small", "Tocca per continuare", "scene-hint");
    box.append(face, name, text, hint);
    layer.append(title, skip, box);
    document.body.append(layer);
    let index = -1, typing = null, full = "";
    const me = heroWithId(storyHero) ?? heroFor(storyFaction);
    function show(i) {
      const [who, line] = lines[i];
      const person = cast[who] ?? { name: who };
      const narrator = who === "narratore";
      box.classList.toggle("narrator", narrator);
      box.classList.toggle("player", who === "tu");
      name.textContent = who === "tu" ? (me?.name ?? t("Tu")) : t(person.name);
      face.replaceChildren();
      face.style.backgroundImage = "";
      if (!narrator) {
        const src = who === "tu" ? me?.portrait : person.portrait;
        if (src) face.style.backgroundImage = `url("${src}")`;
        else if (person.card) { face.style.backgroundImage = `url("${illustrationFor(person.card)?.src}")`; face.classList.add("from-card"); }
      }
      face.classList.toggle("from-card", Boolean(person.card) && !narrator);
      full = t(line);
      text.textContent = "";
      let n = 0;
      clearInterval(typing);
      typing = setInterval(() => { n += 2; text.textContent = full.slice(0, n); if (n >= full.length) { clearInterval(typing); typing = null; } }, 24);
      box.classList.remove("enter"); void box.offsetWidth; box.classList.add("enter");
    }
    function next() {
      if (typing) { clearInterval(typing); typing = null; text.textContent = full; return; }
      index++;
      if (index >= lines.length) return finish();
      sound("select");
      show(index);
    }
    function finish() {
      clearInterval(typing);
      layer.classList.add("leaving");
      setTimeout(() => { layer.remove(); resolve(); }, 300);
    }
    layer.addEventListener("click", e => { if (e.target !== skip) next(); });
    next();
  });
}

function renderStory() {
  const panel = get("story");
  const cleared = storyProgress();
  storyPick ??= Math.min(cleared, chapters.length - 1);
  const head = element("div", undefined, "section-head");
  head.append(element("h2", `${t("Storia")} · ${t(storyTitle)}`), element("span", t("Capitoli superati {n}/{max}", { n: cleared, max: chapters.length }), "muted"));
  const list = element("ol", undefined, "chapter-list");
  chapters.forEach((chapter, i) => {
    if (i === 0 || i === actOneLength) list.append(element("li", t(i === 0 ? "Atto I · La Notte del Velo Spezzato" : "Atto II · La Marea sotto la Città"), "act-title"));
    const unlocked = isUnlocked(i);
    const state = t(i < cleared ? "✓ Superato" : unlocked ? "Disponibile" : "Bloccato");
    const item = element("li");
    const choose = button(`${i + 1}. ${t(chapter.title)} · ${state}`, () => { storyPick = i; renderStory(); });
    choose.disabled = !unlocked;
    choose.setAttribute("aria-pressed", storyPick === i);
    choose.classList.add("chapter-tile");
    choose.dataset.state = i < cleared ? "done" : unlocked ? "open" : "locked";
    choose.style.setProperty("--bg", `url("assets/sfondi/home-${heroFor(chapter.opponent)?.theme ?? "hollow"}.webp")`);
    item.append(choose);
    list.append(item);
  });
  const chapter = chapters[storyPick];
  const detail = element("article", undefined, "chapter");
  detail.style.setProperty("--bg", `url("assets/sfondi/home-${heroFor(chapter.opponent)?.theme ?? "hollow"}.webp")`);
  detail.append(element("h3", `${t("Capitolo {n}", { n: storyPick + 1 })} · ${t(chapter.title)}`), element("p", chapter.intro));
  const enemyHero = heroFor(chapter.opponent);
  detail.append(element("p", t("Avversario: {hero} ({faction}) · {level} · {enemy} PV contro i tuoi {mine}", { hero: enemyHero?.name ?? chapter.opponent, faction: chapter.opponent, level: t(chapter.level), enemy: chapter.lives[1], mine: chapter.lives[0] }), "muted"));
  const firstTime = storyPick >= cleared;
  const heroPrize = chapter.reward.hero && heroWithId(chapter.reward.hero);
  detail.append(element("p", firstTime ? t("Premio alla prima vittoria: {reward}", { reward: rewardText(chapter.reward) }) + (heroPrize ? t(" e il nuovo eroe {hero}", { hero: heroPrize.name }) : "") : "Capitolo già superato: puoi rigiocarlo per le Schegge della vittoria.", "reward-line"));
  // 0.1.55: scelta del mazzo come nei grandi giochi di carte: i tuoi mazzi e quelli predefiniti
  if (storyDeck === "custom" && !playableDeck(storyFaction)) storyDeck = "default";
  const pickFaction = element("div", undefined, "picker-box");
  const decks = element("div", undefined, "story-decks");
  decks.setAttribute("role", "list");
  for (const faction of factions) {
    const options = playableDeck(faction) ? ["custom", "default"] : ["default"];
    for (const kind of options) {
      const tile = button(undefined, () => {
        if (storyFaction !== faction) { storyFaction = faction; storyHero = heroesOf(faction, unlockedHeroes())[0]?.id ?? faction; }
        storyDeck = kind; sound("select"); renderStory();
      }, "story-deck");
      tile.dataset.faction = faction;
      tile.dataset.kind = kind;
      tile.setAttribute("aria-pressed", storyFaction === faction && storyDeck === kind);
      const img = element("img"); img.src = heroArt(faction); img.alt = ""; img.loading = "lazy";
      const ally = kind === "custom" ? playableDeck(faction)?.ally : null;
      tile.append(img, element("strong", ally ? `${t(faction)} + ${t(ally)}` : t(faction)), element("small", kind === "custom" ? "Il tuo mazzo" : "Mazzo predefinito"));
      decks.append(tile);
    }
  }
  pickFaction.append(element("h3", "Il tuo mazzo"), decks);
  if (heroesOf(storyFaction, unlockedHeroes()).length + lockedHeroesOf(storyFaction).length > 1)
    pickFaction.append(element("h3", "Il tuo eroe"), heroChoices(storyHero, hero => { storyFaction = hero.faction; storyHero = hero.id; sound("select"); renderStory(); }, undefined, storyFaction, true));
  const start = button("Gioca il capitolo", () => playChapter(storyPick), "primary");
  if (storyPick < cleared && scenes[storyPick]) {
    const again = button("Rivedi i dialoghi", async () => { await playScene(scenes[storyPick].before, chapter); await playScene(scenes[storyPick].after, chapter); });
    detail.append(again);
  }
  detail.append(pickFaction, start);
  const actOne = cleared >= actOneLength
    ? t("Atto I completato · Titolo {title}", { title: t(titles[finalReward.title].name) })
    : t("Premio dell’Atto I: {reward} e il titolo {title}", { reward: rewardText(finalReward), title: t(titles[finalReward.title].name) });
  const actTwo = cleared >= chapters.length
    ? t("Atto II completato · Titolo {title}", { title: t(titles[actTwoReward.title].name) })
    : t("Premio dell’Atto II: {reward} e il titolo {title}", { reward: rewardText(actTwoReward), title: t(titles[actTwoReward.title].name) });
  const final = element("p", `${actOne} · ${actTwo}`, "muted");
  panel.replaceChildren(head, list, detail, final);
}

// ---------- Missioni e profilo ----------
// Sentiero settimanale: 15 passi, uno per ogni missione riscattata; premi grandi ogni 5 passi e premio finale.
// ---------- Fase 7 · Missioni, Percorso ricompense e Imprese (pannello a schede) ----------
let questTab = "missioni";
let trackPage = null;
const untilText = date => {
  const ms = date - new Date();
  const h = Math.max(0, Math.floor(ms / 3600e3));
  return h >= 48 ? t("{n} giorni", { n: Math.ceil(h / 24) }) : t("{n} ore", { n: Math.max(1, h) });
};
function rewardChips(r) {
  const box = element("span", undefined, "rw");
  if (r.shards) { const c = element("span", undefined, "rw-chip shards"); c.append(shardIcon(), element("b", r.shards)); box.append(c); }
  if (r.packs) { const c = element("span", undefined, "rw-chip packs"); c.append(packArt(), element("b", `×${r.packs}`)); box.append(c); }
  if (r.title) { const c = element("span", undefined, "rw-chip title"); c.append(icon("crown"), element("b", t(titles[r.title]?.name ?? ""))); box.append(c); }
  return box;
}
function questTile(m, claimFn, xp) {
  const tile = element("article", undefined, `q-tile${m.claimed ? " claimed" : m.done ? " done" : ""}`);
  const top = element("div", undefined, "q-reward");
  top.append(rewardChips(m));
  if (xp) top.append(element("span", `+${xp} XP`, "q-xp"));
  const text = element("p", t(m.text, m.vars), "q-text");
  const bar = element("div", undefined, "q-bar");
  const fill = element("i"); fill.style.width = `${Math.round(m.value / m.goal * 100)}%`; bar.append(fill);
  bar.append(element("span", m.claimed ? t("Completata") : `${m.value}/${m.goal}`));
  bar.setAttribute("aria-label", `${t(m.text, m.vars)}: ${t("{n} su {max}", { n: m.value, max: m.goal })}`);
  tile.append(top, text, bar);
  if (m.done && !m.claimed) {
    const claim = button("Riscatta", () => {
      const got = claimFn(m.id);
      if (got) { sound("reward"); updateWallet(); showToast(t("Hai ottenuto {reward}.", { reward: rewardText(got) })); renderQuests(); }
    }, "primary q-claim");
    tile.append(claim);
  } else if (m.claimed) tile.append(element("span", "✓", "q-check"));
  return tile;
}
function questsPanel() {
  const all = currentMissions();
  const box = element("div", undefined, "q-pane");
  const tomorrow = new Date(); tomorrow.setHours(24, 0, 0, 0);
  const monday = new Date(); monday.setHours(0, 0, 0, 0); monday.setDate(monday.getDate() + ((8 - monday.getDay()) % 7 || 7));
  const row = (title, list, xp, until) => {
    const head = element("div", undefined, "q-row-head");
    head.append(element("h3", title), element("small", t("Nuove tra {time}", { time: untilText(until) }), "muted"));
    const grid = element("div", undefined, "q-grid");
    for (const m of list) grid.append(questTile(m, claimMission, xp));
    box.append(head, grid);
  };
  row("Giornaliere", all.daily, xpFor.daily, tomorrow);
  row("Settimanali", all.weekly, xpFor.weekly, monday);
  box.append(element("p", t("Ogni missione riscattata dà Schegge e esperienza per il Percorso ricompense. Contano le partite contro il computer e la Storia."), "muted q-note"));
  return box;
}
function trackPanel() {
  const st = trackState();
  const box = element("div", undefined, "q-pane track");
  const head = element("div", undefined, "tr-head");
  const lv = element("div", undefined, "tr-level");
  lv.append(element("small", "Livello"), element("b", st.level));
  const xp = element("div", undefined, "tr-xp");
  const bar = element("div", undefined, "q-bar big");
  const fill = element("i"); fill.style.width = `${Math.round(st.into / st.perLevel * 100)}%`; bar.append(fill);
  bar.append(element("span", st.level >= st.levels ? t("Percorso completato!") : t("{n}/{max} XP per il livello {l}", { n: st.into, max: st.perLevel, l: st.level + 1 })));
  xp.append(bar, element("small", t("Partita vinta +{w} XP · persa +{l} XP · missioni +{d}/+{k} XP · la stagione finisce tra {time}", { w: xpFor.win, l: xpFor.loss, d: xpFor.daily, k: xpFor.weekly, time: untilText(st.ends) }), "muted"));
  head.append(lv, xp);
  // pagine da 6 livelli, come un sentiero sulla mappa
  const perPage = 6, pages = Math.ceil(st.levels / perPage);
  const firstReady = st.rewards.find(r => r.ready)?.level;
  if (trackPage === null) trackPage = Math.floor(((firstReady ?? Math.max(1, st.level + 1)) - 1) / perPage);
  trackPage = Math.max(0, Math.min(pages - 1, trackPage));
  const path = element("ol", undefined, "tr-path");
  for (const r of st.rewards.slice(trackPage * perPage, trackPage * perPage + perPage)) {
    const node = element("li", undefined, `tr-node${r.final ? " final" : r.packs ? " big" : ""}${r.claimed ? " claimed" : r.ready ? " ready" : r.reached ? "" : " locked"}`);
    node.append(element("span", r.level, "tr-num"));
    const prize = element("div", undefined, "tr-prize");
    prize.append(r.final ? icon("crown") : r.packs ? packArt("pack-art-big") : shardIcon("shard-art big"), rewardChips(r));
    node.append(prize);
    if (r.ready) node.append(button("Riscatta", () => {
      const got = claimTrackReward(r.level);
      if (got) { sound("reward"); updateWallet(); showToast(t("Hai ottenuto {reward}.", { reward: rewardText(got) + (got.title ? ` + ${t(titles[got.title].name)}` : "") })); renderQuests(); }
    }, "primary tr-claim"));
    else node.append(element("small", r.claimed ? "✓" : t("Livello {n}", { n: r.level }), "tr-state"));
    path.append(node);
  }
  const nav = element("div", undefined, "tr-nav");
  const prev = button("‹", () => { trackPage--; renderQuests(); }, "tr-arrow"); prev.disabled = trackPage === 0;
  const next = button("›", () => { trackPage++; renderQuests(); }, "tr-arrow"); next.disabled = trackPage >= pages - 1;
  prev.setAttribute("aria-label", t("Pagina precedente")); next.setAttribute("aria-label", t("Pagina successiva"));
  nav.append(prev, element("small", t("Pagina {n} di {max}", { n: trackPage + 1, max: pages })), next);
  box.append(head, path, nav, element("p", "Gratis per tutti: una nuova stagione ogni mese. Buste ogni 5 livelli, premio finale e titolo al livello 30.", "muted q-note"));
  return box;
}
function achievementsPanel() {
  const profile = loadProfile();
  const list = currentAchievements(profile);
  const box = element("div", undefined, "q-pane");
  const head = element("div", undefined, "q-row-head");
  head.append(element("h3", "Imprese"), element("small", t("{n}/{max} completate", { n: list.filter(a => a.done).length, max: list.length }), "muted"));
  const grid = element("div", undefined, "q-grid wide");
  for (const a of list) grid.append(questTile(a, claimAchievement));
  const titlesLine = element("p", profile.titles.length ? t("Titoli: {list}", { list: profile.titles.map(id => t(titles[id]?.name)).join(", ") }) : "Nessun titolo ancora: completa il tutorial, la Storia e il Percorso ricompense.", "muted q-note");
  box.append(head, grid, titlesLine);
  return box;
}
function renderQuests() {
  const panel = get("quests");
  panel.classList.add("q-panel");
  const head = element("div", undefined, "q-title");
  head.append(element("h2", { missioni: "Missioni", percorso: "Percorso ricompense", imprese: "Imprese" }[questTab]));
  const tabs = element("nav", undefined, "q-tabs");
  tabs.setAttribute("aria-label", t("Sezioni delle missioni"));
  const now = new Date();
  const m = currentMissions(now);
  const counts = {
    missioni: [...m.daily, ...m.weekly].filter(x => x.done && !x.claimed).length,
    percorso: trackState(now).rewards.filter(r => r.ready).length,
    imprese: currentAchievements().filter(a => a.done && !a.claimed).length,
  };
  for (const [id, label, ic] of [["missioni", "Missioni", "scroll"], ["percorso", "Percorso", "crown"], ["imprese", "Imprese", "shield"]]) {
    const b = button(undefined, () => { questTab = id; renderQuests(); }, "q-tab");
    b.id = `qtab-${id}`;
    b.setAttribute("aria-pressed", questTab === id);
    b.append(icon(ic), element("span", label));
    if (counts[id]) b.append(element("b", counts[id], "nav-badge"));
    tabs.append(b);
  }
  const pane = questTab === "percorso" ? trackPanel() : questTab === "imprese" ? achievementsPanel() : questsPanel();
  const body = element("div", undefined, "q-body");
  body.append(head, pane);
  panel.replaceChildren(tabs, body);
}

// ---------- Altre modalità: Discesa nel Velo e Rissa della settimana ----------
function hashText(text) { let h = 2166136261; for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; }
const weeklyBrawl = () => brawls[hashText(weekKey()) % brawls.length];

function renderExtraModes() {
  const box = get("extra-modes");
  box.replaceChildren(element("h2", "Altre modalità"));
  const tile = (kind, iconName, title, text, extra) => {
    const b = button(undefined, () => openModes(kind), `mode-tile ${kind}`);
    b.append(icon(iconName), element("strong", title), element("small", text));
    if (extra) b.append(element("span", extra, "mode-tag"));
    return b;
  };
  const run = descentState();
  const fair = fairRecord(), fairSaved = savedFair();
  box.append(
    tile("fiera", "candle", "La Fiera del Velo", "Otto campioni, un Banco di creature e combattimenti automatici. Resta l’ultimo in piedi.",
      fairSaved ? t("In corso: turno {n}", { n: fairSaved.turn }) : fair.best ? t("Miglior piazzamento: {n}°", { n: fair.best }) : t("Novità")),
    tile("descent", "skull", "Discesa nel Velo", "Vittorie di fila contro avversari sempre più forti. Tre sconfitte e finisce.",
      run ? t("In corso: {w} vittorie", { w: run.wins }) : descentBest() ? t("Record: {n} vittorie", { n: descentBest() }) : ""),
    tile("brawl", "moon", "Rissa della settimana", t("Questa settimana: {name}", { name: t(weeklyBrawl().name) }),
      loadProfile().brawlWeek === weekKey() ? t("Premio della settimana ottenuto") : t("Prima vittoria: 1 busta + 100 Schegge")),
  );
}

// Profilo e statistiche: partite, vittorie per fazione, eroe e modalità, carte più giocate e record.
function renderProfile() {
  const panel = get("profile-view");
  const profile = loadProfile();
  const lt = lifetimeStats(profile);
  const pct = (won, played) => played ? Math.round(won / played * 100) : 0;
  const head = element("div", undefined, "section-head");
  head.append(element("h2", "Profilo e statistiche"), button("Indietro", () => showSection("match")));
  const box = (title, ...children) => { const b = element("section", undefined, "quest-block stat-block"); b.append(element("h3", title), ...children); return b; };
  const tile = (value, label) => { const d = element("div", undefined, "stat-tile"); d.append(element("b", String(value)), element("small", label)); return d; };
  const tiles = element("div", undefined, "stat-tiles");
  const played = profile.stats.played, won = profile.stats.won;
  tiles.append(
    tile(played, "Partite"), tile(won, "Vittorie"), tile(`${pct(won, played)}%`, "Vittorie su partite"),
    tile(lt.streak, "Serie attuale"), tile(lt.bestStreak, "Serie migliore"),
    tile(lt.fastestWin ? t("{n} turni", { n: lt.fastestWin }) : "—", "Vittoria più rapida"));
  // barre per fazione / eroe / modalità
  const bars = rows => {
    const ul = element("ul", undefined, "stat-bars");
    if (!rows.length) ul.append(element("li", "Nessuna partita ancora.", "muted"));
    for (const r of rows) {
      const li = element("li");
      if (r.img) { const img = element("img"); img.src = r.img; img.alt = ""; li.append(img); }
      const text = element("div");
      text.append(element("strong", r.label), element("small", t("{won} vittorie su {played} · {pct}%", { won: r.won, played: r.played, pct: pct(r.won, r.played) })));
      const bar = element("i", undefined, "stat-bar");
      bar.style.setProperty("--p", `${pct(r.won, r.played)}%`);
      text.append(bar);
      li.append(text);
      ul.append(li);
    }
    return ul;
  };
  const factionRows = factions.map(f => ({ label: f, img: heroFor(f)?.portrait, ...(lt.byFaction[f] ?? { played: 0, won: 0 }) }));
  const heroRows = Object.entries(lt.byHero).map(([id, r]) => ({ label: heroWithId(id)?.name ?? id, img: heroWithId(id)?.portrait, ...r })).sort((a, b) => b.played - a.played);
  const kindNames = { normal: "Partite normali", story: "Storia", descent: "Discesa nel Velo", brawl: "Rissa della settimana", fiera: "La Fiera del Velo" };
  const kindRows = Object.entries(kindNames).map(([k, label]) => ({ label, ...(lt.byKind[k] ?? { played: 0, won: 0 }) }));
  // carte più giocate
  const top = Object.entries(lt.cards).map(([id, n]) => [Number(id), n]).filter(([id]) => byId.has(id) && id !== essenceShardId).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const topList = element("div", undefined, "stat-cards");
  if (!top.length) topList.append(element("p", "Gioca qualche partita contro il computer per vedere le tue carte preferite.", "muted"));
  for (const [id, n] of top) {
    const c = byId.get(id);
    const art = illustrationFor(id);
    const b = button(undefined, () => showCard(c), "stat-card");
    b.append(art ? cardFace(c, art, {}, { thumb: true }) : element("span", c.name), element("small", t("giocata {n} volte", { n })));
    b.setAttribute("aria-label", `${c.name}: ${t("giocata {n} volte", { n })}`);
    topList.append(b);
  }
  const { have, max } = collectionProgress();
  const records = element("div", undefined, "stat-tiles");
  records.append(
    tile(descentBest(profile), "Record della Discesa"), tile(storyProgress(profile), "Capitoli della Storia"),
    tile(lt.kills ?? 0, "Creature distrutte"), tile(lt.heroDamage ?? 0, "Danni agli eroi"),
    tile(lt.spells ?? 0, "Incantesimi lanciati"), tile(lt.hardWins ?? 0, "Vittorie a Difficile"),
    tile(`${have}/${max}`, "Collezione"), tile(currentAchievements(profile).filter(a => a.done).length + "/" + currentAchievements(profile).length, "Obiettivi"));
  const titleList = element("p", profile.titles.length ? profile.titles.map(id => t(titles[id]?.name)).join(" · ") : "Nessun titolo ancora: completa il tutorial e la Storia.", profile.titles.length ? "stat-titles" : "muted");
  panel.replaceChildren(head,
    box("Riepilogo", tiles),
    box("Fazioni", bars(factionRows)),
    box("Eroi", bars(heroRows)),
    box("Modalità", bars(kindRows)),
    box("Carte più giocate", topList),
    box("Record", records),
    box("Titoli", titleList),
    element("p", "Le statistiche dettagliate contano le partite contro il computer da questa versione in poi.", "muted"));
  mountIcons(panel);
}

function openModes(kind) {
  showSection("modes-view");
  if (kind === "fiera") renderFairLobby(get("modes-view"), () => showSection("match"));
  else if (kind === "descent") renderDescent(); else renderBrawl();
  firstVisit(kind);
}

// Presentazione che compare la prima volta che si apre una modalità.
const introductions = {
  fiera: { icon: "candle", title: "La Fiera del Velo", lines: [
    "Otto campioni si sfidano: tu e sette avversari del computer.",
    "A ogni turno compri creature al Banco con gli oboli e le sistemi nel tuo campo.",
    "Poi le creature combattono da sole contro un altro campione: chi perde, perde punti vita.",
    "Tre copie della stessa creatura diventano una versione Ascesa, più forte. Resta l’ultimo in piedi!",
  ] },
  descent: { icon: "skull", title: "Discesa nel Velo", lines: [
    "Scegli una fazione e affronta una partita dopo l’altra con il suo mazzo.",
    "Dopo ogni vittoria aggiungi al mazzo 1 carta su 3: il mazzo cresce con te.",
    "Gli avversari diventano più forti e hanno più punti vita a ogni vittoria.",
    "Alla terza sconfitta la discesa finisce: più vittorie, più Schegge (e buste dalle 5 vittorie). Puoi interromperla e riprenderla quando vuoi.",
  ] },
  brawl: { icon: "moon", title: "Rissa della settimana", lines: [
    "Ogni settimana una regola speciale diversa cambia il modo di giocare.",
    "Scegli una fazione e affronta il computer con quella regola.",
    "Ogni vittoria dà Schegge; vincere le Risse fa avanzare anche gli Obiettivi.",
  ] },
};
function firstVisit(kind) {
  const info = introductions[kind];
  const key = `veilbreak-visto-${kind}`;
  try { if (!info || localStorage.getItem(key)) return; localStorage.setItem(key, "1"); } catch { return; }
  const layer = element("div", undefined, "mode-intro");
  layer.setAttribute("role", "dialog");
  layer.setAttribute("aria-label", t(info.title));
  const box = element("div", undefined, "mode-intro-box");
  box.append(icon(info.icon), element("h3", info.title));
  const list = element("ul");
  for (const line of info.lines) list.append(element("li", line));
  box.append(list, button("Ho capito", () => layer.remove(), "primary"));
  layer.append(box);
  layer.addEventListener("click", event => { if (event.target === layer) layer.remove(); });
  document.body.append(layer);
  mountIcons(layer);
}

function factionPicker(onPick, label) {
  const grid = element("div", undefined, "mode-factions");
  for (const faction of factions) {
    const b = button(undefined, () => onPick(faction), "mode-faction");
    const img = element("img"); img.src = heroFor(faction)?.portrait ?? ""; img.alt = "";
    b.append(img, element("strong", faction), element("small", t(label)));
    b.dataset.faction = faction;
    grid.append(b);
  }
  return grid;
}

function renderDescent(message = "") {
  const panel = get("modes-view");
  const run = descentState();
  const head = element("div", undefined, "section-head");
  head.append(element("h2", "Discesa nel Velo"), button("‹ Indietro", () => showSection("match")));
  const status = element("p", message, "reward-line"); status.setAttribute("role", "status");
  const parts = [head, status];
  if (!run) {
    parts.push(element("p", "Scegli una fazione: parti dal suo mazzo predefinito. Dopo ogni vittoria scegli una carta su tre da aggiungere al mazzo. Gli avversari diventano più forti a ogni vittoria. Alla terza sconfitta la discesa finisce e ricevi Schegge (e buste dalle 5 vittorie in su).", "muted"));
    if (descentBest()) parts.push(element("p", t("Il tuo record: {n} vittorie.", { n: descentBest() })));
    parts.push(factionPicker(faction => { startDescent(faction); sound("select"); renderDescent(); }, "Inizia la discesa"));
  } else if (run.choices) {
    parts.push(element("h3", t("Vittoria n. {n}! Scegli una carta da aggiungere al mazzo", { n: run.wins })));
    const grid = element("div", undefined, "descent-choices");
    for (const id of run.choices) {
      const c = byId.get(id); const art = illustrationFor(id);
      const b = button(undefined, () => { pickDescentCard(id); sound("reward"); renderDescent(t("{card} aggiunta al mazzo.", { card: c.name })); }, "descent-choice");
      b.setAttribute("aria-label", c.name);
      b.dataset.card = id;
      b.append(art ? cardFace(c, art, {}, { thumb: true }) : drawCard(c));
      grid.append(b);
    }
    parts.push(grid, button("Non aggiungere nulla", () => { skipDescentCard(); renderDescent(); }));
  } else {
    const info = element("div", undefined, "descent-status");
    const hearts = element("span", undefined, "descent-hearts");
    for (let i = 0; i < maxLosses; i++) hearts.append(element("i", i < maxLosses - run.losses ? "♥" : "♡"));
    info.append(element("strong", t("{f} · {w} vittorie", { f: run.faction, w: run.wins })), hearts, element("small", t("Mazzo di {n} carte", { n: run.deck.length })));
    const rival = run.rival;
    const next = element("div", undefined, "descent-next");
    next.append(element("h3", "Prossimo avversario"), element("p", t("{f} · {level} · {life} punti vita", { f: rival.faction, level: t(rival.level), life: rival.life })));
    const actions = element("div", undefined, "actions");
    actions.append(button("Combatti", () => playDescent(), "primary"), button("Vedi mazzo", () => showDeck(run.faction, run.deck, null)),
      button("Abbandona", () => { if (confirm(t("Vuoi davvero chiudere la discesa? Riceverai il premio per le vittorie ottenute."))) { const r = abandonDescent(); renderDescent(r?.reward ? descentRewardText(r.reward) : ""); renderExtraModes(); } }));
    parts.push(info, next, actions);
  }
  panel.replaceChildren(...parts);
}

const descentRewardText = r => t("Discesa finita con {w} vittorie: {reward}.", { w: r.wins, reward: rewardText(r) });

function playDescent() {
  const run = descentState();
  if (!run) return renderDescent();
  mode = "cpu"; level = run.rival.level; storyChapter = null;
  startMatch([run.faction, run.rival.faction], [null, null], { kind: "descent", decks: [run.deck, null], lives: [rules.maxLife, run.rival.life] });
  matchExtras = won => {
    const result = recordDescent(won);
    const extra = { descentWins: (descentState()?.wins ?? result?.reward?.wins ?? 0) };
    if (result?.ended) outcome.lines.push(descentRewardText(result.reward));
    else if (won) outcome.lines.push(t("Discesa: {w} vittorie. Scegli la tua nuova carta!", { w: descentState().wins }));
    else outcome.lines.push(t("Discesa: ti restano {n} vite.", { n: maxLosses - descentState().losses }));
    renderExtraModes();
    return extra;
  };
}

function renderBrawl(message = "") {
  const panel = get("modes-view");
  const rule = weeklyBrawl();
  const head = element("div", undefined, "section-head");
  head.append(element("h2", "Rissa della settimana"), button("‹ Indietro", () => showSection("match")));
  const status = element("p", message, "reward-line"); status.setAttribute("role", "status");
  const card = element("div", undefined, "brawl-rule");
  card.append(icon("moon"), element("strong", rule.name), element("p", rule.text));
  const done = loadProfile().brawlWeek === weekKey();
  card.append(element("small", done ? "Hai già ottenuto il premio di questa settimana: puoi continuare a giocare per divertimento." : "Prima vittoria della settimana: 1 busta e 100 Schegge.", "muted"));
  const note = element("p", "La regola cambia ogni lunedì. Si gioca contro il computer a livello Normale.", "muted");
  panel.replaceChildren(head, status, card, note, factionPicker(startBrawl, rule.id === "chaos" ? "Mazzo casuale" : "Gioca la Rissa"));
}

function startBrawl(faction) {
  const rule = weeklyBrawl();
  const rivals = factions.filter(f => f !== faction);
  const rival = rivals[Math.floor(Math.random() * rivals.length)];
  mode = "cpu"; level = "Normale"; storyChapter = null;
  const decks = rule.id === "chaos" ? [chaosDeck(), chaosDeck()] : [playableDeck(faction)?.cards ?? null, null];
  startMatch([faction, rival], [null, null], { kind: "brawl", brawl: rule.id, decks });
  matchExtras = won => {
    const profile = loadProfile();
    if (won && profile.brawlWeek !== weekKey()) {
      profile.brawlWeek = weekKey();
      const reason = t("Rissa della settimana");
      addPacks(1, reason, profile); addShards(100, reason, profile);
      outcome.lines.push(t("Premio della Rissa: 1 busta e 100 Schegge"));
    }
    renderExtraModes();
    return { brawl: true };
  };
}

// ---------- Buste ----------
let shopTab = "evidenza";
// Busta decorata: ogni set e ogni fazione ha la sua confezione (colori, simbolo, nome del set).
// Fase 6: buste in stile «carta da collezione»: cornice del colore della fazione con bordo d'argento,
// stemma pentagonale in alto a sinistra, ritratto al centro, nastro di pergamena con il nome e gemma.
const packStyles = {
  busta: { cls: "pack-velo pack-art-img", set: "Il Velo Spezzato", icon: "veil", img: "assets/buste/velo.webp" },
  scorta: { cls: "pack-velo pack-art-img", set: "Il Velo Spezzato", icon: "veil", img: "assets/buste/velo.webp" },
  archivi: { cls: "pack-archivi pack-art-img", set: "Gli Archivi del Velo", icon: "book", img: "assets/buste/archivi.webp" },
  leggenda: { cls: "pack-reliquia pack-art-img", set: "Reliquiario Leggendario", icon: "crown", img: "assets/buste/reliquia.webp" },
  venezia: { cls: "pack-venice pack-art-img", set: "Venezia Sommersa", icon: "mask", img: "assets/miniature/busta-venezia.webp" },
};
const factionIcon = { hollow: "crown", neon: "bolt", saints: "candle", undercity: "chain", venice: "mask" };
function packVisual(offer, size = "") {
  const hero = offer?.faction ? heroFor(offer.faction) : null;
  const theme = hero?.theme ?? null;
  const style = hero
    ? { cls: `pack-faction pack-${theme} pack-art-img`, set: offer.faction, icon: factionIcon[theme] ?? "veil", portrait: hero.portrait, img: `assets/buste/${theme}.webp` }   // fase 7: busta illustrata (tools/crea_buste.cjs)
    : packStyles[offer?.id] ?? packStyles.busta;
  const pack = element("div", undefined, `pack ${style.cls} ${size}`.trim());
  pack.setAttribute("aria-hidden", "true");
  if (style.scene) pack.style.setProperty("--scene", `url("${style.scene}")`);
  if (style.img) pack.style.setProperty("--pack-img", `url("${style.img}")`);
  const badge = element("span", undefined, "pack-badge");
  badge.append(icon(style.icon));
  pack.append(badge, element("span", "VEILBREAK", "pack-brand"));
  const seal = element("div", undefined, "pack-seal");
  if (style.portrait) { const img = element("img"); img.src = style.portrait; img.alt = ""; img.decoding = "async"; seal.append(img); }
  else seal.append(icon(style.icon));
  const ribbon = element("span", undefined, "pack-ribbon");
  ribbon.append(element("span", style.set, "pack-set"));
  pack.append(seal, ribbon, element("i", undefined, "pack-gem"), element("i", undefined, "pack-shine"));
  return pack;
}

// ---------- Fase 7 · Apertura animata delle buste ----------
// La busta trema, si strappa con un lampo; le carte volano fuori coperte a ventaglio e si girano una alla volta
// (o toccandole). Il colore della luce dice la rarità; la Leggendaria ha una pioggia d'oro.
const rarityGlow = { Common: "#e8e8e8", Uncommon: "#5dff6a", Rare: "#4a9bff", Epic: "#c45bff", Legendary: "#ffb23d" };
function openPackFx(results, offerId = "busta") {
  return new Promise(resolve => {
    const quick = document.body.classList.contains("energy-save") || navigator.webdriver;
    const layer = element("div", undefined, "pack-fx");
    layer.setAttribute("role", "dialog");
    layer.setAttribute("aria-label", t("Busta aperta"));
    const offer = packOffers.find(o => o.id === offerId) ?? { id: "busta" };
    const pack = packVisual(offer, "fx-pack");
    const burst = element("div", undefined, "fx-burst");
    const fan = element("div", undefined, "fx-fan");
    const done = button("Fatto", () => { layer.classList.add("leaving"); setTimeout(() => { layer.remove(); resolve(); }, 250); }, "primary fx-done");
    done.hidden = true;
    const hint = element("small", "Tocca le carte per girarle", "fx-hint");
    hint.hidden = true;
    layer.append(burst, pack, fan, hint, done);
    document.body.append(layer);
    let flipped = 0;
    const flip = (slot, r) => {
      if (slot.classList.contains("open")) return;
      const c = byId.get(r.id);
      slot.classList.add("open");
      slot.style.setProperty("--glow", rarityGlow[c.rarity] ?? "#fff");
      if (c.rarity === "Legendary") { sound("win"); slot.classList.add("legendary"); layer.classList.add("gold"); buzz?.(60, "heavy"); }
      else sound(c.rarity === "Epic" ? "reward" : "select");
      if (++flipped === results.length) { done.hidden = false; hint.hidden = true; done.focus(); }
    };
    const start = () => {
      sound("pack");
      layer.classList.add("torn");
      results.forEach((r, i) => {
        const c = byId.get(r.id);
        const slot = button(undefined, () => flip(slot, r), `fx-card rar-${c.rarity}`);
        slot.style.setProperty("--i", i);
        slot.style.setProperty("--off", i - (results.length - 1) / 2);
        slot.setAttribute("aria-label", t("Gira la carta"));
        const back = element("span", undefined, "fx-back");
        const front = element("span", undefined, "fx-front");
        const art = illustrationFor(c.id);
        front.append(art?.circles ? cardFace(c, art, {}, { thumb: true }) : drawCard(c, { art: "full" }));
        front.append(element("b", r.newCopy ? t("Nuova!") : t("+{n} Schegge", { n: r.shards }), `fx-tag${r.newCopy ? " new" : ""}`));
        slot.append(back, front);
        fan.append(slot);
      });
      hint.hidden = false;
      // si girano da sole una dopo l'altra (le Leggendarie per ultime, per la sorpresa)
      const order = [...fan.children].map((el, i) => [el, results[i]]).sort((a, b) => (a[1] && byId.get(a[1].id).rarity === "Legendary") - (b[1] && byId.get(b[1].id).rarity === "Legendary"));
      order.forEach(([el, r], k) => setTimeout(() => flip(el, r), (quick ? 120 : 1100) + k * (quick ? 60 : 650)));
    };
    setTimeout(start, quick ? 50 : 900);
  });
}

// ---------- Fase 7 · Negozio a schede (In evidenza, Buste, Fazioni, Dorsi) ----------
function drawShop() {
  const shop = get("shop");
  shop.classList.add("shop-v2");
  const profile = loadProfile();
  const { have, max } = collectionProgress();
  if (!["evidenza", "buste", "fazioni", "dorsi"].includes(shopTab)) shopTab = "evidenza";
  // barra in alto: monete, scorta di buste e apertura sempre a portata di mano
  const bar = element("div", undefined, "shop-bar");
  const title = element("h2", "Negozio");
  const coins = element("span", undefined, "shop-coins"); coins.append(shardIcon(), element("b", profile.shards), element("small", "Schegge"));
  const nPacks = totalPacks(profile);
  const stock = element("span", undefined, "shop-coins packs"); stock.append(packArt(), element("b", nPacks), element("small", nPacks === 1 ? "busta" : "buste"));
  bar.append(title, coins, stock);
  // 0.1.55: le carte trovate vanno nella Collezione; nel Negozio non restano in evidenza
  const showResult = async (cardsWon, offerId = "busta") => {
    updateWallet();
    await openPackFx(cardsWon, offerId);   // fase 7: apertura animata
    drawShop();
    showToast(t("Le carte trovate sono nella tua Collezione."));
  };
  const openFromStock = id => { const r = openPack(Math.random, loadProfile(), id); if (r) showResult(r, id); };
  // schede a sinistra
  const tabs = element("nav", undefined, "shop-tabs-v");
  for (const [id, label, ico] of [["evidenza", "In evidenza", "crown"], ["buste", "Buste", "pack"], ["fazioni", "Fazioni", "shield"], ["dorsi", "Dorsi delle carte", "cards"]]) {
    const b = button(undefined, () => { shopTab = id; drawShop(); }, "shop-tab");
    b.id = `stab-${id}`;
    b.setAttribute("aria-pressed", shopTab === id);
    b.append(icon(ico), element("span", label));
    tabs.append(b);
  }
  const body = element("div", undefined, "shop-body");
  // le tue buste: si aprono quando vuoi tu
  const shelf = element("section", undefined, "shop-stock");
  shelf.append(element("h3", "Le tue buste"));
  const owned = packStock(profile);
  if (!owned.length) shelf.append(element("p", "Non hai buste da aprire. Comprane una qui sotto o guadagnala giocando.", "muted"));
  else {
    const row = element("div", undefined, "stock-row");
    for (const { id, count } of owned) {
      const offer = packOffers.find(o => o.id === id) ?? packOffers[0];
      const item = element("article", undefined, "stock-pack");
      item.dataset.pack = id;
      const art = element("div", undefined, "offer-stage");
      art.append(packVisual(offer, "offer-art"), element("span", `×${count}`, "offer-count"));
      const name = offer.faction ? `${t("Busta")}: ${t(offer.faction)}` : t(id === "scorta" ? "Busta del Velo" : offer.name);
      item.append(art, element("strong", name), button(t("Apri"), () => openFromStock(id), "primary stock-open"));
      row.append(item);
    }
    shelf.append(row);
  }
  body.append(shelf);
  const offerTile = (offer, extra = "") => {
    const tile = element("article", undefined, `offer${offer.legendary ? " legendary" : ""}${offer.faction ? " faction" : ""} ${extra}`.trim());
    if (offer.faction) tile.dataset.faction = offer.faction;
    const name = offer.faction ? `${t("Busta")}: ${t(offer.faction)}` : t(offer.name);
    const buy = button(undefined, () => {
      const r = buyOffer(offer.id);
      if (!r) return;
      sound("reward"); updateWallet();
      showToast(r.stored === 1 ? t("Busta aggiunta a «Le tue buste»: aprila quando vuoi.") : t("Aggiunte alla tua scorta: {n} buste.", { n: r.stored }));
      drawShop();
    }, "primary shop-price");
    buy.append(shardIcon(), element("span", offer.price));
    buy.disabled = profile.shards < offer.price;
    buy.setAttribute("aria-label", t("Compra {name} per {n} Schegge", { name, n: offer.price }));
    const art = element("div", undefined, "offer-stage");
    art.append(packVisual(offer, "offer-art"));
    if (offer.count > 1) art.append(element("span", `×${offer.count}`, "offer-count"));
    tile.append(art, element("strong", name), element("small", offer.text), element("small", "Va nelle tue buste", "offer-note"), buy);
    return tile;
  };
  const section = (title, note) => { const h = element("div", undefined, "shop-sec"); h.append(element("h3", title)); if (note) h.append(element("small", note, "muted")); return h; };
  if (shopTab === "evidenza") {
    // la novità grande in alto (come la vetrina dei grandi giochi di carte), poi le offerte migliori
    const hero = packOffers.find(o => o.id === "venezia");
    const banner = element("article", undefined, "shop-feature");
    banner.dataset.faction = "Carnevale degli Annegati";
    const img = element("img", undefined, "shop-feature-art"); img.src = "assets/ambientazioni/venice.webp"; img.alt = "";
    const text = element("div", undefined, "shop-feature-text");
    text.append(element("span", "Novità", "shop-new"), element("strong", "Venezia Sommersa"), element("p", "Il Carnevale degli Annegati: 30 carte nuove con Maschera, Acqua alta e Missione."));
    banner.append(img, text, offerTile(hero, "in-feature"));
    body.append(banner, section("Offerte"));
    const grid = element("div", undefined, "offer-grid");
    for (const id of ["scorta", "leggenda", "busta"]) grid.append(offerTile(packOffers.find(o => o.id === id)));
    body.append(grid);
  } else if (shopTab === "buste") {
    body.append(section("Buste di carte", "Ogni busta contiene 5 carte. Le copie oltre il massimo giocabile (3, o 1 per le Leggendarie) diventano Schegge."));
    const grid = element("div", undefined, "offer-grid");
    for (const offer of packOffers.filter(o => !o.faction)) grid.append(offerTile(offer));
    body.append(grid);
  } else if (shopTab === "fazioni") {
    body.append(section("Buste di una fazione", "5 carte tutte della stessa fazione: per completare il mazzo che preferisci."));
    const grid = element("div", undefined, "offer-grid");
    for (const offer of packOffers.filter(o => o.faction)) grid.append(offerTile(offer));
    body.append(grid);
  } else {
    body.append(section("Dorsi delle carte", "I dorsi cambiano il retro delle tue carte in partita e delle buste nel Negozio."));
    const grid = element("div", undefined, "offer-grid backs");
    const mine = ownedBacks(profile);
    for (const back of cardBacks) {
      const tile = element("article", undefined, `offer back-tile${currentBack(profile) === back.id ? " equipped" : ""}`);
      const art = element("img", undefined, "offer-art"); art.src = backSrc(back.id, true); art.alt = "";
      tile.append(art, element("strong", back.name));
      let action;
      if (currentBack(profile) === back.id) action = element("span", "In uso", "offer-note equipped-note");
      else if (mine.includes(back.id)) action = button("Usa", () => { setBack(back.id); applyCardBack(); drawShop(); });
      else {
        action = button(t("{n} Schegge", { n: back.price }), () => { if (buyBack(back.id)) { sound("reward"); applyCardBack(); updateWallet(); drawShop(); } }, "primary");
        action.disabled = profile.shards < back.price;
      }
      tile.append(action);
      grid.append(tile);
    }
    body.append(grid);
  }
  body.append(element("p", t("Le Schegge si guadagnano giocando: vittorie, missioni, Percorso ricompense, Storia e tutorial. Collezione {n}/{max}.", { n: have, max }), "muted shop-foot"));
  const layout = element("div", undefined, "shop-layout");
  layout.append(tabs, body);
  shop.replaceChildren(bar, layout);
}

// Nell'app Android i file sono già sul telefono: il service worker serve solo nel browser.
// Fase 6: quando esce una versione nuova compare il popup con AGGIORNA ORA.
if (!window.Capacitor && "serviceWorker" in navigator && location.protocol.startsWith("http")) watchWebUpdates("./sw.js");
if (window.Capacitor?.isNativePlatform?.()) setTimeout(offerApkUpdate, 2500);
// solo nei test automatici: richiamare gli effetti per fotografarli
if (navigator.webdriver) window.__vb = {
  legend: id => legendaryEntrance(byId.get(id), 0),
  impact: (faction, selector) => impactFx(document.querySelector(selector), faction),
  face: id => { const c = byId.get(id); return cardFace(c, illustrationFor(id), {}, { className: "viewer-art" }); },
  packFx: ids => openPackFx(ids.map(id => ({ id, newCopy: true, shards: 0 }))),
  shards: n => { addShards(n, "prova"); updateWallet(); },
  game: () => game, render: () => render(),
};
renderExtraModes();
setupFiera({ cardFace, sound, buzz, playMusic, updateWallet, speed, back: () => { renderExtraModes(); openModes("fiera"); } });
showSection("match");
// Fase 6: dopo un aggiornamento, «Novità di questa versione» (una volta sola, dopo l'introduzione)
if (introEnabled() && !navigator.webdriver) playIntro({ onEnter: () => { playMusic(musicTheme()); setTimeout(showNewsAfterUpdate, 600); } });
else setTimeout(showNewsAfterUpdate, 900);
get("news-open").onclick = async () => { get("settings-panel").close?.(); showChangelog((await loadChangelog()).slice(0, 5), { title: t("Novità") }); };
// interfaccia pronta (e introduzione già sopra): via la copertina di avvio
{
  const boot = document.getElementById("boot");
  if (boot) requestAnimationFrame(() => { boot.classList.add("gone"); setTimeout(() => boot.remove(), 400); });
}
