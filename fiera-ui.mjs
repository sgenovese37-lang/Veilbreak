// La Fiera del Velo: schermate (ingresso, scelta dell'eroe, Banco, combattimento, classifica finale).
// Il motore è in fiera.mjs, gli avversari in fiera-ia.mjs. app.mjs passa con setupFiera le funzioni che servono
// (disegno delle carte, suoni, musica, aggiornamento delle Schegge, ritorno al menu).
import { t } from "./i18n.mjs";
import { icon, mountIcons } from "./icons.mjs";
import { heroWithId } from "./heroes.mjs";
import { loadProfile, saveProfile, addShards } from "./profile.mjs";
import { recordEvent, trackState, xpFor } from "./missions.mjs";
import { recordAchievements } from "./achievements.mjs";
import { fairCard, fairKeywords, fairName } from "./fiera-dati.mjs";
import {
  rules, fairPowers, fairSpells, spellText, handRoom, buySpell, canCast, castSpell, spellNeedsTarget, createGame, startTurn, buy, sell, roll,
  toggleFreeze, levelUp, levelCost, rollCost, buyCost, sellValue, play, move, pickDiscover, usePower, canUsePower, playRound, alive, standings, heroOffer, saveGame, loadGame,
  spellCost, anomalies, trinkets, pickTrinket, quests, questRewards, pickQuest, questTurn, trinketTurns, canCallCompanion, callCompanion, companionOf, isPairs, teammate,
} from "./fiera.mjs";
import { aiTurn } from "./fiera-ia.mjs";
import { ranks, rankIndex, rankProgress, applyFame, fameFor } from "./fiera-rango.mjs";

const D = { cardFace: null, sound: () => {}, buzz: () => {}, playMusic: () => {}, updateWallet: () => {}, back: () => {}, speed: () => 1 };
export function setupFiera(deps) { Object.assign(D, deps); }

const saveKey = "veilbreak-fiera";
const difficulties = ["Facile", "Normale", "Difficile"];

let g = null;          // partita in corso
let screen = null;     // elemento #fiera
let sel = null;        // { zone: "shop"|"board"|"hand", index }
let busy = false;
let lastResult = null; // ultimo combattimento del giocatore
let skipFight = false;

function el(tag, text, cls) {
  const e = document.createElement(tag);
  if (text !== undefined && text !== null) e.textContent = String(text);
  if (cls) e.className = cls;
  return e;
}
function btn(text, action, cls) {
  const b = el("button", text, cls);
  b.type = "button";
  b.onclick = action;
  return b;
}
const me = () => g?.players.find(p => p.human);
const heroOf = p => heroWithId(p.hero);
const portraitOf = p => heroOf(p)?.portrait ?? "assets/fiera/simbolo-fiera.webp";
const wait = ms => new Promise(res => setTimeout(res, ms * D.speed()));

function store() { try { if (g && !g.over) localStorage.setItem(saveKey, saveGame(g)); else localStorage.removeItem(saveKey); } catch { /* memoria piena o non disponibile */ } }
export function savedFair() { try { const s = localStorage.getItem(saveKey); return s ? loadGame(s) : null; } catch { return null; } }
export const fairRecord = (profile = loadProfile()) => profile.fiera ?? { played: 0, best: 0, wins: 0, top4: 0 };

// ---------- Ingresso (nella sezione Altre modalità) ----------
export function renderFairLobby(panel, onBack) {
  const head = el("div", undefined, "section-head");
  head.append(el("h2", t("La Fiera del Velo")), btn(t("‹ Indietro"), onBack));
  const cover = el("div", undefined, "fair-cover");
  const img = el("img"); img.src = "assets/fiera/copertina-fiera.webp"; img.alt = "";
  cover.append(img, el("p", t("Otto campioni, un Banco di anime, un solo vincitore all'alba."), "fair-motto"));
  const rec = fairRecord();
  const info = el("p", t("Compra creature al Banco con gli oboli, sistemale nel tuo campo e mandale a combattere da sole contro gli altri sette campioni. Chi perde tutti i punti vita esce dalla Fiera."), "muted");
  const stats = el("div", undefined, "fair-stats");
  const tile = (v, label) => { const d = el("div", undefined, "stat-tile"); d.append(el("b", String(v)), el("small", label)); return d; };
  stats.append(tile(rec.played, t("Partite")), tile(rec.best ? `${rec.best}°` : "—", t("Miglior piazzamento")), tile(rec.wins, t("Vittorie")), tile(rec.top4, t("Primi 4")));
  let level = (() => { try { return localStorage.getItem("veilbreak-fiera-livello") || "Normale"; } catch { return "Normale"; } })();
  const levels = el("div", undefined, "segmented fair-levels");
  levels.setAttribute("role", "radiogroup");
  levels.setAttribute("aria-label", t("Difficoltà"));
  const drawLevels = () => levels.replaceChildren(...difficulties.map(d => {
    const b = btn(t(d), () => { level = d; try { localStorage.setItem("veilbreak-fiera-livello", d); } catch { /* ok */ } drawLevels(); prizes.replaceWith(prizes = prizeTable(level, mode)); }, d === level ? "on" : "");
    b.setAttribute("aria-pressed", d === level);
    return b;
  }));
  drawLevels();
  // modalità: da soli (otto campioni) o in coppia con un alleato del computer
  let mode = (() => { try { return localStorage.getItem("veilbreak-fiera-modo") === "coppia" ? "coppia" : "solo"; } catch { return "solo"; } })();
  const modes = el("div", undefined, "segmented fair-modes");
  modes.setAttribute("role", "radiogroup");
  modes.setAttribute("aria-label", t("Modalità"));
  const modeNote = el("p", undefined, "muted fair-mode-note");
  const drawModes = () => {
    modes.replaceChildren(...[["solo", t("Da soli")], ["coppia", t("In coppia")]].map(([m, label]) => {
      const b = btn(label, () => { mode = m; try { localStorage.setItem("veilbreak-fiera-modo", m); } catch { /* ok */ } drawModes(); prizes.replaceWith(prizes = prizeTable(level, mode)); }, m === mode ? "on" : "");
      b.setAttribute("aria-pressed", m === mode);
      return b;
    }));
    modeNote.textContent = mode === "coppia"
      ? t("Tu e un alleato del computer contro altre tre coppie. La vita è in comune: {n} punti, e ogni sconfitta di uno dei due la fa scendere.", { n: rules.pairLife })
      : t("Otto campioni, ognuno per sé: resta in piedi fino all'alba.");
  };
  drawModes();
  const actions = el("div", undefined, "actions");
  const saved = savedFair();
  if (saved) actions.append(btn(t("Riprendi la partita (turno {n})", { n: saved.turn }), () => { g = saved; openScreen(); showShop(); }, "primary"));
  actions.append(btn(t("Entra nella Fiera"), () => { if (saved && !confirm(t("Iniziare una nuova partita? Quella in corso andrà persa."))) return; chooseHero(level, mode); }, saved ? "" : "primary"));
  let prizes = prizeTable(level, mode);
  const guide = el("details", undefined, "fair-guide");
  guide.append(el("summary", t("Come si gioca")));
  const ul = el("ul");
  for (const line of [
    t("Ogni turno ricevi oboli: 3 al primo, uno in più a ogni turno, fino a 10."),
    t("Al Banco compri creature (3 oboli), rinnovi le offerte (1 obolo) o le congeli per il turno dopo."),
    t("Sali di Livello di Fiera per trovare creature più forti: il costo scende di 1 a ogni turno."),
    t("Tocca una creatura per vederla in grande e usare i pulsanti: compra, gioca, vendi o spostala. Oppure trascinala: dal Banco al campo, dalla mano al campo, dal campo al Banco per venderla."),
    t("A destra del Banco c'è un incantesimo: compralo, finisce in mano e lo usi quando vuoi."),
    t("L'alone verde indica cosa puoi fare adesso con i tuoi oboli."),
    t("Il combattimento è automatico: attaccano a turno da sinistra a destra, contro bersagli a caso."),
    t("Chi vince toglie al rivale il proprio Livello di Fiera più i livelli delle creature rimaste."),
    t("Ogni Fiera ha un'Anomalia della notte: una regola speciale a caso, uguale per tutti."),
    t("Al turno {n} scegli una Missione della Fiera: se la completi ricevi un premio forte.", { n: questTurn }),
    t("Ai turni {a} e {b} scegli un Ninnolo su tre: un bonus fisso per tutta la partita.", { a: trinketTurns[0], b: trinketTurns[1] }),
    t("Dal turno 2 puoi chiamare il Compagno del tuo eroe, una volta sola: arriva con +1/+1 per ogni tuo Livello di Fiera."),
  ]) ul.append(el("li", line));
  const kw = el("dl", undefined, "fair-keywords");
  for (const [name, text] of fairKeywords) kw.append(el("dt", t(name)), el("dd", t(text)));
  guide.append(ul, kw);
  panel.replaceChildren(head, cover, rankCard(rec), info, stats, el("h3", t("Modalità")), modes, modeNote, el("h3", t("Difficoltà")), levels, actions, el("h3", t("Premi per piazzamento")), prizes, guide);
}

