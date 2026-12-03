// La Fiera del Velo: motore della modalità a Banco (otto giocatori, combattimento automatico).
// Funzioni pure sullo stato della partita, senza interfaccia: le usano fiera-ui.mjs, l'IA, i test e le simulazioni.
import { fairCard, poolIds, keywordsOf } from "./fiera-dati.mjs";
import { tribes as allTribes } from "./tribes.mjs";

export const rules = {
  life: 30, players: 8, boardMax: 7, handMax: 10, buy: 3, sell: 1, roll: 1, maxGold: 10, startGold: 3,
  shopSize: [0, 3, 4, 4, 5, 5, 6],
  upCost: [0, 5, 7, 8, 9, 10, 0],     // costo per salire dal livello indicato al successivo (scende di 1 a ogni turno)
  copies: [0, 16, 15, 13, 11, 9, 7],  // copie di ogni creatura nel Banco comune, per livello
  tribesPerGame: 5,
  places: [0, 120, 90, 70, 50, 15, 15, 15, 15],   // Schegge per piazzamento
};
// danni massimi all'eroe in un combattimento: pochi nei primi turni
export const damageCap = turn => (turn <= 3 ? 5 : turn <= 7 ? 10 : turn <= 14 ? 15 : 99);
// dal turno 15 la Fiera si chiude: ogni sconfitta costa 2 danni in più per turno oltre il 14
export const lateDamage = turn => Math.max(0, turn - 14) * 2;

// ---------- Poteri degli eroi nella Fiera ----------
// cost: oboli (una volta per turno); passive: sempre attivo
export const fairPowers = {
  "Corte di Hollow": { name: "Decreto d'Investitura", text: "1 obolo: una tua creatura a caso ottiene +1/+1.", cost: 1 },
  "Patto Neon": { name: "Scarica Mirata", text: "Passivo. Inizio combattimento: infligge 3 danni a una creatura nemica a caso.", passive: true },
  "Senza Santi": { name: "Liturgia del Sangue", text: "2 oboli: le creature del tuo campo ottengono +1 Difesa.", cost: 2 },
  "Sottocittà": { name: "Scatto dai Cunicoli", text: "Passivo. Inizio combattimento: la tua creatura più a sinistra ottiene +2/+2.", passive: true },
  "Carnevale degli Annegati": { name: "Fili del Burattinaio", text: "1 obolo: evoca una Marionetta 1/1 con Guscio e Provocazione.", cost: 1 },
  "orfeo-grimm": { name: "Sigillo d'Ufficio", text: "Passivo. Salire di Livello di Fiera costa 2 oboli in meno.", passive: true },
  "dex-halogen": { name: "Sovraccarico", text: "Passivo. Dopo ogni combattimento vinto guadagni 2 oboli nel turno seguente.", passive: true },
  "ottavia": { name: "Lama Votiva", text: "Passivo. Inizio combattimento: infligge 1 danno a due creature nemiche a caso.", passive: true },
  "nonna-ines": { name: "Richiamo dei Cunicoli", text: "Passivo. I primi due rinnovi del Banco di ogni turno sono gratuiti.", passive: true },
  "vittoria-sale": { name: "Rogito Notturno", text: "0 oboli: guadagni 2 oboli e subisci 2 danni.", cost: 0 },
  "kira-statica": { name: "Picco di Tensione", text: "1 obolo: una tua creatura a caso ottiene +2 Attacco.", cost: 1 },
  "padre-lazzaro": { name: "Seconda Veglia", text: "Passivo. Inizio combattimento: la tua creatura più a destra ottiene Ritorno.", passive: true },
};
export const fairHeroIds = Object.keys(fairPowers);

