// La Fiera del Velo: schermate (ingresso, scelta dell'eroe, Banco, combattimento, classifica finale).
// Il motore è in fiera.mjs, gli avversari in fiera-ia.mjs. app.mjs passa con setupFiera le funzioni che servono
// (disegno delle carte, suoni, musica, aggiornamento delle Schegge, ritorno al menu).
import { t } from "./i18n.mjs";
import { icon, mountIcons } from "./icons.mjs";
import { heroWithId } from "./heroes.mjs";
import { loadProfile, saveProfile, addShards } from "./profile.mjs";
import { recordEvent } from "./missions.mjs";
import { recordAchievements } from "./achievements.mjs";
import { fairCard, fairKeywords, fairName } from "./fiera-dati.mjs";
import {
  rules, fairPowers, createGame, startTurn, buy, sell, roll, toggleFreeze, levelUp, levelCost, rollCost, buyCost, play, move,
  pickDiscover, usePower, canUsePower, playRound, alive, standings, heroOffer, saveGame, loadGame,
} from "./fiera.mjs";
import { aiTurn } from "./fiera-ia.mjs";

const D = { cardFace: null, sound: () => {}, buzz: () => {}, playMusic: () => {}, updateWallet: () => {}, back: () => {}, speed: () => 1 };
export function setupFiera(deps) { Object.assign(D, deps); }

const saveKey = "veilbreak-fiera";
const opponentNames = ["Il Mangiafuoco", "La Contessa Grigia", "Mastro Uncino", "La Vedova Rossa", "Il Cartomante", "Zia Lanterna", "Il Barone Muto", "La Domatrice", "Il Notaio Cieco", "La Sorella Corvo", "Il Venditore d'Ossa"];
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
    const b = btn(t(d), () => { level = d; try { localStorage.setItem("veilbreak-fiera-livello", d); } catch { /* ok */ } drawLevels(); }, d === level ? "on" : "");
    b.setAttribute("aria-pressed", d === level);
    return b;
  }));
  drawLevels();
  const actions = el("div", undefined, "actions");
  const saved = savedFair();
  if (saved) actions.append(btn(t("Riprendi la partita (turno {n})", { n: saved.turn }), () => { g = saved; openScreen(); showShop(); }, "primary"));
  actions.append(btn(t("Entra nella Fiera"), () => { if (saved && !confirm(t("Iniziare una nuova partita? Quella in corso andrà persa."))) return; chooseHero(level); }, saved ? "" : "primary"));
  const prizes = el("p", t("Premi: 1° 120 Schegge · 2° 90 · 3° 70 · 4° 50 · dal 5° in giù 15. Ogni partita fa avanzare il Percorso ricompense."), "muted");
  const guide = el("details", undefined, "fair-guide");
  guide.append(el("summary", t("Come si gioca")));
  const ul = el("ul");
  for (const line of [
    t("Ogni turno ricevi oboli: 3 al primo, uno in più a ogni turno, fino a 10."),
    t("Al Banco compri creature (3 oboli), rinnovi le offerte (1 obolo) o le congeli per il turno dopo."),
    t("Sali di Livello di Fiera per trovare creature più forti: il costo scende di 1 a ogni turno."),
    t("Tocca una creatura per sceglierla, poi usa i pulsanti in basso: compra, gioca, vendi o spostala."),
    t("Il combattimento è automatico: attaccano a turno da sinistra a destra, contro bersagli a caso."),
    t("Chi vince toglie al rivale il proprio Livello di Fiera più i livelli delle creature rimaste."),
  ]) ul.append(el("li", line));
  const kw = el("dl", undefined, "fair-keywords");
  for (const [name, text] of fairKeywords) kw.append(el("dt", t(name)), el("dd", t(text)));
  guide.append(ul, kw);
  panel.replaceChildren(head, cover, info, stats, el("h3", t("Difficoltà")), levels, actions, prizes, guide);
}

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