// ---------- Rango e premi ----------
// stemma del rango: una pergamena con le stelle (una per rango raggiunto)
function rankBadge(i, cls = "") {
  const b = el("span", undefined, `fair-rank-badge r${i} ${cls}`.trim());
  b.append(icon(i >= ranks.length - 1 ? "crown" : "star"), el("b", String(i + 1)));
  return b;
}
function rankCard(rec) {
  const fame = rec.fame ?? 0;
  const pr = rankProgress(fame);
  const box = el("div", undefined, "fair-rank");
  const i = rankIndex(fame);
  const words = el("div", undefined, "fr-words");
  words.append(el("small", t("Il tuo rango nella Fiera")), el("strong", t(pr.now.name)));
  const bar = el("span", undefined, "fr-bar");
  const fill = el("i"); fill.style.width = `${Math.round(pr.share * 100)}%`; bar.append(fill);
  words.append(bar, el("small", pr.next
    ? t("{fame} Fama · mancano {n} per {rank} (+{s} Schegge)", { fame, n: pr.need, rank: t(pr.next.name), s: pr.next.reward })
    : t("{fame} Fama · rango massimo raggiunto", { fame }), "fr-next"));
  box.append(rankBadge(i), words);
  const all = el("details", undefined, "fair-ranks");
  all.append(el("summary", t("Tutti i ranghi")));
  const ol = el("ol");
  ranks.forEach((r, k) => {
    const li = el("li", undefined, k <= i ? "got" : "");
    li.append(rankBadge(k, "small"), el("span", t(r.name)), el("small", k ? t("da {n} Fama · premio {s} Schegge", { n: r.from, s: r.reward }) : t("rango di partenza")));
    ol.append(li);
  });
  all.append(ol, el("p", t("Ogni partita dà o toglie Fama secondo il piazzamento. Non scendi mai sotto un rango già raggiunto."), "muted"));
  box.append(all);
  return box;
}
// tabella dei premi: posto, Schegge, Fama (secondo la difficoltà scelta)
function prizeTable(level, mode = "solo") {
  const table = el("div", undefined, "fair-prizes");
  table.append(el("b", t("Posto")), el("b", t("Schegge")), el("b", t("Fama ({level})", { level: t(level) })));
  if (mode === "coppia") {
    for (let place = 1; place <= 4; place++) {
      const f = fameFor(pairFamePlace(place), level);
      table.append(el("span", `${place}°`, place <= 2 ? "top" : ""), el("span", `+${rules.pairPlaces[place]}`), el("span", f > 0 ? `+${f}` : String(f), f > 0 ? "up" : "down"));
    }
    table.append(el("small", t("In coppia i posti sono quattro, uno per coppia. Ogni partita fa avanzare anche il Percorso ricompense.")));
    return table;
  }
  for (let place = 1; place <= 8; place++) {
    const f = fameFor(place, level);
    table.append(el("span", `${place}°`, place <= 4 ? "top" : ""), el("span", `+${rules.places[place]}`), el("span", f > 0 ? `+${f}` : String(f), f > 0 ? "up" : "down"));
  }
  table.append(el("small", t("Dal 1° al 4° posto la Fama sale, dal 5° scende. Ogni partita fa avanzare anche il Percorso ricompense.")));
  return table;
}

// in coppia il posto della coppia vale come il posto «alto» della coppia nella Fiera da soli (1° → 1°, 2° → 3°...)
const pairFamePlace = place => place * 2 - 1;

// ---------- Schermo intero ----------
function openScreen() {
  screen?.remove();
  screen = el("div", undefined, "fair-screen");
  screen.id = "fiera";
  screen.setAttribute("role", "region");
  screen.setAttribute("aria-label", t("La Fiera del Velo"));
  document.body.append(screen);
  document.body.classList.add("in-fair");
  D.playMusic("venice");
}
function closeScreen() {
  store();
  screen?.remove();
  screen = null;
  document.body.classList.remove("in-fair");
  D.playMusic("menu");
  D.back();
}

function chooseHero(level, mode = "solo") {
  const seed = Date.now() >>> 0;
  openScreen();
  const box = el("div", undefined, "fair-heroes");
  box.append(el("h2", t("Scegli il tuo campione")), el("p", t("Ogni campione ha un potere diverso nella Fiera."), "muted"));
  const grid = el("div", undefined, "fair-hero-grid");
  for (const id of heroOffer(seed)) {
    const h = heroWithId(id), pw = fairPowers[id];
    const b = btn(undefined, () => {
      // per le prove automatiche: «veilbreak-fiera-anomalia-prova» sceglie l'Anomalia («nessuna» la toglie)
      const forced = (() => { try { return localStorage.getItem("veilbreak-fiera-anomalia-prova"); } catch { return null; } })();
      g = createGame({ seed, difficulty: level, human: { name: h.name, hero: id }, extras: true, mode, anomaly: anomalies[forced] ? forced : null });
      if (forced === "nessuna") g.anomaly = null;
      for (const x of g.players) x.name = heroWithId(x.hero)?.name ?? x.name;   // ogni avversario si presenta con il nome del suo eroe
      D.sound("select");
      startTurn(g);
      showShop();
      showIntro();
    }, "fair-hero");
    const img = el("img"); img.src = h.portrait; img.alt = "";
    b.append(img, el("strong", h.name), el("b", t(pw.name)), el("small", t(pw.text)));
    grid.append(b);
  }
  box.append(grid, btn(t("‹ Indietro"), closeScreen));
  screen.replaceChildren(box);
}

// ---------- Creature ----------
// Ogni creatura è un medaglione ovale: stelle del Livello di Fiera in alto, Attacco e Difesa in basso,
// parole chiave sotto. Un alone verde dice cosa puoi fare adesso (comprare, giocare).
function cardOf(u) { return fairCard(u.id); }
const keywordName = { taunt: "Provocazione", shield: "Guscio", reborn: "Ritorno", fury: "Furia", rapid: "Rapidità", veiled: "Velato", lifesteal: "Rubavita", sniper: "Cecchino" };
const keywordMarks = { taunt: "shield", shield: "gem", reborn: "candle", fury: "fury", rapid: "bolt", veiled: "veil", lifesteal: "heart" };
const stars = n => "★".repeat(Math.max(1, n));

// price: cartellino con la moneta sotto il medaglione (al Banco quanto costa, nel campo quanto rende venderla)
function priceTag(n, kind) {
  const tag = el("span", undefined, `fu-price ${kind}`);
  const coin = el("img"); coin.src = "assets/fiera/simbolo-fiera.webp"; coin.alt = ""; coin.draggable = false;
  tag.append(coin, el("b", kind === "sell" ? `+${n}` : String(n)));
  return tag;
}
function unitEl(u, { zone, index, onTap, small = false, can = false, price = null } = {}) {
  const c = cardOf(u);
  const b = btn(undefined, onTap, `fair-unit${u.golden ? " golden" : ""}${u.kw.taunt ? " taunt" : ""}${u.kw.shield ? " shielded" : ""}${u.kw.veiled ? " veiled" : ""}${small ? " small" : ""}${can ? " can" : ""}`);
  b.dataset.uid = u.uid;
  if (zone) { b.dataset.zone = zone; b.dataset.index = index; }
  if (sel && sel.zone === zone && sel.index === index) b.classList.add("selected");
  const face = el("span", undefined, "fu-face");
  if (c.art) { const img = el("img"); img.src = c.art.thumb; img.alt = ""; img.decoding = "async"; img.draggable = false; face.append(img); }
  const body = el("span", undefined, "fu-body");
  const tier = el("span", stars(c.tier), `fu-tier t${c.tier}`);
  tier.setAttribute("aria-hidden", "true");
  body.append(face, tier, el("span", u.atk, "fu-att"), el("span", u.hp, "fu-dif"));
  b.append(body);
  const kws = el("span", undefined, "fu-kw");
  for (const [k, name] of Object.entries(keywordMarks)) if (u.kw[k]) { const s = el("i", undefined, `fk fk-${k}`); s.append(icon(name)); s.title = t(keywordName[k]); kws.append(s); }
  if (kws.childElementCount) b.append(kws);
  if (price) b.append(priceTag(price.n, price.kind));
  b.setAttribute("aria-label", `${price ? `${price.kind === "sell" ? t("vendita: +{n} oboli", { n: price.n }) : t("costo: {n} oboli", { n: price.n })}, ` : ""}${c.name}${u.golden ? ` (${t("Ascesa")})` : ""}, ${t("Livello {n}", { n: c.tier })}, ${t("Attacco {a} · Difesa {d}", { a: u.atk, d: u.hp })}`);
  return b;
}