// ---------- Casualità ripetibile ----------
export function makeRandom(seed = Date.now()) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
// casualità salvabile: lo stato sta nella partita (g.rs), così una partita interrotta si riprende uguale
function attachRandom(g) {
  Object.defineProperty(g, "r", { enumerable: false, configurable: true, value: () => {
    let a = (g.rs + 0x6d2b79f5) | 0;
    g.rs = a >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  } });
  return g;
}
export const saveGame = g => JSON.stringify(g);
export function loadGame(text) {
  try { const g = JSON.parse(text); if (!g || !Array.isArray(g.players) || g.over) return null; return attachRandom(g); } catch { return null; }
}
const pickOne = (r, list) => list[Math.floor(r() * list.length)];
function shuffle(r, list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// ---------- Creature ----------
export function makeUnit(g, id, golden = false) {
  const c = fairCard(id);
  const m = golden ? 2 : 1;
  return { uid: g.uid++, id, atk: c.attack * m, hp: c.health * m, golden, tier: c.tier, tribe: c.tribe, kw: keywordsOf(id) };
}
const mult = u => (u.golden ? 2 : 1);
const cloneUnit = u => ({ ...u, kw: { ...u.kw } });
const isTribe = (u, tribe) => u.tribe === tribe;

// ---------- Inizio partita ----------
// options: { seed, human: { name, hero }, difficulty: "Facile"|"Normale"|"Difficile", names }
export function heroOffer(seed = Date.now(), count = 2) {
  return shuffle(makeRandom(seed ^ 0x5eed), fairHeroIds).slice(0, count);
}

export const personas = ["equilibrato", "aggressivo", "costruttore", "tribale"];

export function createGame({ seed = Date.now(), human = null, difficulty = "Normale", names = [] } = {}) {
  const g = { seed, rs: seed >>> 0, uid: 1, turn: 0, difficulty, players: [], pool: {}, tribes: [], over: false, ghost: null, round: [] };
  attachRandom(g);
  const r = g.r;
  g.tribes = shuffle(r, allTribes).slice(0, rules.tribesPerGame);
  for (const id of poolIds()) {
    const c = fairCard(id);
    if (c.tribe && !g.tribes.includes(c.tribe)) continue;
    g.pool[id] = rules.copies[c.tier];
  }
  const heroes = shuffle(r, fairHeroIds.filter(h => h !== human?.hero));
  for (let i = 0; i < rules.players; i++) {
    const isHuman = i === 0 && human;
    g.players.push({
      idx: i, name: isHuman ? human.name : names[i] ?? `Campione ${i}`, hero: isHuman ? human.hero : heroes.pop(),
      human: Boolean(isHuman), persona: personas[i % personas.length], favor: null,
      life: rules.life, level: 1, upCost: rules.upCost[1], gold: 0, maxGold: 0, bonusGold: 0,
      shop: [], frozen: false, board: [], hand: [], tide: 0, discount: 0, freeRolls: 0, rolls: 0, powerUsed: false,
      discover: null, place: null, lastOpp: null, alive: true, wins: 0, losses: 0, lastResult: null, history: [],
    });
  }
  return g;
}

export const alive = g => g.players.filter(p => p.alive);
export const human = g => g.players.find(p => p.human) ?? null;

// ---------- Banco ----------
function drawFromPool(g, maxTier, count) {
  const out = [];
  for (let n = 0; n < count; n++) {
    const ids = Object.keys(g.pool).filter(id => g.pool[id] > 0 && fairCard(Number(id)).tier <= maxTier);
    const total = ids.reduce((s, id) => s + g.pool[id], 0);
    if (!total) break;
    let x = g.r() * total;
    let chosen = ids[0];
    for (const id of ids) { x -= g.pool[id]; if (x < 0) { chosen = id; break; } }
    g.pool[chosen]--;
    out.push(makeUnit(g, Number(chosen)));
  }
  return out;
}
function returnToPool(g, unit) {
  if (g.pool[unit.id] === undefined) return;   // pedine e creature di altri tipi
  g.pool[unit.id] += unit.golden ? 3 : 1;
}
function refreshShop(g, p) {
  for (const u of p.shop) returnToPool(g, u);
  p.shop = drawFromPool(g, p.level, rules.shopSize[p.level]);
}

const hasOnBoard = (p, id) => p.board.some(u => u.id === id && !u.silenced);
const countOnBoard = (p, id) => p.board.filter(u => u.id === id).reduce((s, u) => s + mult(u), 0);
const healHero = (p, n) => { p.life = Math.min(rules.life, p.life + n); };
const hurtHero = (p, n) => { p.life -= n; };
const buff = (u, a, h) => { u.atk += a; u.hp += h; };
const others = (list, u) => list.filter(x => x !== u);

export function levelCost(p) {
  if (p.level >= 6) return Infinity;
  return Math.max(0, p.upCost - (p.hero === "orfeo-grimm" ? 2 : 0));
}
export const rollCost = p => (p.freeRolls > 0 || (p.rolls === 0 && hasOnBoard(p, 206)) || (p.rolls < 2 && p.hero === "nonna-ines") ? 0 : rules.roll);
export const buyCost = p => Math.max(0, rules.buy - p.discount);

export function startTurn(g) {
  g.turn++;
  for (const p of alive(g)) {
    p.maxGold = Math.min(rules.maxGold, rules.startGold + g.turn - 1);
    if (g.turn > 1) p.upCost = Math.max(0, p.upCost - 1);
    let extra = p.bonusGold;
    p.bonusGold = 0;
    extra += countOnBoard(p, 2);                                     // Il Locatore
    if (p.tide >= 5 && p.board.some(u => u.id === 222)) extra += 1;  // Pescatore di Oboli
    p.gold = p.maxGold + extra;
    p.powerUsed = false; p.discount = 0; p.freeRolls = 0; p.rolls = 0;
    if (!p.frozen) refreshShop(g, p);
    p.frozen = false;
  }
  g.phase = "shop";
}

export function buy(g, p, index) {
  const u = p.shop[index];
  const cost = buyCost(p);
  if (!u || p.gold < cost || p.hand.length >= rules.handMax || p.discover) return false;
  p.gold -= cost;
  p.discount = 0;
  p.shop.splice(index, 1);
  p.hand.push(u);
  for (const b of p.board) if (!b.silenced && b.id === 201 && isTribe(u, "Umano")) buff(b, mult(b), mult(b));   // Banditore
  checkTriple(g, p);
  return true;
}

export function sell(g, p, index) {
  const u = p.board[index];
  if (!u || p.discover) return false;
  p.board.splice(index, 1);
  p.gold += u.id === 225 ? 1 + mult(u) : rules.sell;   // Ladruncolo del Velo
  if (u.id === 10) { const d = p.board.filter(x => isTribe(x, "Demone")); if (d.length) buff(pickOne(g.r, d), mult(u), mult(u)); }
  for (const b of p.board) if (b.id === 218) for (const d of p.board) if (isTribe(d, "Demone")) buff(d, 2 * mult(b), mult(b));
  returnToPool(g, u);
  return true;
}

export function roll(g, p) {
  const cost = rollCost(p);
  if (p.gold < cost || p.discover) return false;
  p.gold -= cost;
  if (p.freeRolls > 0 && cost === 0) p.freeRolls--;
  p.rolls++;
  p.frozen = false;
  refreshShop(g, p);
  const choir = p.board.some(u => u.id === 206) ? 2 : 1;   // Il Coro dei Dimenticati
  const spectre = (u, n) => (isTribe(u, "Spettro") ? n * choir : n);
  for (const b of [...p.board]) {
    if (b.silenced) continue;
    if (b.id === 204) b.atk += spectre(b, mult(b));
    if (b.id === 72) b.atk += spectre(b, mult(b));
    if (b.id === 26) b.hp += mult(b);
    if (b.id === 205) {
      const s = others(p.board, b).filter(x => isTribe(x, "Spettro"));
      if (s.length) { const t = pickOne(g.r, s); buff(t, spectre(t, mult(b)), spectre(t, mult(b))); }
    }
  }
  return true;
}

export function toggleFreeze(g, p) { p.frozen = !p.frozen; return true; }

export function levelUp(g, p) {
  const cost = levelCost(p);
  if (p.level >= 6 || p.gold < cost) return false;
  p.gold -= cost;
  p.level++;
  p.upCost = rules.upCost[p.level];
  return true;
}

export function move(g, p, from, to) {
  if (from < 0 || from >= p.board.length || to < 0 || to >= p.board.length) return false;
  const [u] = p.board.splice(from, 1);
  p.board.splice(to, 0, u);
  return true;
}

export function canUsePower(p) {
  const pw = fairPowers[p.hero];
  if (!pw || pw.passive || p.powerUsed || p.discover) return false;
  if (p.gold < pw.cost) return false;
  if (p.hero === "Carnevale degli Annegati" && p.board.length >= rules.boardMax) return false;
  if (["Corte di Hollow", "kira-statica", "Senza Santi"].includes(p.hero) && !p.board.length) return false;
  return true;
}
export function usePower(g, p) {
  if (!canUsePower(p)) return false;
  const pw = fairPowers[p.hero];
  p.gold -= pw.cost;
  p.powerUsed = true;
  if (p.hero === "Corte di Hollow") buff(pickOne(g.r, p.board), 1, 1);
  if (p.hero === "kira-statica") pickOne(g.r, p.board).atk += 2;
  if (p.hero === "Senza Santi") for (const u of p.board) u.hp += 1;
  if (p.hero === "Carnevale degli Annegati") { const u = makeUnit(g, 122); u.kw.shield = true; u.kw.taunt = true; p.board.push(u); }
  if (p.hero === "vittoria-sale") { p.gold += 2; hurtHero(p, 2); }
  return true;
}

// Giocare una creatura dalla mano: va nel campo (in fondo o nella posizione scelta) e attiva l'Urlo di battaglia.
export function play(g, p, index, pos = p.board.length) {
  const u = p.hand[index];
  if (!u || p.board.length >= rules.boardMax || p.discover) return false;
  p.hand.splice(index, 1);
  p.board.splice(Math.max(0, Math.min(pos, p.board.length)), 0, u);
  battlecry(g, p, u);
  if (u.golden && !u.discovered) {   // Ascesa: scegli una creatura del livello superiore
    u.discovered = true;
    offerDiscover(g, p, Math.min(6, p.level + 1), true);
  }
  checkTriple(g, p);
  return true;
}

function offerDiscover(g, p, tier, exact) {
  const ids = Object.keys(g.pool).map(Number).filter(id => g.pool[id] > 0 && (exact ? fairCard(id).tier === tier : fairCard(id).tier <= tier));
  const choice = shuffle(g.r, ids).slice(0, 3);
  if (choice.length) p.discover = choice;
}
export function pickDiscover(g, p, i) {
  if (!p.discover) return false;
  const id = p.discover[i];
  if (id === undefined) return false;
  p.discover = null;
  if (g.pool[id] > 0) g.pool[id]--;
  if (p.hand.length < rules.handMax) p.hand.push(makeUnit(g, id));
  checkTriple(g, p);
  return true;
}

function battlecry(g, p, u) {
  const m = mult(u);
  const rest = others(p.board, u);
  switch (u.id) {
    case 3: healHero(p, 3 * m); break;
    case 41: healHero(p, 2 * m); break;
    case 5: for (let i = 0; i < m && p.hand.length < rules.handMax; i++) { const ids = Object.keys(g.pool).map(Number).filter(id => fairCard(id).tier === 1); if (ids.length) p.hand.push(makeUnit(g, pickOne(g.r, ids))); } break;
    case 52: p.gold += m; break;
    case 58: { hurtHero(p, 2); const d = rest.filter(x => isTribe(x, "Demone")); if (d.length) buff(pickOne(g.r, d), 2 * m, 2 * m); break; }
    case 64: { const n = rest.filter(x => isTribe(x, "Umano")).length; buff(u, n * m, n * m); break; }
    case 71: p.freeRolls += m; break;
    case 91: p.tide += m; break;
    case 97: for (const x of rest) if (isTribe(x, "Umano")) x.atk += m; break;
    case 101: if (p.tide >= 2) { p.tide -= 2; buff(u, 2 * m, 2 * m); u.kw.taunt = true; } break;
    case 107: for (let i = 0; i < 2 && p.board.length < rules.boardMax; i++) { const s = makeUnit(g, 122, u.golden); p.board.splice(p.board.indexOf(u) + 1, 0, s); } break;
    case 108: for (let i = 0; i < m && p.shop.length && p.hand.length < rules.handMax; i++) p.hand.push(makeUnit(g, pickOne(g.r, p.shop).id)); break;
    case 211: { const c = rest.filter(x => isTribe(x, "Costrutto") && !x.kw.shield); for (const x of shuffle(g.r, c).slice(0, m)) x.kw.shield = true; break; }
    case 217: {
      if (!rest.length) break;
      const prey = [...rest].sort((a, b) => (a.atk + a.hp) - (b.atk + b.hp))[0];
      buff(u, prey.atk * m, prey.hp * m);
      p.board.splice(p.board.indexOf(prey), 1);
      break;
    }
    case 220: {
      if (!rest.length) break;
      const model = [...rest].sort((a, b) => (b.atk + b.hp) - (a.atk + a.hp))[0];
      Object.assign(u, { id: model.id, atk: model.atk, hp: model.hp + m, tier: model.tier, tribe: model.tribe, kw: { ...model.kw }, golden: u.golden || model.golden });
      break;
    }
    case 226: p.discount += m; break;
    case 227: offerDiscover(g, p, p.level, true); break;
  }
}

// Ascesa: tre copie normali della stessa creatura (campo + mano) diventano una versione dorata in mano.
function checkTriple(g, p) {
  const all = [...p.board, ...p.hand].filter(u => !u.golden);
  const counts = {};
  for (const u of all) counts[u.id] = (counts[u.id] ?? 0) + 1;
  const id = Object.keys(counts).map(Number).find(k => counts[k] >= 3 && !fairCard(k).token);
  if (id === undefined) return;
  const three = all.filter(u => u.id === id).slice(0, 3);
  const c = fairCard(id);
  const gold = makeUnit(g, id, true);
  for (const u of three) {
    gold.atk += u.atk - c.attack; gold.hp += u.hp - c.health;
    for (const [k, v] of Object.entries(u.kw)) if (v) gold.kw[k] = true;
    const list = p.board.includes(u) ? p.board : p.hand;
    list.splice(list.indexOf(u), 1);
  }
  p.hand.push(gold);
  p.triples = (p.triples ?? 0) + 1;
  checkTriple(g, p);
}

// Fine del turno al Banco: effetti «Alla fine del tuo turno».
export function endTurnEffects(g, p) {
  for (const u of [...p.board]) {
    if (u.silenced || !p.board.includes(u)) continue;
    const m = mult(u);
    const rest = others(p.board, u);
    switch (u.id) {
      case 203: for (const x of rest) if (isTribe(x, "Umano")) buff(x, 2 * m, 2 * m); break;
      case 211: for (const x of p.board) if (isTribe(x, "Costrutto")) x.hp += m; break;
      case 216: hurtHero(p, 1); buff(u, m, m); break;
      case 219: {
        const ids = poolIds().filter(id => fairCard(id).tier === 2 && (!fairCard(id).tribe || g.tribes.includes(fairCard(id).tribe)));
        const next = makeUnit(g, pickOne(g.r, ids), u.golden);
        p.board[p.board.indexOf(u)] = next;
        break;
      }
      case 32: healHero(p, m); break;
      case 28: { hurtHero(p, 1); const d = rest.filter(x => isTribe(x, "Demone")); if (d.length) buff(pickOne(g.r, d), 2 * m, m); break; }
      case 11: { const h = rest.filter(x => isTribe(x, "Umano")); if (h.length) buff(pickOne(g.r, h), m, m); break; }
      case 75: { const d = rest.filter(x => isTribe(x, "Demone")); if (d.length) pickOne(g.r, d).atk += 2 * m; break; }
      case 88: for (let i = 0; i < m && p.board.length < rules.boardMax; i++) p.board.splice(p.board.indexOf(u) + 1, 0, makeUnit(g, 60)); break;
    }
  }
  if (p.discover) pickDiscover(g, p, 0);   // una scelta lasciata aperta si chiude da sola
}

// ---------- Combattimento ----------
// Restituisce { winner: 0|1|null, damage, frames } — frames solo se record (per l'animazione del giocatore).
export function fight(g, pa, pb, { record = false, r = g.r, ghost = false } = {}) {
  const sides = [pa, pb].map((p, i) => ({
    i, p, units: p.board.map(cloneUnit), done: new Set(), dead: [], tide: p.tide, heal: 0, level: p.level,
  }));
  const frames = [];
  const snap = (kind, extra = {}) => {
    if (!record) return;
    frames.push({ kind, ...extra, boards: sides.map(s => s.units.map(u => ({ ...u, kw: { ...u.kw } }))) });
  };
  const enemy = s => sides[1 - s.i];
  const live = s => s.units.filter(u => u.hp > 0);
  snap("start");

  const summon = (s, id, pos, golden = false, mod) => {
    if (s.units.length >= rules.boardMax) return null;
    const u = makeUnit(g, id, golden);
    mod?.(u);
    s.units.splice(Math.min(pos, s.units.length), 0, u);
    if (u.kw.rapid) rapidQueue.push([s, u]);
    return u;
  };
  const rapidQueue = [];
  let rapidBusy = false, rapidLeft = 30;

  const damage = (s, u, amount, src, srcSide) => {
    if (amount <= 0 || u.hp <= 0) return;
    if (u.kw.shield) {
      u.kw.shield = false;
      if (record) snap("shield", { side: s.i, uid: u.uid });
      for (const c of s.units) if (c.id === 212 && !c.silenced && c.hp > 0 && isTribe(u, "Costrutto")) for (const x of s.units) if (isTribe(x, "Costrutto")) x.atk += 2 * mult(c);
      return;
    }
    u.hp -= amount;
    if (src?.kw.lifesteal && !src.silenced) srcSide.heal += 1;
    if (!u.silenced) {
      if (u.id === 76) u.atk += mult(u);
      if (u.id === 80) { const nm = others(live(s), u).filter(x => isTribe(x, "Non Morto")); if (nm.length) pickOne(r, nm).atk += mult(u); }
    }
    if (u.hp <= 0 && src && src.hp > 0 && !src.silenced) {
      if (src.id === 56 || src.id === 86) buff(src, mult(src), mult(src));
    }
  };

  const resolveDeaths = () => {
    for (let loop = 0; loop < 20; loop++) {
      let any = false;
      for (const s of sides) {
        const dying = s.units.filter(u => u.hp <= 0);
        if (!dying.length) continue;
        any = true;
        for (const u of dying) {
          const pos = s.units.indexOf(u);
          s.units.splice(pos, 1);
          s.dead.push(u);
          if (record) snap("death", { side: s.i, uid: u.uid });
          const m = mult(u);
          // chi è ancora in campo reagisce alla morte
          for (const w of [...s.units]) {
            if (w.silenced || w.hp <= 0) continue;
            if (w.id === 222) s.tide += mult(w);
            if (w.id === 208 && isTribe(u, "Bestia")) for (let k = 0; k < mult(w); k++) summon(s, 230, s.units.indexOf(w) + 1);
            if (w.id === 214 && isTribe(u, "Non Morto")) { const nm = s.units.filter(x => isTribe(x, "Non Morto") && x.hp > 0); if (nm.length) pickOne(r, nm).atk += 2 * mult(w); }
            if (w.id === 112 && isTribe(u, "Costrutto")) buff(w, mult(w), mult(w));
          }
          let at = pos;
          if (!u.silenced) switch (u.id) {
            case 207: for (let k = 0; k < 2; k++) if (summon(s, 229, at, u.golden)) at++; break;
            case 42: { const sp = live(s).filter(x => isTribe(x, "Spettro")); if (sp.length) buff(pickOne(r, sp), m, m); break; }
            case 61: { const sp = live(s).filter(x => isTribe(x, "Spettro")); if (sp.length) buff(pickOne(r, sp), 2 * m, 2 * m); break; }
            case 45: for (const x of live(s)) if (isTribe(x, "Non Morto")) buff(x, 2 * m, 2 * m); break;
            case 54: for (let k = 0; k < m; k++) if (summon(s, 122, at, false, x => { x.kw.shield = true; })) at++; break;
            case 62: for (let k = 0; k < m; k++) if (summon(s, 8, at)) at++; break;
            case 77: s.heal += 2 * m; break;
            case 82: for (let k = 0; k < m; k++) if (summon(s, 34, at)) at++; break;
            case 83: {
              const best = s.dead.filter(x => x !== u && x.id !== 83).sort((a, b) => (b.atk + b.tier) - (a.atk + a.tier)).slice(0, 2 * m);
              for (const d of best) if (summon(s, d.id, at, d.golden, x => { x.atk = d.atk > 0 ? Math.max(x.atk, d.atk) : x.atk; x.hp = 1; x.kw.reborn = false; })) at++;
              break;
            }
            case 96: for (let k = 0; k < m; k++) if (summon(s, 122, at)) at++; break;
            case 104: s.tide += 2 * m; break;
            case 109: { s.tide += m; const an = live(s).filter(x => isTribe(x, "Annegato")); if (an.length) buff(pickOne(r, an), 2 * m, 2 * m); break; }
            case 215: { const nm = live(s).filter(x => isTribe(x, "Non Morto") && !x.kw.reborn); for (const x of shuffle(r, nm).slice(0, m)) x.kw.reborn = true; break; }
          }
          if (u.kw.reborn) {
            summon(s, u.id, at, u.golden, x => { x.hp = 1; x.kw.reborn = false; });
          }
        }
      }
      if (!any) break;
    }
    // le creature con Rapidità evocate durante il combattimento attaccano subito
    if (rapidBusy) return;
    rapidBusy = true;
    while (rapidQueue.length) {
      const [s, u] = rapidQueue.shift();
      if (rapidLeft-- > 0 && u.hp > 0 && s.units.includes(u) && live(enemy(s)).length) attack(s, u);
    }
    rapidBusy = false;
  };

  const chooseTarget = (s, u) => {
    let pool = live(enemy(s));
    if (!pool.length) return null;
    const taunts = pool.filter(x => x.kw.taunt && !x.silenced);
    if (taunts.length && !(u.kw.sniper && !u.silenced)) pool = taunts;
    const seen = pool.filter(x => !x.kw.veiled);
    if (seen.length) pool = seen;
    return pickOne(r, pool);
  };

  const attack = (s, u) => {
    const swings = u.kw.fury && !u.silenced ? 2 : 1;
    for (let k = 0; k < swings; k++) {
      if (u.hp <= 0 || u.atk <= 0) return;
      const target = chooseTarget(s, u);
      if (!target) return;
      u.kw.veiled = false;
      if (!u.silenced) {
        if (u.id === 18) u.atk += mult(u);
        if (u.id === 111) s.tide += mult(u);
      }
      if (record) snap("attack", { side: s.i, uid: u.uid, target: target.uid });
      const hit = u.atk, back = target.atk;
      damage(enemy(s), target, hit, u, s);
      damage(s, u, back, target, enemy(s));
      if (record) snap("hit", { side: s.i, uid: u.uid, target: target.uid });
      resolveDeaths();
    }
  };

  // chi attacca per primo: chi ha più creature (a parità, a caso)
  let cur = sides[0].units.length > sides[1].units.length ? 0 : sides[1].units.length > sides[0].units.length ? 1 : (r() < 0.5 ? 0 : 1);

  // Inizio combattimento: prima i poteri degli eroi, poi le creature da sinistra a destra (prima chi attacca)
  for (const s of [sides[cur], sides[1 - cur]]) {
    const foes = () => live(enemy(s));
    const hero = s.p.hero;
    if (hero === "Patto Neon" && foes().length) damage(enemy(s), pickOne(r, foes()), 3, null, s);
    if (hero === "ottavia") for (const x of shuffle(r, foes()).slice(0, 2)) damage(enemy(s), x, 1, null, s);
    if (hero === "Sottocittà" && live(s).length) buff(live(s)[0], 2, 2);
    if (hero === "padre-lazzaro" && live(s).length) live(s).at(-1).kw.reborn = true;
  }
  for (const s of [sides[cur], sides[1 - cur]]) {
    for (const u of [...s.units]) {
      if (u.silenced || u.hp <= 0) continue;
      const m = mult(u);
      const foes = live(enemy(s));
      switch (u.id) {
        case 1: for (const x of foes) x.atk = Math.max(0, x.atk - m); break;
        case 20: for (let k = 0; k < m; k++) { const f = live(enemy(s)); if (f.length) damage(enemy(s), pickOne(r, f), 1, u, s); } break;
        case 31: for (const x of others(live(s), u)) buff(x, m, m); break;
        case 46: buff(u, foes.length * m, foes.length * m); break;
        case 59: for (const x of live(s)) if (isTribe(x, "Bestia")) { x.atk += m; x.kw.rapid = true; } break;
        case 68: for (const x of foes) { x.kw.shield = false; x.kw.reborn = false; x.kw.veiled = false; } break;
        case 89: for (const x of live(s)) if (x.kw.rapid) x.atk += 2 * m; break;
        case 100: for (let k = 0; k < m; k++) { const f = live(enemy(s)); if (f.length) damage(enemy(s), pickOne(r, f), 2, u, s); } break;
        case 110: for (const x of [...foes].sort((a, b) => (b.atk + b.hp) - (a.atk + a.hp)).slice(0, m)) { x.silenced = true; x.kw = {}; } break;
        case 116: for (let k = 0; k < m; k++) {
          const weak = live(enemy(s)).filter(x => x.atk <= 3);
          if (!weak.length || s.units.length >= rules.boardMax) break;
          const x = pickOne(r, weak); enemy(s).units.splice(enemy(s).units.indexOf(x), 1); s.units.push(x);
        } break;
        case 118: if (s.tide >= 3 && foes.length && s.units.length < rules.boardMax) {
          s.tide -= 3;
          const x = [...foes].sort((a, b) => (b.atk + b.hp) - (a.atk + a.hp))[0];
          enemy(s).units.splice(enemy(s).units.indexOf(x), 1); s.units.push(x);
        } break;
        case 202: for (const x of others(live(s), u)) if (isTribe(x, "Umano")) x.atk += m; break;
        case 209: for (const x of others(live(s), u).filter(y => isTribe(y, "Bestia"))) summon(s, x.id, s.units.length, false, y => { y.atk = 3 * m; y.hp = 3 * m; }); break;
        case 221: for (const x of foes) [x.atk, x.hp] = [x.hp, x.atk]; break;
        case 223: { const n = Math.floor(s.tide / 2) * m; for (const x of live(s)) if (isTribe(x, "Annegato")) buff(x, n, n); break; }
        case 224: { let n = s.tide * m; s.tide = 0; while (n-- > 0) { const f = live(enemy(s)); if (!f.length) break; damage(enemy(s), pickOne(r, f), 1, u, s); } break; }
      }
    }
  }
  snap("ready");
  resolveDeaths();

  // Rapidità: ogni creatura con Rapidità attacca subito una volta
  for (const s of [sides[cur], sides[1 - cur]]) for (const u of [...s.units]) if (u.kw.rapid && u.hp > 0 && live(enemy(s)).length) { attack(s, u); s.done.add(u.uid); }

  // Scontro: a turno, la prima creatura da sinistra che non ha ancora attaccato
  for (let step = 0; step < 300; step++) {
    if (!live(sides[0]).length || !live(sides[1]).length) break;
    const s = sides[cur];
    const can = live(s).filter(u => u.atk > 0);
    const canOther = live(enemy(s)).filter(u => u.atk > 0);
    if (!can.length && !canOther.length) break;
    if (can.length) {
      let next = can.find(u => !s.done.has(u.uid));
      if (!next) { s.done.clear(); next = can[0]; }
      s.done.add(next.uid);
      attack(s, next);
    }
    cur = 1 - cur;
  }
  const left = sides.map(s => live(s));
  let winner = null;
  if (left[0].length && !left[1].length) winner = 0;
  else if (left[1].length && !left[0].length) winner = 1;
  let damageDealt = 0;
  if (winner !== null) {
    const w = sides[winner];
    damageDealt = Math.min(damageCap(g.turn), w.level + left[winner].reduce((n, u) => n + u.tier, 0)) + lateDamage(g.turn);
  }
  snap("end", { winner, damage: damageDealt });
  return { winner, damage: damageDealt, frames, tide: sides.map(s => s.tide), heal: sides.map(s => s.heal) };
}

// ---------- Turno completo ----------
// Accoppiamenti: chi è vivo combatte contro un altro, evitando chi ha appena affrontato; se sono dispari, uno affronta il «fantasma» dell'ultimo eliminato.
export function pairings(g) {
  const list = alive(g);
  let best = null;
  for (let attempt = 0; attempt < 12; attempt++) {
    const order = shuffle(g.r, list);
    const pairs = [];
    for (let i = 0; i + 1 < order.length; i += 2) pairs.push([order[i], order[i + 1]]);
    const repeats = pairs.filter(([a, b]) => a.lastOpp === b.idx || b.lastOpp === a.idx).length;
    if (!best || repeats < best.repeats) best = { pairs, extra: order.length % 2 ? order.at(-1) : null, repeats };
    if (!repeats) break;
  }
  return best;
}

function ghostOf(g) {
  if (g.ghost) return g.ghost;
  return null;
}

// Combattimenti del turno. record: indice del giocatore di cui conservare i fotogrammi (di solito l'umano).
export function playRound(g, { record = null } = {}) {
  for (const p of alive(g)) endTurnEffects(g, p);
  const { pairs, extra } = pairings(g);
  const results = [];
  const apply = (p, opp, res, side, ghost = false) => {
    p.tide = res.tide[side];
    healHero(p, res.heal[side]);
    const won = res.winner === side, lost = res.winner === 1 - side;
    if (lost) hurtHero(p, res.damage);
    if (won) { p.wins++; if (p.hero === "dex-halogen") p.bonusGold += 2; }
    if (lost) p.losses++;
    p.lastResult = won ? "win" : lost ? "loss" : "draw";
    p.lastOpp = ghost ? null : opp.idx;
    p.history.push({ turn: g.turn, opp: opp.idx, result: p.lastResult, damage: res.damage, ghost });
  };
  for (const [a, b] of pairs) {
    const rec = record !== null && (a.idx === record || b.idx === record);
    const res = fight(g, a, b, { record: rec });
    apply(a, b, res, 0); apply(b, a, res, 1);
    results.push({ a: a.idx, b: b.idx, ...res });
  }
  if (extra) {
    const ghost = ghostOf(g) ?? { idx: -1, name: "Fantasma", hero: null, board: [], level: 1, tide: 0 };
    const res = fight(g, extra, ghost, { record: record === extra.idx, ghost: true });
    apply(extra, ghost, res, 0, true);
    results.push({ a: extra.idx, b: -1, ghost: true, ...res });
  }
  // eliminazioni: chi scende a 0 punti vita esce; tra gli eliminati dello stesso turno chi ha più vita si piazza meglio
  const before = alive(g).length;
  const fallen = alive(g).filter(p => p.life <= 0).sort((x, y) => y.life - x.life);
  fallen.forEach((p, i) => {
    p.alive = false;
    p.place = before - fallen.length + 1 + i;
    g.ghost = { idx: p.idx, name: p.name, hero: p.hero, board: p.board.map(cloneUnit), level: p.level, tide: p.tide, ghostOf: p.idx };
  });
  const rest = alive(g);
  if (rest.length <= 1 || g.turn >= 40) {
    rest.sort((x, y) => y.life - x.life).forEach((p, i) => { p.place = i + 1; });
    g.over = true;
  }
  g.round = results;
  g.phase = "combat";
  return results;
}

export const standings = g => [...g.players].sort((a, b) => (a.place ?? 0) - (b.place ?? 0) || (b.alive - a.alive) || b.life - a.life);