function chooseHero(level) {
  const seed = Date.now() >>> 0;
  const names = [null, ...shuffleNames(seed)];
  openScreen();
  const box = el("div", undefined, "fair-heroes");
  box.append(el("h2", t("Scegli il tuo campione")), el("p", t("Ogni campione ha un potere diverso nella Fiera."), "muted"));
  const grid = el("div", undefined, "fair-hero-grid");
  for (const id of heroOffer(seed)) {
    const h = heroWithId(id), pw = fairPowers[id];
    const b = btn(undefined, () => {
      g = createGame({ seed, difficulty: level, human: { name: h.name, hero: id }, names });
      D.sound("select");
      startTurn(g);
      showShop();
    }, "fair-hero");
    const img = el("img"); img.src = h.portrait; img.alt = "";
    b.append(img, el("strong", h.name), el("b", t(pw.name)), el("small", t(pw.text)));
    grid.append(b);
  }
  box.append(grid, btn(t("‹ Indietro"), closeScreen));
  screen.replaceChildren(box);
}
function shuffleNames(seed) {
  const list = [...opponentNames];
  let s = seed;
  for (let i = list.length - 1; i > 0; i--) { s = (s * 1103515245 + 12345) >>> 0; const j = s % (i + 1); [list[i], list[j]] = [list[j], list[i]]; }
  return list.slice(0, 7);
}

// ---------- Creature ----------
function cardOf(u) {
  const c = fairCard(u.id);
  return c;
}
function unitEl(u, { zone, index, onTap, small = false } = {}) {
  const c = cardOf(u);
  const b = btn(undefined, onTap, `fair-unit${u.golden ? " golden" : ""}${u.kw.taunt ? " taunt" : ""}${u.kw.shield ? " shielded" : ""}${u.kw.veiled ? " veiled" : ""}${small ? " small" : ""}`);
  b.dataset.uid = u.uid;
  if (zone) b.dataset.zone = zone;
  if (sel && sel.zone === zone && sel.index === index) b.classList.add("selected");
  const face = el("span", undefined, "fu-face");
  if (c.art) { const img = el("img"); img.src = c.art.thumb; img.alt = ""; img.decoding = "async"; img.loading = "lazy"; face.append(img); }
  const body = el("span", undefined, "fu-body");
  body.append(face, el("span", c.tier, "fu-tier"), el("span", u.atk, "fu-att"), el("span", u.hp, "fu-dif"));
  b.append(body);
  const kws = el("span", undefined, "fu-kw");
  const marks = { taunt: "shield", shield: "gem", reborn: "candle", fury: "fury", rapid: "bolt", veiled: "veil", lifesteal: "heart" };
  for (const [k, name] of Object.entries(marks)) if (u.kw[k]) { const s = el("i", undefined, `fk fk-${k}`); s.append(icon(name)); s.title = t(keywordName[k]); kws.append(s); }
  if (kws.childElementCount) body.append(kws);
  if (!small) b.append(el("span", c.name, "fu-name"));
  b.setAttribute("aria-label", `${c.name}${u.golden ? ` (${t("Ascesa")})` : ""}, ${t("Livello {n}", { n: c.tier })}, ${t("Attacco {a} · Difesa {d}", { a: u.atk, d: u.hp })}`);
  return b;
}
const keywordName = { taunt: "Provocazione", shield: "Guscio", reborn: "Ritorno", fury: "Furia", rapid: "Rapidità", veiled: "Velato", lifesteal: "Rubavita", sniper: "Cecchino" };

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
function showShop(message = "") {
  if (!screen) openScreen();
  const p = me();
  if (!p) return;
  store();
  const wrap = el("div", undefined, "fair-shop-view");
  wrap.append(topBar(p), leaderboard());
  // Banco
  const shopZone = el("section", undefined, "fair-zone fair-bank");
  shopZone.setAttribute("aria-label", t("Banco"));
  const bankHead = el("div", undefined, "fair-zone-head");
  bankHead.append(el("strong", t("Banco · Livello {n}", { n: p.level })));
  if (p.frozen) bankHead.append(el("span", t("Congelato"), "fair-frozen-tag"));
  shopZone.append(bankHead);
  const shopRow = el("div", undefined, `fair-row${p.frozen ? " frozen" : ""}`);
  shopRow.style.setProperty("--n", Math.max(4, p.shop.length));
  p.shop.forEach((u, i) => shopRow.append(unitEl(u, { zone: "shop", index: i, onTap: () => select("shop", i) })));
  if (!p.shop.length) shopRow.append(el("p", t("Il Banco è vuoto: rinnovalo."), "muted"));
  shopZone.append(shopRow);
  // Campo
  const boardZone = el("section", undefined, "fair-zone fair-board");
  boardZone.setAttribute("aria-label", t("Il tuo campo"));
  boardZone.append(el("div", t("Il tuo campo · {n}/{max}", { n: p.board.length, max: rules.boardMax }), "fair-zone-head"));
  const boardRow = el("div", undefined, "fair-row");
  p.board.forEach((u, i) => boardRow.append(unitEl(u, { zone: "board", index: i, onTap: () => select("board", i) })));
  for (let i = p.board.length; i < rules.boardMax; i++) boardRow.append(el("span", undefined, "fair-slot"));
  boardZone.append(boardRow);
  // Mano
  const handZone = el("section", undefined, "fair-zone fair-hand");
  handZone.setAttribute("aria-label", t("Mano"));
  handZone.append(el("div", t("Mano · {n}/{max}", { n: p.hand.length, max: rules.handMax }), "fair-zone-head"));
  const handRow = el("div", undefined, "fair-row fair-hand-row");
  handRow.style.setProperty("--n", Math.max(5, Math.min(7, p.hand.length)));
  p.hand.forEach((u, i) => handRow.append(unitEl(u, { zone: "hand", index: i, onTap: () => select("hand", i), })));
  if (!p.hand.length) handRow.append(el("p", t("Le creature comprate arrivano qui: toccale per giocarle nel campo."), "muted fair-hint"));
  handZone.append(handRow);
  const status = el("p", message, "fair-status");
  status.setAttribute("role", "status");
  wrap.append(shopZone, boardZone, handZone, status, actionBar(p));
  screen.replaceChildren(wrap);
  if (p.discover) showDiscover(p);
  mountIcons(screen);
}