// incantesimo: un medaglione tondo con il costo in alto (nel Banco) o gli utilizzi rimasti (in mano)
function spellToken(p, s, { zone, index, onTap, can = false } = {}) {
  const sp = fairSpells[s.id];
  const b = btn(undefined, onTap, `fair-spell${can ? " can" : ""}`);
  b.dataset.zone = zone;
  if (index !== undefined) b.dataset.index = index;
  if (sel && sel.zone === zone && (sel.index ?? null) === (index ?? null)) b.classList.add("selected");
  const orb = el("span", undefined, "fs-orb");
  orb.append(spellArt(sp));
  b.append(orb);
  if (zone === "spellshop") b.append(el("span", spellCost(g, s.id), "fs-cost"));
  else if ((s.uses ?? 1) > 1) b.append(el("span", s.uses, "fs-uses"));
  if (zone === "spell" && s.usedTurn === g.turn) b.classList.add("spent");
  b.setAttribute("aria-label", `${t(sp.name)}: ${spellLine(p, s)}`);
  return b;
}
// illustrazione dell'incantesimo (l'icona resta solo se manca l'immagine)
function spellArt(sp) {
  if (!sp.img) return icon(sp.icon);
  const img = el("img"); img.src = sp.img; img.alt = ""; img.decoding = "async"; img.draggable = false;
  return img;
}
function spellLine(p, s) {
  const { text, n } = spellText(p, s);
  return t(text).replaceAll("{n}", n);
}

function showDetails(u) {
  const c = cardOf(u);
  const layer = el("div", undefined, "fair-modal");
  layer.setAttribute("role", "dialog");
  layer.setAttribute("aria-label", c.name);
  const box = el("div", undefined, "fair-modal-box fair-details");
  if (c.art && D.cardFace) box.append(D.cardFace({ ...c, cost: c.tier, rarity: c.rarity }, c.art, { cost: c.tier, attack: u.atk, health: u.hp }, { className: "fair-face" }));
  const text = el("div", undefined, "fair-details-text");
  text.append(el("h3", `${c.name}${u.golden ? ` · ${t("Ascesa")}` : ""}`));
  text.append(el("p", [t("Livello {n}", { n: c.tier }), c.tribe ? t(c.tribe) : t("Senza tipo"), t("Attacco {a} · Difesa {d}", { a: u.atk, d: u.hp })].join(" · "), "muted"));
  text.append(el("h4", t("Nella Fiera")));
  text.append(el("p", c.text ? t(c.text) : t("Nessun effetto.")));
  if (u.golden) text.append(el("p", t("Ascesa: statistiche doppie ed effetto doppio."), "fair-gold-note"));
  if (!c.fresh && c.original) text.append(el("p", t("Nelle partite normali la carta ha un'altra regola (stampata sull'illustrazione)."), "muted"));
  if (c.flavor) text.append(el("p", `«${c.flavor}»`, "fair-flavor"));
  text.append(btn(t("Chiudi"), () => layer.remove(), "primary"));
  box.append(text);
  layer.append(box);
  layer.addEventListener("click", e => { if (e.target === layer) layer.remove(); });
  screen.append(layer);
}

// ---------- Banco ----------
let aim = null;   // incantesimo in attesa del bersaglio: indice in p.spells

function showShop(message = "") {
  if (!screen) openScreen();
  const p = me();
  if (!p) return;
  store();
  const wrap = el("div", undefined, `fair-shop-view${aim !== null ? " aiming" : ""}`);
  wrap.append(topBar(p), leaderboard());
  const extras = extrasRow(p);
  if (extras) wrap.append(extras);
  const canBuy = p.gold >= buyCost(p, g) && handRoom(p) && !p.discover;
  // Banco: creature in vendita e, a destra, l'incantesimo
  const shopZone = el("section", undefined, `fair-zone fair-bank${p.frozen ? " frozen" : ""}`);
  shopZone.dataset.drop = "shop";
  shopZone.setAttribute("aria-label", t("Banco"));
  const bankHead = el("div", undefined, "fair-zone-head");
  bankHead.append(el("strong", t("Banco · Livello {n}", { n: p.level })), el("span", t("Compra: {n} oboli", { n: buyCost(p, g) }), "fair-head-price"));
  if (p.frozen) bankHead.append(el("span", t("Congelato"), "fair-frozen-tag"));
  shopZone.append(bankHead);
  const shopRow = el("div", undefined, "fair-row");
  shopRow.style.setProperty("--n", Math.max(5, p.shop.length + (p.spellShop ? 1 : 0)));
  p.shop.forEach((u, i) => shopRow.append(unitEl(u, { zone: "shop", index: i, onTap: () => select("shop", i), can: canBuy, price: { n: buyCost(p, g), kind: "buy" } })));
  if (!p.shop.length) shopRow.append(el("p", t("Il Banco è vuoto: rinnovalo."), "muted"));
  if (p.spellShop) {
    const cost = spellCost(g, p.spellShop.id);
    const slot = el("div", undefined, "fair-spell-slot");
    slot.append(spellToken(p, p.spellShop, { zone: "spellshop", onTap: () => select("spellshop", null), can: p.gold >= cost && handRoom(p) && !p.discover }));
    shopRow.append(slot);
  }
  shopZone.append(shopRow);
  // Campo
  const boardZone = el("section", undefined, "fair-zone fair-board");
  boardZone.dataset.drop = "board";
  boardZone.setAttribute("aria-label", t("Il tuo campo"));
  const boardHead = el("div", undefined, "fair-zone-head");
  boardHead.append(el("span", t("Il tuo campo · {n}/{max}", { n: p.board.length, max: rules.boardMax })), el("span", t("Vendi: +{n} obolo", { n: rules.sell }), "fair-head-price sell"));
  boardZone.append(boardHead);
  const boardRow = el("div", undefined, "fair-row");
  p.board.forEach((u, i) => {
    const n = unitEl(u, { zone: "board", index: i, onTap: () => (aim !== null ? castOn(i) : select("board", i)), price: { n: sellValue(u), kind: "sell" } });
    if (aim !== null) n.classList.add("target");
    boardRow.append(n);
  });
  for (let i = p.board.length; i < rules.boardMax; i++) boardRow.append(el("span", undefined, "fair-slot"));
  boardZone.append(boardRow);
  // Mano: creature comprate e incantesimi
  const handZone = el("section", undefined, "fair-zone fair-hand");
  handZone.dataset.drop = "hand";
  handZone.setAttribute("aria-label", t("Mano"));
  handZone.append(el("div", t("Mano · {n}/{max}", { n: p.hand.length + p.spells.length, max: rules.handMax }), "fair-zone-head"));
  const handRow = el("div", undefined, "fair-row fair-hand-row");
  handRow.style.setProperty("--n", Math.max(5, Math.min(7, p.hand.length + p.spells.length)));
  const canPlay = p.board.length < rules.boardMax && !p.discover;
  p.hand.forEach((u, i) => handRow.append(unitEl(u, { zone: "hand", index: i, onTap: () => select("hand", i), can: canPlay })));
  p.spells.forEach((s, i) => handRow.append(spellToken(p, s, { zone: "spell", index: i, onTap: () => select("spell", i), can: canCast(g, p, i) })));
  if (!p.hand.length && !p.spells.length) handRow.append(el("p", t("Le creature comprate arrivano qui: toccale per giocarle nel campo."), "muted fair-hint"));
  handZone.append(handRow);
  const status = el("p", aim !== null ? t("Scegli una tua creatura come bersaglio.") : message, "fair-status");
  status.setAttribute("role", "status");
  wrap.append(shopZone, boardZone, handZone, status, bottomBar(p));
  const preview = previewPanel(p);
  if (preview) wrap.append(preview);
  // toccare un punto vuoto chiude l'anteprima
  wrap.addEventListener("click", e => {
    if (!sel || e.target.closest("button, .fair-preview")) return;
    sel = null; showShop();
  });
  screen.replaceChildren(wrap);
  enableDrag(wrap, p);
  if (p.trinketOffer) showTrinkets(p);
  else if (p.questOffer) showQuests(p);
  else if (p.discover) showDiscover(p);
  mountIcons(screen);
}