function topBar(p) {
  const bar = el("div", undefined, "fair-top");
  const hero = el("div", undefined, "fair-me");
  const img = el("img"); img.src = portraitOf(p); img.alt = "";
  hero.append(img, el("b", p.life, "fair-life"));
  hero.title = t("Punti vita");
  const coins = el("div", undefined, "fair-coins");
  const coin = el("img"); coin.src = "assets/fiera/simbolo-fiera.webp"; coin.alt = "";
  coins.append(coin, el("b", `${p.gold}/${p.maxGold}`));
  coins.setAttribute("aria-label", t("{n} oboli", { n: p.gold }));
  const turn = el("div", t("Turno {n}", { n: g.turn }), "fair-turn");
  const lvl = btn(undefined, () => act(() => levelUp(g, p), "level"), "fair-level");
  lvl.append(el("small", t("Livello")), el("b", p.level));
  if (p.level < 6) lvl.append(el("span", t("Sali · {n}", { n: levelCost(p) }), "fair-cost"));
  lvl.disabled = p.level >= 6 || p.gold < levelCost(p) || Boolean(p.discover);
  lvl.setAttribute("aria-label", p.level < 6 ? t("Sali al Livello di Fiera {n} per {c} oboli", { n: p.level + 1, c: levelCost(p) }) : t("Livello di Fiera massimo"));
  const pw = fairPowers[p.hero];
  const power = btn(undefined, () => act(() => usePower(g, p), "power"), `fair-power${pw.passive ? " passive" : ""}${p.powerUsed ? " used" : ""}`);
  power.append(icon(pw.passive ? "moon" : "bolt"), el("small", t(pw.name)));
  if (!pw.passive) power.append(el("span", String(pw.cost), "fair-cost"));
  power.disabled = !pw.passive && !canUsePower(p);
  power.title = t(pw.text);
  power.setAttribute("aria-label", `${t(pw.name)}: ${t(pw.text)}`);
  if (pw.passive) power.onclick = () => showToast(`${t(pw.name)}: ${t(pw.text)}`);
  const menu = btn(undefined, () => { if (confirm(t("Uscire dalla Fiera? La partita resta salvata e potrai riprenderla."))) closeScreen(); }, "fair-exit");
  menu.append(icon("lock"));
  menu.setAttribute("aria-label", t("Esci (la partita resta salvata)"));
  bar.append(menu, hero, turn, coins, lvl, power);
  if (p.tide) { const tide = el("div", undefined, "fair-tide"); tide.append(icon("wave"), el("b", p.tide)); tide.title = t("Acqua alta"); bar.append(tide); }
  return bar;
}

function leaderboard() {
  const list = el("ol", undefined, "fair-board-list");
  list.setAttribute("aria-label", t("Classifica"));
  const order = [...g.players].sort((a, b) => (b.alive - a.alive) || (a.alive ? b.life - a.life : a.place - b.place));
  for (const p of order) {
    const li = el("li", undefined, `${p.human ? "mine" : ""}${p.alive ? "" : " out"}${p.lastResult ? ` r-${p.lastResult}` : ""}`);
    const b = btn(undefined, () => showRival(p));
    const img = el("img"); img.src = portraitOf(p); img.alt = "";
    b.append(img, el("b", p.alive ? p.life : `${p.place}°`, "lb-life"), el("small", t("L{n}", { n: p.level }), "lb-level"));
    b.setAttribute("aria-label", `${p.name}: ${p.alive ? t("{n} punti vita", { n: p.life }) : t("eliminato, {n}° posto", { n: p.place })}`);
    li.append(b);
    list.append(li);
  }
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
  box.append(el("h4", p.human ? t("Il tuo campo") : t("Campo all'ultimo combattimento")), row, btn(t("Chiudi"), () => layer.remove(), "primary"));
  layer.append(box);
  layer.addEventListener("click", e => { if (e.target === layer) layer.remove(); });
  screen.append(layer);
}

function select(zone, index) {
  sel = sel && sel.zone === zone && sel.index === index ? null : { zone, index };
  D.sound("select");
  showShop();
}

function actionBar(p) {
  const bar = el("div", undefined, "fair-actions");
  if (sel) {
    const list = sel.zone === "shop" ? p.shop : sel.zone === "board" ? p.board : p.hand;
    const u = list[sel.index];
    if (!u) { sel = null; return actionBar(p); }
    const c = cardOf(u);
    bar.append(el("strong", c.name, "fair-sel-name"));
    if (sel.zone === "shop") {
      const b = btn(t("Compra · {n}", { n: buyCost(p) }), () => { const i = sel.index; sel = null; act(() => buy(g, p, i), "buy"); }, "primary");
      b.disabled = p.gold < buyCost(p) || p.hand.length >= rules.handMax;
      bar.append(b);
    }
    if (sel.zone === "hand") {
      const b = btn(t("Gioca"), () => { const i = sel.index; sel = null; act(() => play(g, p, i), "play"); }, "primary");
      b.disabled = p.board.length >= rules.boardMax;
      bar.append(b);
    }
    if (sel.zone === "board") {
      const i = sel.index;
      const left = btn("◀", () => { if (move(g, p, i, i - 1)) sel.index = i - 1; showShop(); }); left.disabled = i === 0; left.setAttribute("aria-label", t("Sposta a sinistra"));
      const right = btn("▶", () => { if (move(g, p, i, i + 1)) sel.index = i + 1; showShop(); }); right.disabled = i >= p.board.length - 1; right.setAttribute("aria-label", t("Sposta a destra"));
      bar.append(left, right, btn(t("Vendi · +{n}", { n: u.id === 225 ? (u.golden ? 3 : 2) : rules.sell }), () => { sel = null; act(() => sell(g, p, i), "sell"); }, "danger"));
    }
    bar.append(btn(t("Dettagli"), () => showDetails(u)));
    return bar;
  }
  const rc = rollCost(p);
  const r = btn(rc ? t("Rinnova · {n}", { n: rc }) : t("Rinnova · gratis"), () => act(() => roll(g, p), "roll"));
  r.disabled = p.gold < rc || Boolean(p.discover);
  const f = btn(p.frozen ? t("Scongela") : t("Congela"), () => act(() => toggleFreeze(g, p), "freeze"), p.frozen ? "on" : "");
  f.setAttribute("aria-pressed", p.frozen);
  const go = btn(t("Combatti!"), () => endTurn(), "primary fair-go");
  go.disabled = busy;
  bar.append(r, f, go);
  return bar;
}