// barra in alto: Sali di livello · eroe · Rinnova · Congela, come plance appese con la gemma del costo
function plaque(name, label, cost, action, { can = false, on = false, aria } = {}) {
  const b = btn(undefined, action, `fair-plaque${can ? " can" : ""}${on ? " on" : ""}`);
  const shape = el("span", undefined, "fp-shape");
  shape.append(icon(name), el("small", label));
  b.append(shape);
  if (cost !== null) b.append(el("span", cost, "fp-gem"));
  b.disabled = !can && !on;
  if (aria) b.setAttribute("aria-label", aria);
  return b;
}

function topBar(p) {
  const bar = el("div", undefined, "fair-top");
  const menu = btn(undefined, () => { if (confirm(t("Uscire dalla Fiera? La partita resta salvata e potrai riprenderla."))) closeScreen(); }, "fair-exit");
  menu.append(icon("lock"));
  menu.setAttribute("aria-label", t("Esci (la partita resta salvata)"));
  const free = !p.discover && aim === null;
  const lc = levelCost(p);
  const up = p.level < 6
    ? plaque("star", t("Sali"), lc, () => act(() => levelUp(g, p), "level"), { can: free && p.gold >= lc, aria: t("Sali al Livello di Fiera {n} per {c} oboli", { n: p.level + 1, c: lc }) })
    : plaque("star", t("Massimo"), null, () => {}, { aria: t("Livello di Fiera massimo") });
  const hero = el("div", undefined, "fair-me");
  const frame = el("span", undefined, "fm-frame");
  const img = el("img"); img.src = portraitOf(p); img.alt = "";
  frame.append(img);
  const lvl = el("span", stars(p.level), "fm-stars");
  lvl.setAttribute("aria-label", t("Livello di Fiera {n}", { n: p.level }));
  hero.append(frame, lvl, el("b", p.life, "fair-life"));
  hero.title = t("Punti vita");
  const rc = rollCost(p, g);
  const roll1 = plaque("roll", t("Rinnova"), rc, () => act(() => roll(g, p), "roll"), { can: free && p.gold >= rc, aria: rc ? t("Rinnova il Banco per {n} oboli", { n: rc }) : t("Rinnova il Banco gratis") });
  const freeze = plaque("snow", p.frozen ? t("Scongela") : t("Congela"), 0, () => act(() => toggleFreeze(g, p), "freeze"), { can: free, on: p.frozen, aria: p.frozen ? t("Scongela il Banco") : t("Congela il Banco per il prossimo turno") });
  freeze.setAttribute("aria-pressed", p.frozen);
  const info = el("div", undefined, "fair-turn");
  info.append(el("b", t("Turno {n}", { n: g.turn })));
  if (p.tide) { const tide = el("span", undefined, "fair-tide"); tide.append(icon("wave"), el("b", p.tide)); tide.title = t("Acqua alta"); info.append(tide); }
  bar.append(menu, up, hero, roll1, freeze, info);
  return bar;
}

// barra in basso: potere dell'eroe (medaglione), oboli e Combatti
function bottomBar(p) {
  const bar = el("div", undefined, "fair-actions");
  if (aim !== null) {
    bar.append(btn(t("Annulla"), () => { aim = null; showShop(); }));
    return bar;
  }
  const pw = fairPowers[p.hero];
  const power = btn(undefined, () => select("power", null), `fair-power${pw.passive ? " passive" : ""}${p.powerUsed ? " used" : ""}${!pw.passive && canUsePower(p) ? " can" : ""}`);
  if (sel?.zone === "power") power.classList.add("selected");
  const orb = el("span", undefined, "fpw-orb");
  const pimg = el("img"); pimg.src = portraitOf(p); pimg.alt = "";
  orb.append(pimg, icon(pw.passive ? "moon" : "bolt"));
  power.append(orb);
  if (!pw.passive) power.append(el("span", String(pw.cost), "fp-gem"));
  power.setAttribute("aria-label", `${t(pw.name)}: ${t(pw.text)}`);
  const coins = el("div", undefined, "fair-coins");
  const coin = el("img"); coin.src = "assets/fiera/simbolo-fiera.webp"; coin.alt = "";
  coins.append(coin, el("b", `${p.gold}/${p.maxGold}`));
  coins.setAttribute("aria-label", t("{n} oboli", { n: p.gold }));
  const go = btn(t("Combatti!"), () => endTurn(), "primary fair-go");
  go.disabled = busy;
  bar.append(power, coins, go);
  return bar;
}

function leaderboard() {
  const list = el("ol", undefined, "fair-board-list");
  list.setAttribute("aria-label", t("Classifica"));
  let order = [...g.players].sort((a, b) => (b.alive - a.alive) || (a.alive ? b.life - a.life : a.place - b.place));
  // in coppia i due compagni stanno vicini, la tua coppia per prima
  if (isPairs(g)) {
    const my = me().team;
    order = order.sort((a, b) => ((b.team === my) - (a.team === my)) || (b.alive - a.alive) || (a.alive ? b.life - a.life : a.place - b.place) || a.team - b.team || a.idx - b.idx);
    list.classList.add("pairs");
  }
  order.forEach((p, k) => {
    if (isPairs(g) && k && order[k - 1].team !== p.team) list.append(el("li", undefined, "lb-sep"));
    const ally = isPairs(g) && !p.human && p.team === me().team;
    const li = el("li", undefined, `${p.human ? "mine" : ""}${ally ? " ally" : ""}${p.alive ? "" : " out"}${p.lastResult ? ` r-${p.lastResult}` : ""}`);
    const b = btn(undefined, () => showRival(p));
    const img = el("img"); img.src = portraitOf(p); img.alt = "";
    b.append(img, el("b", p.alive ? p.life : `${p.place}°`, "lb-life"), el("small", stars(p.level), "lb-level"));
    b.setAttribute("aria-label", `${ally ? `${t("Alleato")} · ` : ""}${p.name}: ${p.alive ? t("{n} punti vita", { n: p.life }) : t("eliminato, {n}° posto", { n: p.place })}`);
    li.append(b);
    list.append(li);
  });
  return list;
}

function showRival(p) {
  const layer = el("div", undefined, "fair-modal");
  layer.setAttribute("role", "dialog");
  const box = el("div", undefined, "fair-modal-box fair-rival");
  const head = el("div", undefined, "fair-rival-head");
  const img = el("img"); img.src = portraitOf(p); img.alt = "";
  const pw = fairPowers[p.hero];
  const info = el("div");
  info.append(el("h3", p.name), el("p", `${heroOf(p)?.name ?? ""} · ${t(pw.name)}`, "muted"), el("small", t(pw.text)));
  head.append(img, info);
  box.append(head, el("p", p.alive ? t("{life} punti vita · Livello di Fiera {level} · {w} vittorie, {l} sconfitte", { life: p.life, level: p.level, w: p.wins, l: p.losses }) : t("Eliminato al {n}° posto", { n: p.place })));
  const row = el("div", undefined, "fair-row");
  for (const u of p.board) row.append(unitEl(u, { onTap: () => showDetails(u), small: true }));
  if (!p.board.length) row.append(el("p", t("Nessuna creatura in campo."), "muted"));
  if (p.trinkets?.length) box.append(el("p", `${t("Ninnoli")}: ${p.trinkets.map(x => t(trinkets[x.id].name)).join(" · ")}`, "muted"));
  box.append(el("h4", p.human ? t("Il tuo campo") : t("Campo all'ultimo combattimento")), row, btn(t("Chiudi"), () => layer.remove(), "primary"));
  layer.append(box);
  layer.addEventListener("click", e => { if (e.target === layer) layer.remove(); });
  screen.append(layer);
  mountIcons(layer);
}

function select(zone, index) {
  if (dragged) return;
  aim = null;
  sel = sel && sel.zone === zone && sel.index === index ? null : { zone, index };
  D.sound("select");
  showShop();
}

// ---------- Anteprima grande della carta scelta, con i pulsanti ----------
function spellCard(p, s) {
  const sp = fairSpells[s.id];
  const card = el("div", undefined, "fair-spell-card");
  const orb = el("span", undefined, "fsc-orb");
  orb.append(spellArt(sp));
  card.append(el("span", spellCost(g, s.id), "fsc-cost"), orb, el("strong", t(sp.name), "fsc-name"), el("p", spellLine(p, s), "fsc-text"));
  return card;
}
function powerCard(p) {
  const pw = fairPowers[p.hero];
  const card = el("div", undefined, "fair-spell-card power");
  const orb = el("span", undefined, "fsc-orb");
  const img = el("img"); img.src = portraitOf(p); img.alt = "";
  orb.append(img);
  if (!pw.passive) card.append(el("span", pw.cost, "fsc-cost"));
  card.append(orb, el("strong", t(pw.name), "fsc-name"), el("p", t(pw.text), "fsc-text"));
  return card;
}

function previewPanel(p) {
  if (!sel || aim !== null) return null;
  const panel = el("div", undefined, "fair-preview");
  panel.setAttribute("role", "dialog");
  const side = el("div", undefined, "fpv-side");
  const buttons = el("div", undefined, "fpv-buttons");
  const close = () => { sel = null; showShop(); };
  if (sel.zone === "power") {
    const pw = fairPowers[p.hero];
    panel.setAttribute("aria-label", t(pw.name));
    panel.append(powerCard(p));
    side.append(el("h3", t(pw.name)), el("p", pw.passive ? t("Potere passivo: funziona da solo.") : p.powerUsed ? t("Già usato in questo turno.") : t("Una volta per turno."), "muted"));
    if (!pw.passive) { const b = btn(t("Usa · {n}", { n: pw.cost }), () => { sel = null; act(() => usePower(g, p), "power"); }, "primary"); b.disabled = !canUsePower(p); buttons.append(b); }
  } else if (sel.zone === "spellshop" || sel.zone === "spell") {
    const s = sel.zone === "spellshop" ? p.spellShop : p.spells[sel.index];
    if (!s) { sel = null; return null; }
    const sp = fairSpells[s.id];
    panel.setAttribute("aria-label", t(sp.name));
    panel.append(spellCard(p, s));
    side.append(el("h3", t(sp.name)), el("p", t("Incantesimo · Livello {n}", { n: sp.tier }), "muted"));
    if (sel.zone === "spellshop") {
      const b = btn(t("Compra · {n} oboli", { n: spellCost(g, s.id) }), () => { sel = null; act(() => buySpell(g, p), "buy"); }, "primary");
      b.disabled = p.gold < spellCost(g, s.id) || !handRoom(p) || Boolean(p.discover);
      buttons.append(b);
    } else {
      const i = sel.index;
      const b = btn(t("Usa"), () => useSpell(i), "primary");
      b.disabled = !canCast(g, p, i);
      buttons.append(b);
      if (s.usedTurn === g.turn) side.append(el("p", t("Già usato in questo turno: torna utilizzabile al prossimo."), "muted"));
    }
  } else {
    const list = sel.zone === "shop" ? p.shop : sel.zone === "board" ? p.board : p.hand;
    const u = list[sel.index];
    if (!u) { sel = null; return null; }
    const c = cardOf(u);
    panel.setAttribute("aria-label", c.name);
    if (c.art && D.cardFace) panel.append(D.cardFace({ ...c, cost: c.tier, rarity: c.rarity }, c.art, { cost: c.tier, attack: u.atk, health: u.hp }, { className: "fair-face" }));
    side.append(el("h3", `${c.name}${u.golden ? ` · ${t("Ascesa")}` : ""}`),
      el("p", [t("Livello {n}", { n: c.tier }), c.tribe ? t(c.tribe) : t("Senza tipo")].join(" · "), "muted"),
      el("p", c.text ? t(c.text) : t("Nessun effetto."), "fpv-text"));
    const kwText = Object.keys(keywordMarks).filter(k => u.kw[k]).map(k => fairKeywords.find(([n]) => n === keywordName[k])).filter(Boolean);
    for (const [n, text] of kwText) { const d = el("p", undefined, "fpv-kw"); d.append(el("b", `${t(n)}: `), t(text)); side.append(d); }
    if (u.golden) side.append(el("p", t("Ascesa: statistiche doppie ed effetto doppio."), "fair-gold-note"));
    const i = sel.index;
    if (sel.zone === "shop") {
      const b = btn(t("Compra · {n} oboli", { n: buyCost(p, g) }), () => { sel = null; act(() => buy(g, p, i), "buy"); }, "primary");
      b.disabled = p.gold < buyCost(p, g) || !handRoom(p) || Boolean(p.discover);
      buttons.append(b);
    }
    if (sel.zone === "hand") {
      const b = btn(t("Gioca"), () => { sel = null; act(() => play(g, p, i), "play"); }, "primary");
      b.disabled = p.board.length >= rules.boardMax || Boolean(p.discover);
      buttons.append(b);
    }
    if (sel.zone === "board") {
      const left = btn("◀", () => { if (move(g, p, i, i - 1)) sel.index = i - 1; showShop(); }); left.disabled = i === 0; left.setAttribute("aria-label", t("Sposta a sinistra"));
      const right = btn("▶", () => { if (move(g, p, i, i + 1)) sel.index = i + 1; showShop(); }); right.disabled = i >= p.board.length - 1; right.setAttribute("aria-label", t("Sposta a destra"));
      buttons.append(left, right, btn(sellValue(u) === 1 ? t("Vendi · ricevi 1 obolo") : t("Vendi · ricevi {n} oboli", { n: sellValue(u) }), () => { sel = null; act(() => sell(g, p, i), "sell"); }, "danger"));
    }
    buttons.append(btn(t("Dettagli"), () => showDetails(u)));
  }
  const x = btn("✕", close, "fpv-close");
  x.setAttribute("aria-label", t("Chiudi"));
  side.append(buttons);
  panel.append(side, x);
  return panel;
}

function useSpell(i) {
  const p = me();
  const s = p.spells[i];
  if (!s || !canCast(g, p, i)) return;
  sel = null;
  if (spellNeedsTarget(s)) { aim = i; D.sound("select"); showShop(); return; }
  act(() => castSpell(g, p, i), "spell");
}
function castOn(target) {
  const p = me();
  const i = aim;
  aim = null;
  act(() => castSpell(g, p, i, target), "spell");
}

const actionSounds = { buy: "summon", play: "play", sell: "mana", roll: "cast", level: "reward", power: "power", freeze: "select", spell: "cast", move: "select" };
function act(fn, kind) {
  if (busy) return;
  const p = me();
  const before = p.hand.filter(u => u.golden).length;
  if (!fn()) { D.sound("select"); D.buzz(20); showShop(); return; }
  D.sound(actionSounds[kind] ?? "select");
  let msg = "";
  if (p.hand.filter(u => u.golden).length > before) { msg = t("Ascesa! Tre copie si sono fuse: giocala per scegliere una creatura del livello superiore."); D.sound("reward"); }
  if (kind === "level") msg = t("Livello di Fiera {n}: il Banco offre creature più forti.", { n: p.level });
  showShop(msg);
}