const actionSounds = { buy: "summon", play: "play", sell: "mana", roll: "cast", level: "reward", power: "power", freeze: "select" };
function act(fn, kind) {
  if (busy) return;
  const p = me();
  const before = p.hand.filter(u => u.golden).length;
  if (!fn()) { D.sound("select"); D.buzz(20); return; }
  D.sound(actionSounds[kind] ?? "select");
  let msg = "";
  if (p.hand.filter(u => u.golden).length > before) { msg = t("Ascesa! Tre copie si sono fuse: giocala per scegliere una creatura del livello superiore."); D.sound("reward"); }
  if (kind === "level") msg = t("Livello di Fiera {n}: il Banco offre creature più forti.", { n: p.level });
  showShop(msg);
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
  if (p.discover) return showDiscover(p);
  busy = true;
  sel = null;
  for (const x of alive(g)) if (!x.human) aiTurn(g, x);
  const results = playRound(g, { record: p.idx });
  lastResult = results.find(r => r.a === p.idx || r.b === p.idx);
  store();
  await showFight(lastResult);
  busy = false;
  if (!p.alive || g.over) return finish();
  startTurn(g);
  store();
  D.sound("turn");
  showShop(t("Turno {n}: {g} oboli.", { n: g.turn, g: p.gold }));
}

async function showFight(res) {
  const p = me();
  const mineSide = res.a === p.idx ? 0 : 1;
  const opp = res.b === -1 ? null : g.players[mineSide === 0 ? res.b : res.a];
  skipFight = false;
  const view = el("div", undefined, "fair-fight");
  const head = el("div", undefined, "fair-fight-head");
  const vs = (who, name, life) => { const d = el("div", undefined, "fair-vs"); const i = el("img"); i.src = who ? portraitOf(who) : "assets/fiera/simbolo-fiera.webp"; i.alt = ""; d.append(i, el("strong", name), el("b", life)); return d; };
  head.append(vs(opp, opp ? opp.name : t("Fantasma di {name}", { name: g.ghost ? g.players[g.ghost.ghostOf]?.name ?? "" : "" }), opp ? opp.life : ""), el("span", t("contro"), "fair-vs-word"), vs(p, p.name, p.life));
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
  const shards = rules.places[place] ?? 15;
  addShards(shards, t("La Fiera del Velo: {n}° posto", { n: place }));
  const profile = loadProfile();
  const rec = { ...fairRecord(profile) };
  rec.played++;
  rec.best = rec.best ? Math.min(rec.best, place) : place;
  if (place === 1) rec.wins++;
  if (place <= 4) rec.top4++;
  profile.fiera = rec;
  saveProfile(profile);
  const event = { won: place <= 4, level: g.difficulty, kind: "fiera", hero: null, faction: null, fieraPlace: place, turns: g.turn, stats: { cards: 0, creatures: 0, spells: 0, heroDamage: 0, kills: 0, powers: 0 } };
  recordEvent(event);
  recordAchievements(event);
  D.updateWallet();
  try { localStorage.removeItem(saveKey); } catch { /* ok */ }
  D.sound(place === 1 ? "win" : place <= 4 ? "reward" : "lose");
  const view = el("div", undefined, "fair-end");
  const crest = el("img"); crest.src = "assets/fiera/simbolo-fiera.webp"; crest.alt = ""; crest.className = "fair-end-crest";
  view.append(crest, el("h2", place === 1 ? t("Hai vinto la Fiera del Velo!") : t("{n}° posto", { n: place })),
    el("p", place <= 4 ? t("Sei tra i primi quattro: la Fiera ti ricorderà.") : t("La Fiera si è presa la tua anima. Per stanotte."), "muted"),
    el("p", t("+{n} Schegge", { n: shards }), "reward-line"));
  const list = el("ol", undefined, "fair-final");
  for (const x of standings(g)) {
    const li = el("li", undefined, x.human ? "mine" : "");
    const img = el("img"); img.src = portraitOf(x); img.alt = "";
    li.append(el("b", `${x.place}°`), img, el("strong", x.name), el("small", t(fairPowers[x.hero].name)));
    list.append(li);
  }
  const actions = el("div", undefined, "actions");
  actions.append(btn(t("Gioca ancora"), () => chooseHero(g.difficulty), "primary"), btn(t("Menu"), () => { g = null; closeScreen(); }));
  view.append(list, actions);
  screen.replaceChildren(view);
}

// per i test automatici
export const fairDebug = { game: () => g, endTurn, showShop };