// ---------- Trascinamento ----------
// Dal Banco alla mano o al campo: compra (e gioca). Dalla mano al campo: gioca nel punto scelto.
// Dal campo al Banco: vendi. Nel campo: cambia posto. Un incantesimo sul campo: si usa (sulla creatura sotto il dito).
let dragged = false;
function enableDrag(wrap, p) {
  wrap.querySelectorAll(".fair-unit[data-zone], .fair-spell[data-zone]").forEach(node => {
    node.addEventListener("pointerdown", e => {
      if (busy || p.discover || aim !== null || (e.pointerType === "mouse" && e.button !== 0)) return;
      const start = { x: e.clientX, y: e.clientY };
      let ghost = null;
      const moveHandler = ev => {
        if (!ghost && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 10) return;
        if (!ghost) {
          const r = node.getBoundingClientRect();
          ghost = node.cloneNode(true);
          ghost.classList.add("fair-ghost");
          ghost.style.width = `${r.width}px`;
          document.body.append(ghost);
          node.classList.add("dragging");
          dragged = true;
        }
        ghost.style.left = `${ev.clientX}px`;
        ghost.style.top = `${ev.clientY}px`;
        const over = dropZoneAt(ev.clientX, ev.clientY);
        wrap.querySelectorAll("[data-drop]").forEach(z => z.classList.toggle("drop-on", z === over));
      };
      const up = ev => {
        window.removeEventListener("pointermove", moveHandler);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", up);
        if (!ghost) return;
        ghost.remove();
        node.classList.remove("dragging");
        setTimeout(() => { dragged = false; }, 0);
        if (ev.type === "pointercancel") return showShop();
        drop(p, node.dataset.zone, node.dataset.index === undefined ? null : Number(node.dataset.index), ev.clientX, ev.clientY);
      };
      window.addEventListener("pointermove", moveHandler);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", up);
    });
  });
}
function dropZoneAt(x, y) {
  const hit = document.elementsFromPoint(x, y).find(n => n.closest?.("[data-drop]") && !n.closest(".fair-ghost"));
  return hit?.closest("[data-drop]") ?? null;
}
// posto nel campo sotto il dito
function boardSlotAt(x) {
  const units = [...screen.querySelectorAll('.fair-board .fair-unit[data-zone="board"]')];
  const i = units.findIndex(n => { const r = n.getBoundingClientRect(); return x < r.left + r.width / 2; });
  return i < 0 ? units.length : i;
}
function drop(p, zone, index, x, y) {
  const target = dropZoneAt(x, y)?.dataset.drop;
  sel = null;
  if (zone === "shop" && (target === "hand" || target === "board")) {
    const pos = boardSlotAt(x);
    return act(() => {
      if (!buy(g, p, index)) return false;
      if (target === "board" && p.board.length < rules.boardMax && !p.discover) { const u = p.hand.at(-1); if (u && !u.golden) play(g, p, p.hand.length - 1, pos); }
      return true;
    }, target === "board" ? "play" : "buy");
  }
  if (zone === "spellshop" && (target === "hand" || target === "board")) return act(() => buySpell(g, p), "buy");
  if (zone === "hand" && target === "board") return act(() => play(g, p, index, boardSlotAt(x)), "play");
  if (zone === "board" && target === "shop") return act(() => sell(g, p, index), "sell");
  if (zone === "board" && target === "board") { const to = Math.min(p.board.length - 1, boardSlotAt(x) - (boardSlotAt(x) > index ? 1 : 0)); return act(() => to === index || move(g, p, index, to), "move"); }
  if (zone === "spell" && target === "board") {
    const s = p.spells[index];
    if (!spellNeedsTarget(s)) return act(() => castSpell(g, p, index), "spell");
    const under = document.elementsFromPoint(x, y).find(n => n.closest?.('.fair-unit[data-zone="board"]'))?.closest(".fair-unit");
    if (under) return act(() => castSpell(g, p, index, Number(under.dataset.index)), "spell");
  }
  showShop();
}

function showDiscover(p) {
  const layer = el("div", undefined, "fair-modal");
  layer.setAttribute("role", "dialog");
  layer.setAttribute("aria-label", t("Scegli una creatura"));
  const box = el("div", undefined, "fair-modal-box");
  box.append(el("h3", t("Scegli una creatura")));
  const row = el("div", undefined, "fair-discover");
  p.discover.forEach((id, i) => {
    const c = fairCard(id);
    const b = btn(undefined, () => { layer.remove(); pickDiscover(g, p, i); D.sound("reward"); showShop(); }, "fair-pick");
    if (c.art && D.cardFace) b.append(D.cardFace({ ...c, cost: c.tier }, c.art, { cost: c.tier }, { thumb: true }));
    b.append(el("small", t(c.text || "Nessun effetto.")));
    b.setAttribute("aria-label", c.name);
    row.append(b);
  });
  box.append(row);
  layer.append(box);
  screen.append(layer);
}

// ---------- Anomalia, Missione, Ninnoli, Compagno ----------
const trinketLine = x => t(trinkets[x.id].text, { tribe: x.tribe ? t(x.tribe) : "" });
const questLine = q => t(quests[q.id].text, { n: q.goal, tribe: q.tribe ? t(q.tribe) : "" });
function infoModal(title, lines, { iconName = null, art = null, action = null } = {}) {
  const layer = el("div", undefined, "fair-modal");
  layer.setAttribute("role", "dialog");
  layer.setAttribute("aria-label", title);
  const box = el("div", undefined, "fair-modal-box fair-info");
  const head = el("div", undefined, "fair-info-head");
  if (art) head.append(art);
  else if (iconName) { const o = el("span", undefined, "fair-orn-icon"); o.append(icon(iconName)); head.append(o); }
  head.append(el("h3", title));
  box.append(head);
  for (const line of lines) if (line) box.append(typeof line === "string" ? el("p", line) : line);
  const row = el("div", undefined, "actions");
  if (action) row.append(btn(action.label, () => { layer.remove(); action.run(); }, "primary"));
  row.append(btn(action ? t("Chiudi") : t("Ho capito"), () => layer.remove(), action ? "" : "primary"));
  box.append(row);
  layer.append(box);
  layer.addEventListener("click", e => { if (e.target === layer) layer.remove(); });
  screen.append(layer);
  mountIcons(layer);
  return layer;
}
// all'inizio della partita: l'Anomalia della notte (e, in coppia, l'alleato)
function showIntro() {
  const p = me();
  const lines = [];
  if (isPairs(g)) {
    const ally = teammate(g, p);
    lines.push(t("Il tuo alleato è {name}. La vita della coppia è in comune: {n} punti.", { name: ally.name, n: p.life }));
  }
  if (g.anomaly) { const a = anomalies[g.anomaly]; const b = el("p"); b.append(el("b", `${t(a.name)}: `), t(a.text)); lines.push(b); }
  if (!lines.length) return;
  infoModal(t("Anomalia della notte"), lines, { iconName: "moon" });
}
function chip(iconName, label, onTap, cls = "") {
  const b = btn(undefined, onTap, `fair-chip ${cls}`.trim());
  b.append(icon(iconName), el("span", label));
  return b;
}
function extrasRow(p) {
  if (!g.extras) return null;
  const row = el("div", undefined, "fair-extras");
  if (g.anomaly) {
    const a = anomalies[g.anomaly];
    const c = chip("moon", t(a.name), () => infoModal(t("Anomalia della notte"), [el("p", t(a.name), "fair-info-name"), t(a.text)], { iconName: "moon" }), "anomaly");
    c.setAttribute("aria-label", `${t("Anomalia della notte")}: ${t(a.name)}. ${t(a.text)}`);
    row.append(c);
  }
  if (p.quest) {
    const q = p.quest, r = questRewards[q.reward];
    const c = chip("scroll", q.done ? t("Missione compiuta") : `${q.progress}/${q.goal}`, () => infoModal(t("Missione della Fiera"), [
      el("p", questLine(q), "fair-info-name"),
      q.done ? t("Completata al turno {n}.", { n: q.doneTurn }) : t("Avanzamento: {a} su {b}.", { a: q.progress, b: q.goal }),
      (() => { const d = el("p"); d.append(el("b", `${t("Premio")} · ${t(r.name)}: `), t(r.text)); return d; })(),
    ], { iconName: "scroll" }), `quest${q.done ? " done" : ""}`);
    c.setAttribute("aria-label", `${t("Missione della Fiera")}: ${questLine(q)} ${q.done ? t("Missione compiuta") : `${q.progress}/${q.goal}`}`);
    const bar = el("i", undefined, "fc-bar"); bar.style.setProperty("--share", `${Math.round(100 * q.progress / q.goal)}%`);
    c.append(bar);
    row.append(c);
  } else if (g.turn < questTurn) row.append(chip("scroll", t("Missione al turno {n}", { n: questTurn }), () => infoModal(t("Missione della Fiera"), [t("Al turno {n} scegli una missione tra tre: se la completi ricevi un premio forte.", { n: questTurn })], { iconName: "scroll" }), "quest soon"));
  for (const x of p.trinkets) {
    const tr = trinkets[x.id];
    const c = chip(tr.icon, t(tr.name), () => infoModal(t(tr.name), [trinketLine(x), tr.major ? t("Ninnolo maggiore.") : t("Ninnolo minore.")], { iconName: tr.icon }), `trinket${tr.major ? " major" : ""}`);
    c.setAttribute("aria-label", `${t("Ninnolo")}: ${t(tr.name)}. ${trinketLine(x)}`);
    row.append(c);
  }
  const cid = companionOf(p);
  if (cid && !p.companionUsed) {
    const card = fairCard(cid);
    const can = canCallCompanion(g, p);
    const c = btn(undefined, () => showCompanion(p), `fair-chip companion${can ? " can" : ""}`);
    const img = el("img"); img.src = card.art.thumb; img.alt = ""; img.draggable = false;
    c.append(img, el("span", t("Compagno")));
    c.setAttribute("aria-label", `${t("Compagno")}: ${card.name}`);
    row.append(c);
  }
  if (isPairs(g)) {
    const ally = teammate(g, p);
    const c = btn(undefined, () => showRival(ally), "fair-chip ally");
    const img = el("img"); img.src = portraitOf(ally); img.alt = "";
    c.append(img, el("span", t("Alleato")));
    c.setAttribute("aria-label", `${t("Alleato")}: ${ally.name}`);
    row.append(c);
  }
  return row.childElementCount ? row : null;
}
function showCompanion(p) {
  const c = fairCard(companionOf(p));
  const art = D.cardFace && c.art ? D.cardFace({ ...c, cost: c.tier, rarity: c.rarity }, c.art, { cost: c.tier, attack: c.attack + p.level, health: c.health + p.level }, { thumb: true }) : null;
  const can = canCallCompanion(g, p);
  const lines = [
    el("p", `${c.name} · ${c.tribe ? t(c.tribe) : t("Senza tipo")}`, "fair-info-name"),
    c.text ? t(c.text) : t("Nessun effetto."),
    t("Il Compagno del tuo eroe si chiama una volta sola per partita. Arriva in mano con +1/+1 per ogni tuo Livello di Fiera: adesso +{n}/+{n}.", { n: p.level }),
    g.turn < 2 ? t("Disponibile dal turno 2.") : !can ? t("Fai spazio nella mano per chiamarlo.") : null,
  ];
  const layer = infoModal(t("Compagno dell'eroe"), lines, { action: can ? { label: t("Chiama il Compagno"), run: () => act(() => callCompanion(g, p), "play") } : null });
  if (art) { art.classList.add("fair-info-card"); layer.querySelector(".fair-info-head").prepend(art); }
}
function showTrinkets(p) {
  screen.querySelector(".fair-modal.offer")?.remove();
  const layer = el("div", undefined, "fair-modal offer");
  layer.setAttribute("role", "dialog");
  const major = trinkets[p.trinketOffer[0].id].major;
  layer.setAttribute("aria-label", t("Scegli un ninnolo"));
  const box = el("div", undefined, "fair-modal-box fair-offer-box");
  box.append(el("h3", major ? t("Scegli un ninnolo maggiore") : t("Scegli un ninnolo")), el("p", t("Il bonus vale per tutta la partita."), "muted"));
  const row = el("div", undefined, "fair-offers");
  p.trinketOffer.forEach((x, i) => {
    const tr = trinkets[x.id];
    const b = btn(undefined, () => { layer.remove(); pickTrinket(g, p, i); D.sound("reward"); showShop(t("Ninnolo: {name}.", { name: t(tr.name) })); }, `fair-offer${tr.major ? " major" : ""}`);
    const o = el("span", undefined, "fair-orn-icon"); o.append(icon(tr.icon));
    b.append(o, el("strong", t(tr.name)), el("small", trinketLine(x)));
    row.append(b);
  });
  box.append(row);
  layer.append(box);
  screen.append(layer);
  mountIcons(layer);
}
function showQuests(p) {
  screen.querySelector(".fair-modal.offer")?.remove();
  const layer = el("div", undefined, "fair-modal offer");
  layer.setAttribute("role", "dialog");
  layer.setAttribute("aria-label", t("Scegli una missione"));
  const box = el("div", undefined, "fair-modal-box fair-offer-box");
  box.append(el("h3", t("Missione della Fiera")), el("p", t("Scegline una: se la completi ricevi il premio indicato."), "muted"));
  const row = el("div", undefined, "fair-offers");
  p.questOffer.forEach((q, i) => {
    const r = questRewards[q.reward];
    const b = btn(undefined, () => { layer.remove(); pickQuest(g, p, i); D.sound("reward"); showShop(t("Missione scelta: {text}", { text: questLine(q) })); }, "fair-offer quest");
    const o = el("span", undefined, "fair-orn-icon"); o.append(icon("scroll"));
    b.append(o, el("strong", questLine(q)), el("b", `${t("Premio")}: ${t(r.name)}`, "fo-prize"), el("small", t(r.text)));
    row.append(b);
  });
  box.append(row);
  layer.append(box);
  screen.append(layer);
  mountIcons(layer);
}

function showToast(text) {
  const n = el("div", text, "fair-toast");
  n.setAttribute("role", "status");
  screen.append(n);
  setTimeout(() => n.remove(), 2600);
}

// ---------- Fine turno e combattimento ----------
async function endTurn() {
  if (busy) return;
  const p = me();
  if (p.trinketOffer) return showTrinkets(p);
  if (p.questOffer) return showQuests(p);
  if (p.discover) return showDiscover(p);
  busy = true;
  sel = null;
  aim = null;
  for (const x of alive(g)) if (!x.human) aiTurn(g, x);
  const results = playRound(g, { record: p.idx });
  lastResult = results.find(r => r.a === p.idx || r.b === p.idx);
  const ally = teammate(g, p);
  const allyResult = ally ? results.find(r => r.a === ally.idx || r.b === ally.idx) : null;
  store();
  await showFight(lastResult, allyResult);
  busy = false;
  if (!p.alive || g.over) return finish();
  startTurn(g);
  store();
  D.sound("turn");
  showShop(t("Turno {n}: {g} oboli.", { n: g.turn, g: p.gold }));
}

async function showFight(res, allyRes = null) {
  const p = me();
  const mineSide = res.a === p.idx ? 0 : 1;
  const opp = res.b === -1 ? null : g.players[mineSide === 0 ? res.b : res.a];
  skipFight = false;
  const view = el("div", undefined, "fair-fight");
  const head = el("div", undefined, "fair-fight-head");
  const vs = (who, name, life) => { const d = el("div", undefined, "fair-vs"); const i = el("img"); i.src = who ? portraitOf(who) : "assets/fiera/simbolo-fiera.webp"; i.alt = ""; d.append(i, el("strong", name), el("b", life)); return d; };
  head.append(vs(opp, opp ? opp.name : t("Fantasma di {name}", { name: g.players[res.ghostOf ?? g.ghost?.ghostOf]?.name ?? "" }), opp ? opp.life : ""), el("span", t("contro"), "fair-vs-word"), vs(p, p.name, p.life));
  const enemyRow = el("div", undefined, "fair-row fair-enemy");
  const myRow = el("div", undefined, "fair-row fair-mine");
  enemyRow.style.setProperty("--n", 7); myRow.style.setProperty("--n", 7);
  const banner = el("div", undefined, "fair-banner");
  banner.setAttribute("role", "status");
  const skip = btn(t("Salta"), () => { skipFight = true; }, "fair-skip");
  view.append(head, enemyRow, el("div", undefined, "fair-clash"), myRow, banner, skip);
  screen.replaceChildren(view);
  const draw = frame => {
    const prev = new Map([...enemyRow.querySelectorAll(".fair-unit"), ...myRow.querySelectorAll(".fair-unit")].map(n => [n.dataset.uid, Number(n.querySelector(".fu-dif").textContent)]));
    enemyRow.replaceChildren(...frame.boards[1 - mineSide].map(u => unitEl(u, { onTap: () => {} })));
    myRow.replaceChildren(...frame.boards[mineSide].map(u => unitEl(u, { onTap: () => {} })));
    mountIcons(view);
    for (const n of view.querySelectorAll(".fair-unit")) {
      const before = prev.get(n.dataset.uid);
      const now = Number(n.querySelector(".fu-dif").textContent);
      if (before !== undefined && now < before) { const f = el("span", `-${before - now}`, "fair-float"); n.append(f); n.classList.add("hurt"); }
      if (before === undefined && prev.size) n.classList.add("arrive");
    }
  };
  const find = uid => view.querySelector(`.fair-unit[data-uid="${uid}"]`);
  for (const frame of res.frames) {
    if (skipFight) break;
    if (frame.kind === "attack") {
      const a = find(frame.uid), b = find(frame.target);
      if (a && b) {
        const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
        D.sound("attack");
        a.classList.add("lunging");
        a.animate?.([{ transform: "translate(0,0)" }, { transform: `translate(${(rb.left - ra.left) * 0.8}px, ${(rb.top - ra.top) * 0.8}px)` }, { transform: "translate(0,0)" }], { duration: 420 * D.speed(), easing: "ease-in-out" });
        await wait(330);
      }
      continue;
    }
    draw(frame);
    if (frame.kind === "hit") { D.sound("hit"); await wait(260); }
    else if (frame.kind === "death") { D.sound("death"); await wait(160); }
    else if (frame.kind === "shield") { const n = find(frame.uid); n?.classList.add("pop"); await wait(220); }
    else await wait(frame.kind === "start" ? 650 : frame.kind === "ready" ? 450 : 250);
  }
  draw(res.frames.at(-1));
  const won = res.winner === mineSide, lost = res.winner === 1 - mineSide;
  banner.className = `fair-banner ${won ? "won" : lost ? "lost" : "draw"}`;
  banner.replaceChildren(el("strong", won ? t("Vittoria!") : lost ? t("Sconfitta") : t("Pareggio")),
    el("span", won ? (opp ? t("{name} perde {n} punti vita.", { name: opp.name, n: res.damage }) : t("Il fantasma si dissolve.")) : lost ? t("Perdi {n} punti vita.", { n: res.damage }) : t("Nessun danno.")));
  if (allyRes) {
    const ally = teammate(g, p);
    const side = allyRes.a === ally.idx ? 0 : 1;
    const word = allyRes.winner === side ? t("vittoria") : allyRes.winner === 1 - side ? t("sconfitta, {n} danni", { n: allyRes.damage }) : t("pareggio");
    banner.append(el("small", t("Il tuo alleato {name}: {result}. Vita della coppia: {life}.", { name: ally.name, result: word, life: p.life }), "fair-ally-line"));
  }
  D.sound(won ? "win" : lost ? "lose" : "select");
  skip.remove();
  const next = btn(p.alive && !g.over ? t("Torna al Banco") : t("Vedi la classifica"), null, "primary");
  view.append(next);
  next.focus();
  await new Promise(res2 => { next.onclick = res2; if (skipFight) setTimeout(res2, 900); });
}

// ---------- Classifica e premi ----------
function finish() {
  const p = me();
  // se il giocatore è uscito prima della fine, la Fiera si conclude da sola per completare la classifica
  while (!g.over) { startTurn(g); for (const x of alive(g)) aiTurn(g, x); playRound(g); }
  const place = p.place;
  const pairs = isPairs(g);
  const famePlace = pairs ? pairFamePlace(place) : place;   // posto equivalente per Fama, missioni e imprese
  const shards = (pairs ? rules.pairPlaces[place] : rules.places[place]) ?? 15;
  addShards(shards, pairs ? t("La Fiera in coppia: {n}° posto", { n: place }) : t("La Fiera del Velo: {n}° posto", { n: place }));
  const profile = loadProfile();
  const rec = { ...fairRecord(profile) };
  rec.played++;
  if (pairs) { rec.pairs = (rec.pairs ?? 0) + 1; if (place === 1) rec.pairWins = (rec.pairWins ?? 0) + 1; }
  else {
    rec.best = rec.best ? Math.min(rec.best, place) : place;
    if (place === 1) rec.wins++;
    if (place <= 4) rec.top4++;
  }
  const fame = applyFame(rec, famePlace, g.difficulty);
  profile.fiera = fame.record;
  saveProfile(profile);
  if (fame.reward) addShards(fame.reward, t("La Fiera del Velo: nuovo rango"));
  const event = { won: famePlace <= 4, level: g.difficulty, kind: "fiera", hero: null, faction: null, fieraPlace: famePlace, turns: g.turn, stats: { cards: 0, creatures: 0, spells: 0, heroDamage: 0, kills: 0, powers: 0 } };
  const levelBefore = trackState().level;
  recordEvent(event);
  recordAchievements(event);
  const levelNow = trackState().level;
  D.updateWallet();
  try { localStorage.removeItem(saveKey); } catch { /* ok */ }
  D.sound(place === 1 ? "win" : place <= 4 ? "reward" : "lose");
  const view = el("div", undefined, "fair-end");
  const crest = el("img"); crest.src = "assets/fiera/simbolo-fiera.webp"; crest.alt = ""; crest.className = "fair-end-crest";
  view.append(crest, el("h2", pairs ? (place === 1 ? t("Tu e il tuo alleato avete vinto la Fiera!") : t("{n}° posto su 4 coppie", { n: place })) : place === 1 ? t("Hai vinto la Fiera del Velo!") : t("{n}° posto", { n: place })),
    el("p", famePlace <= 4 ? (pairs ? t("La vostra coppia è nella metà alta: la Fiera vi ricorderà.") : t("Sei tra i primi quattro: la Fiera ti ricorderà.")) : t("La Fiera si è presa la tua anima. Per stanotte."), "muted"),
    el("p", t("+{n} Schegge", { n: shards }), "reward-line"),
    el("p", t("+{n} XP Percorso", { n: event.won ? xpFor.win : xpFor.loss }) + (levelNow > levelBefore ? ` · ${t("Percorso ricompense: livello {n} raggiunto, riscatta il premio in Missioni!", { n: levelNow })}` : ""), "reward-line"));
  // rango: Fama guadagnata o persa, barra verso il prossimo rango, promozione
  const rank = el("div", undefined, `fair-rank end${fame.promoted ? " promoted" : ""}`);
  const pr = rankProgress(fame.after);
  const words = el("div", undefined, "fr-words");
  words.append(el("small", fame.promoted ? t("Nuovo rango!") : t("Il tuo rango nella Fiera")), el("strong", t(pr.now.name)));
  const bar = el("span", undefined, "fr-bar");
  const fill = el("i"); fill.style.width = `${Math.round(pr.share * 100)}%`; bar.append(fill);
  words.append(bar, el("small", `${fame.delta >= 0 ? "+" : ""}${fame.delta} ${t("Fama")} · ${pr.next ? t("mancano {n} per {rank}", { n: pr.need, rank: t(pr.next.name) }) : t("rango massimo raggiunto")}`, `fr-next ${fame.delta >= 0 ? "up" : "down"}`));
  rank.append(rankBadge(rankIndex(fame.after)), words);
  view.append(rank);
  if (fame.reward) view.append(el("p", t("Premio del nuovo rango: +{n} Schegge", { n: fame.reward }), "reward-line"));
  const list = el("ol", undefined, "fair-final");
  for (const x of standings(g)) {
    const li = el("li", undefined, x.human ? "mine" : pairs && x.team === p.team ? "ally" : "");
    const img = el("img"); img.src = portraitOf(x); img.alt = "";
    const f = fameFor(pairs ? pairFamePlace(x.place) : x.place, g.difficulty);
    li.append(el("b", `${x.place}°`), img, el("strong", x.name), el("small", t(fairPowers[x.hero].name)),
      el("span", `+${(pairs ? rules.pairPlaces[x.place] : rules.places[x.place]) ?? 15} ${t("Schegge")} · ${f > 0 ? "+" : ""}${f} ${t("Fama")}`, "ff-prize"));
    list.append(li);
  }
  const actions = el("div", undefined, "actions");
  actions.append(btn(t("Gioca ancora"), () => chooseHero(g.difficulty, g.mode), "primary"), btn(t("Menu"), () => { g = null; closeScreen(); }));
  view.append(list, actions);
  screen.replaceChildren(view);
}

// per i test automatici
export const fairDebug = { game: () => g, endTurn, showShop };
