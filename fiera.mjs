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
  pairLife: 55, pairPlaces: [0, 120, 80, 40, 15],  // Fiera in coppia: vita in comune e Schegge per piazzamento della coppia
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
  "Sottocittà": { name: "Scatto dai Cunicoli", text: "Passivo. Inizio combattimento: la tua creatura più a sinistra ottiene +2/+1.", passive: true },
  "Carnevale degli Annegati": { name: "Fili del Burattinaio", text: "1 obolo: evoca una Marionetta 2/1 con Guscio e Provocazione.", cost: 1 },
  "orfeo-grimm": { name: "Sigillo d'Ufficio", text: "Passivo. Salire di Livello di Fiera costa 1 obolo in meno.", passive: true },
  "dex-halogen": { name: "Sovraccarico", text: "Passivo. Dopo ogni combattimento vinto guadagni 3 oboli nel turno seguente.", passive: true },
  "ottavia": { name: "Lama Votiva", text: "Passivo. Inizio combattimento: infligge 1 danno a due creature nemiche a caso.", passive: true },
  "nonna-ines": { name: "Richiamo dei Cunicoli", text: "Passivo. I primi tre rinnovi del Banco di ogni turno sono gratuiti.", passive: true },
  "vittoria-sale": { name: "Rogito Notturno", text: "0 oboli: guadagni 2 oboli e subisci 1 danno.", cost: 0 },
  "kira-statica": { name: "Picco di Tensione", text: "1 obolo: una tua creatura a caso ottiene +2/+1.", cost: 1 },
  "padre-lazzaro": { name: "Seconda Veglia", text: "Passivo. Inizio combattimento: la tua creatura più a destra ottiene Ritorno.", passive: true },
};
export const fairHeroIds = Object.keys(fairPowers);

// ---------- Incantesimi del Banco ----------
// Uno per volta nello spazio a destra del Banco. Si comprano con gli oboli, vanno in mano e si usano quando vuoi.
// target: serve una tua creatura come bersaglio; uses: resta in mano e si usa una volta per turno.
export const fairSpells = {
  301: { name: "Moneta del Traghettatore", img: "assets/fiera/incantesimi/301-moneta-del-traghettatore.webp", cost: 1, tier: 1, icon: "coin", text: "Ottieni 2 oboli." },
  302: { name: "Lucido da Ottoni", img: "assets/fiera/incantesimi/302-lucido-da-ottoni.webp", cost: 1, tier: 1, icon: "gem", target: true, text: "Una tua creatura ottiene +2/+1." },
  303: { name: "Giro di Banco", img: "assets/fiera/incantesimi/303-giro-di-banco.webp", cost: 1, tier: 1, icon: "roll", text: "I prossimi 2 rinnovi del Banco in questo turno sono gratuiti." },
  304: { name: "Biglietto Omaggio", img: "assets/fiera/incantesimi/304-biglietto-omaggio.webp", cost: 3, tier: 2, icon: "pack", text: "Scopri una creatura del tuo Livello di Fiera." },
  305: { name: "Calice della Fiera", img: "assets/fiera/incantesimi/305-calice-della-fiera.webp", cost: 2, tier: 2, icon: "cup", text: "Una tua creatura a caso ottiene +{n}/+{n}. Ogni Calice che usi rende i prossimi più forti di +1/+1." },
  306: { name: "Sguardo oltre il Velo", img: "assets/fiera/incantesimi/306-sguardo-oltre-il-velo.webp", cost: 4, tier: 3, icon: "eye", uses: 3, text: "Scopri una creatura di livello 2 o 3. Resta in mano: si usa una volta per turno ({n} utilizzi rimasti)." },
  307: { name: "Applauso del Pubblico", img: "assets/fiera/incantesimi/307-applauso-del-pubblico.webp", cost: 3, tier: 3, icon: "users", text: "Le tue creature ottengono +1/+1." },
  308: { name: "Ceralacca", img: "assets/fiera/incantesimi/308-ceralacca.webp", cost: 2, tier: 3, icon: "shield", target: true, text: "Una tua creatura ottiene Guscio." },
  309: { name: "Lume dei Morti", img: "assets/fiera/incantesimi/309-lume-dei-morti.webp", cost: 2, tier: 4, icon: "candle", target: true, text: "Una tua creatura ottiene Ritorno." },
  310: { name: "Patto col Banditore", img: "assets/fiera/incantesimi/310-patto-col-banditore.webp", cost: 2, tier: 4, icon: "chain", target: true, text: "Una tua creatura ottiene +4/+4. Il tuo eroe subisce 3 danni." },
  311: { name: "Gran Finale", img: "assets/fiera/incantesimi/311-gran-finale.webp", cost: 4, tier: 5, icon: "crown", text: "Le creature del tipo più numeroso nel tuo campo ottengono +3/+3." },
  312: { name: "Specchio della Fiera", img: "assets/fiera/incantesimi/312-specchio-della-fiera.webp", cost: 5, tier: 6, icon: "mirror", target: true, text: "Aggiungi alla tua mano una copia di una tua creatura." },
};
export const spellIds = Object.keys(fairSpells).map(Number);
// testo con i numeri del momento (Calice che cresce, utilizzi rimasti)
export function spellText(p, s) {
  const sp = fairSpells[s.id];
  const n = s.id === 305 ? 2 + (p?.chalices ?? 0) : s.uses ?? sp.uses;
  return { text: sp.text, n };
}


// ---------- Novità della Fiera (7 dicembre): Anomalia, Ninnoli, Missione, Compagno ----------
// Anomalia della notte: una regola speciale a caso per tutta la partita (uguale per tutti i campioni).
export const anomalies = {
  saldi: { name: "Saldi di mezzanotte", text: "Comprare una creatura costa 2 oboli invece di 3." },
  riflesso: { name: "Doppio riflesso", text: "Giocare una creatura Ascesa fa scegliere due creature invece di una." },
  marea: { name: "Marea di luna", text: "All'inizio di ogni turno ogni campione riceve +1 Acqua alta." },
  affollato: { name: "Banco affollato", text: "Il Banco mostra sempre una creatura in più." },
  borse: { name: "Borse piene", text: "Ogni campione riceve 1 obolo in più a ogni turno." },
  girevoli: { name: "Bancarelle girevoli", text: "Il primo rinnovo del Banco di ogni turno è gratuito." },
  crudele: { name: "Notte crudele", text: "Chi perde un combattimento subisce 2 danni in più." },
  lunga: { name: "Notte lunga", text: "Gli eroi iniziano con 10 punti vita in più." },
  incanti: { name: "Mercato degli incanti", text: "Gli incantesimi del Banco costano 1 obolo in meno." },
  eco: { name: "Eco del Velo", text: "Inizio combattimento: la creatura più a sinistra di ogni campione ottiene Guscio." },
};
export const anomalyIds = Object.keys(anomalies);

// Ninnoli: al turno 5 (minori) e al turno 9 (maggiori) si sceglie 1 oggetto su 3 con un bonus fisso.
// {tribe} nel testo: il tipo scelto per quel ninnolo (il più numeroso tra le tue creature).
export const trinketTurns = [5, 9];
export const trinkets = {
  stendardo: { major: false, tribe: true, icon: "star", name: "Stendardo di tribù", text: "Inizio combattimento: le tue creature di tipo {tribe} ottengono +1/+1." },
  borsello: { major: false, icon: "coin", name: "Borsello cucito", text: "+1 obolo all'inizio di ogni turno." },
  lente: { major: false, icon: "roll", name: "Lente del rigattiere", text: "Il primo rinnovo del Banco di ogni turno è gratuito." },
  latta: { major: false, icon: "shield", name: "Scudo di latta", text: "Inizio combattimento: la tua creatura più a sinistra ottiene Guscio." },
  ferro: { major: false, icon: "heart", name: "Ferro di cavallo", text: "Subito: cura 12 punti vita al tuo eroe e ricevi 1 obolo." },
  campanella: { major: false, icon: "bell", name: "Campanella del banco", text: "La prima creatura che compri in ogni turno costa 1 obolo in meno." },
  gonfalone: { major: true, tribe: true, icon: "crown", name: "Gonfalone di tribù", text: "Inizio combattimento: le tue creature di tipo {tribe} ottengono +3/+3." },
  corona: { major: true, icon: "crown", name: "Corona di cartapesta", text: "Inizio combattimento: le tue creature ottengono +2/+1." },
  clessidra: { major: true, icon: "coin", name: "Clessidra d'ottone", text: "+2 oboli all'inizio di ogni turno." },
  lanterna: { major: true, icon: "candle", name: "Lanterna del becchino", text: "Inizio combattimento: le tue due creature più a destra ottengono Ritorno." },
  arpione: { major: true, icon: "bolt", name: "Arpione del canale", text: "Inizio combattimento: infligge 4 danni a due creature nemiche a caso." },
  biglietto: { major: true, icon: "pack", name: "Biglietto d'oro", text: "Subito: scopri due creature del livello superiore al tuo." },
};

// Missione della Fiera: al turno 4 si sceglie una missione; completarla dà un premio forte.
export const questTurn = 4;
export const quests = {
  compra: { goal: 12, text: "Compra {n} creature." },
  tipo: { goal: 7, tribe: true, text: "Compra {n} creature di tipo {tribe}." },
  rinnova: { goal: 14, text: "Rinnova il Banco {n} volte." },
  vendi: { goal: 8, text: "Vendi {n} creature." },
  incanti: { goal: 5, text: "Usa {n} incantesimi del Banco." },
  vittorie: { goal: 4, text: "Vinci {n} combattimenti." },
  oboli: { goal: 50, text: "Spendi {n} oboli." },
  livello: { goal: 5, text: "Raggiungi il Livello di Fiera {n}." },
};
export const questRewards = {
  tesoro: { name: "Tesoro della Fiera", text: "+3 oboli all'inizio di ogni turno." },
  ascesa: { name: "Dono dell'Ascesa", text: "Subito: una creatura Ascesa a caso del tuo Livello di Fiera in mano." },
  benedizione: { name: "Benedizione del Banditore", text: "Ogni due turni, alla fine del turno: le tue creature ottengono +1/+1." },
  custodi: { name: "Custodi del Velo", text: "Inizio combattimento: le tue tre creature più a sinistra ottengono Guscio." },
  ristoro: { name: "Ristoro dell'alba", text: "Subito: cura 15 punti vita al tuo eroe." },
  banco: { name: "Banco reale", text: "Il Banco mostra una creatura in più e il primo rinnovo di ogni turno è gratuito." },
};

// Compagno dell'eroe: una creatura personale che si chiama una volta per partita, dal turno 2.
// Arriva in mano con +1/+1 per ogni tuo Livello di Fiera: più aspetti, più è forte.
export const companionFrom = 2;
export const companions = {
  "Corte di Hollow": 64, "Patto Neon": 72, "Senza Santi": 32, "Sottocittà": 47, "Carnevale degli Annegati": 107,
  "orfeo-grimm": 62, "dex-halogen": 71, "ottavia": 77, "nonna-ines": 88, "vittoria-sale": 61, "kira-statica": 26, "padre-lazzaro": 80,
};
export const companionOf = p => companions[p.hero] ?? null;
export const companionPreview = p => ({ id: companionOf(p), bonus: p.level });
export const canCallCompanion = (g, p) => Boolean(g.extras && companionOf(p) && !p.companionUsed && g.turn >= companionFrom && handRoom(p) && !p.discover);
export function callCompanion(g, p) {
  if (!canCallCompanion(g, p)) return false;
  const u = makeUnit(g, companionOf(p));
  buff(u, p.level, p.level);
  u.companion = true;
  p.companionUsed = true;
  p.hand.push(u);
  return true;
}

const hasTrinket = (p, id) => (p.trinkets ?? []).some(x => x.id === id);
const trinketsOf = (p, id) => (p.trinkets ?? []).filter(x => x.id === id);
const hasReward = (p, id) => p.quest?.done && p.quest.reward === id;
const anomaly = (g, id) => g.anomaly === id;
// tipo più numeroso tra campo e mano (altrimenti un tipo a caso della partita)
function favouriteTribe(g, p) {
  const n = {};
  for (const u of [...p.board, ...p.hand]) if (u.tribe && g.tribes.includes(u.tribe)) n[u.tribe] = (n[u.tribe] ?? 0) + 1;
  return Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0] ?? pickOne(g.r, g.tribes);
}
export function trinketText(x) {
  return { text: trinkets[x.id].text, tribe: x.tribe ?? null };
}
function offerTrinkets(g, p, major) {
  const ids = shuffle(g.r, Object.keys(trinkets).filter(id => trinkets[id].major === major && !hasTrinket(p, id))).slice(0, 3);
  const tribe = favouriteTribe(g, p);
  p.trinketOffer = ids.map(id => ({ id, tribe: trinkets[id].tribe ? tribe : null }));
}
export function pickTrinket(g, p, i) {
  const x = p.trinketOffer?.[i];
  if (!x) return false;
  p.trinketOffer = null;
  p.trinkets.push(x);
  if (x.id === "ferro") { healHero(p, 12); p.gold += 1; }
  if (x.id === "campanella") p.discount = Math.max(p.discount, 1);
  if (x.id === "biglietto") { p.moreDiscover = (p.moreDiscover ?? 0) + 1; offerDiscover(g, p, Math.min(6, p.level + 1), true); }
  return true;
}
function offerQuests(g, p) {
  const kinds = shuffle(g.r, Object.keys(quests)).slice(0, 3);
  const prizes = shuffle(g.r, Object.keys(questRewards)).slice(0, 3);
  const tribe = favouriteTribe(g, p);
  p.questOffer = kinds.map((id, i) => ({ id, goal: quests[id].goal, reward: prizes[i], tribe: quests[id].tribe ? tribe : null }));
}
export function pickQuest(g, p, i) {
  const q = p.questOffer?.[i];
  if (!q) return false;
  p.questOffer = null;
  p.quest = { ...q, progress: q.id === "livello" ? p.level : 0, done: false };
  if (p.quest.progress >= p.quest.goal) completeQuest(g, p);
  return true;
}
// avanzamento della missione: kind = evento, n = quanto, info = { tribe }
function questStep(g, p, kind, n = 1, info = {}) {
  const q = p.quest;
  if (!q || q.done) return;
  if (q.id === "tipo" ? kind === "compra" && info.tribe === q.tribe : q.id === kind) {
    q.progress = kind === "livello" ? n : q.progress + n;
    if (q.progress >= q.goal) completeQuest(g, p);
  }
}
function completeQuest(g, p) {
  const q = p.quest;
  q.progress = Math.min(q.progress, q.goal);
  q.done = true;
  q.doneTurn = g.turn;
  if (q.reward === "ristoro") healHero(p, 15);
  if (q.reward === "ascesa" && handRoom(p)) {
    const ids = Object.keys(g.pool).map(Number).filter(id => fairCard(id).tier === p.level);
    if (ids.length) p.hand.push(makeUnit(g, pickOne(g.r, ids), true));
  }
}
const spend = (g, p, n) => { if (n > 0) questStep(g, p, "oboli", n); };
// monete in più a inizio turno da Anomalia, Ninnoli e premi
const extraGold = (g, p) => (anomaly(g, "borse") ? 1 : 0) + (hasTrinket(p, "borsello") ? 1 : 0) + (hasTrinket(p, "clessidra") ? 2 : 0) + (hasReward(p, "tesoro") ? 3 : 0);
const shopSizeFor = (g, p) => rules.shopSize[p.level] + (anomaly(g, "affollato") ? 1 : 0) + (hasReward(p, "banco") ? 1 : 0);
const firstRollFree = (g, p) => anomaly(g, "girevoli") || hasTrinket(p, "lente") || hasReward(p, "banco");
export const spellCost = (g, id) => Math.max(0, fairSpells[id].cost - (g && anomaly(g, "incanti") ? 1 : 0));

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
  try {
    const g = JSON.parse(text);
    if (!g || !Array.isArray(g.players) || g.over) return null;
    for (const p of g.players) {
      p.spells ??= []; p.spellShop ??= null; p.chalices ??= 0;   // partite salvate prima degli incantesimi
      p.trinkets ??= []; p.trinketOffer ??= null; p.quest ??= null; p.questOffer ??= null; p.companionUsed ??= false; p.maxLife ??= rules.life; p.team ??= null;
    }
    g.mode ??= "solo"; g.anomaly ??= null; g.extras ??= false;
    return attachRandom(g);
  } catch { return null; }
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

// extras: Anomalia, Ninnoli, Missione e Compagno (la partita vera li attiva; i test di base no).
// mode: "solo" (otto campioni) o "coppia" (quattro coppie con la vita in comune: 0 e 1, 2 e 3...).
export function createGame({ seed = Date.now(), human = null, difficulty = "Normale", names = [], extras = false, mode = "solo", anomaly: forced = null } = {}) {
  const g = { seed, rs: seed >>> 0, uid: 1, turn: 0, difficulty, players: [], pool: {}, tribes: [], over: false, ghost: null, round: [], extras, mode, anomaly: null };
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
      shop: [], spellShop: null, spells: [], chalices: 0, frozen: false, board: [], hand: [], tide: 0, discount: 0, freeRolls: 0, rolls: 0, powerUsed: false,
      discover: null, place: null, lastOpp: null, alive: true, wins: 0, losses: 0, lastResult: null, history: [],
      trinkets: [], trinketOffer: null, quest: null, questOffer: null, companionUsed: false, maxLife: rules.life, team: mode === "coppia" ? Math.floor(i / 2) : null,
    });
  }
  if (extras) g.anomaly = forced ?? pickOne(r, anomalyIds);
  else if (forced) g.anomaly = forced;
  const startLife = (mode === "coppia" ? rules.pairLife : rules.life) + (g.anomaly === "lunga" ? 10 : 0);
  for (const p of g.players) { p.life = startLife; p.maxLife = startLife; p.lifeMark = startLife; }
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
  if (g.pool[unit.id] === undefined || unit.companion) return;   // pedine e creature di altri tipi
  g.pool[unit.id] += unit.golden ? 3 : 1;
}
function refreshShop(g, p) {
  for (const u of p.shop) returnToPool(g, u);
  p.shop = drawFromPool(g, p.level, shopSizeFor(g, p));
  const ids = spellIds.filter(id => fairSpells[id].tier <= p.level);
  p.spellShop = { uid: g.uid++, id: pickOne(g.r, ids) };
}

// mano: creature e incantesimi insieme, massimo 10
export const handRoom = p => p.hand.length + (p.spells?.length ?? 0) < rules.handMax;
const hasOnBoard = (p, id) => p.board.some(u => u.id === id && !u.silenced);
const countOnBoard = (p, id) => p.board.filter(u => u.id === id).reduce((s, u) => s + mult(u), 0);
const healHero = (p, n) => { p.life = Math.min(p.maxLife ?? rules.life, p.life + n); };
const hurtHero = (p, n) => { p.life -= n; };
const buff = (u, a, h) => { u.atk += a; u.hp += h; };
const others = (list, u) => list.filter(x => x !== u);

export function levelCost(p) {
  if (p.level >= 6) return Infinity;
  return Math.max(0, p.upCost - (p.hero === "orfeo-grimm" ? 1 : 0));
}
export const rollCost = (p, g = null) => (p.freeRolls > 0 || (p.rolls === 0 && (hasOnBoard(p, 206) || (g && firstRollFree(g, p)))) || (p.rolls < 3 && p.hero === "nonna-ines") ? 0 : rules.roll);
export const buyCost = (p, g = null) => Math.max(0, rules.buy - p.discount - (g && anomaly(g, "saldi") ? 1 : 0));

export function startTurn(g) {
  g.turn++;
  for (const p of alive(g)) {
    p.maxGold = Math.min(rules.maxGold, rules.startGold + g.turn - 1);
    if (g.turn > 1) p.upCost = Math.max(0, p.upCost - 1);
    let extra = p.bonusGold;
    p.bonusGold = 0;
    extra += countOnBoard(p, 2);                                     // Il Locatore
    if (p.tide >= 5 && p.board.some(u => u.id === 222)) extra += 1;  // Pescatore di Oboli
    extra += extraGold(g, p);
    p.gold = p.maxGold + extra;
    p.powerUsed = false; p.discount = hasTrinket(p, "campanella") ? 1 : 0; p.freeRolls = 0; p.rolls = 0;
    if (anomaly(g, "marea")) p.tide += 1;
    p.spells ??= []; p.chalices ??= 0;
    if (!p.frozen) refreshShop(g, p);
    p.frozen = false;
    if (g.extras) {
      if (g.turn === questTurn && !p.quest) offerQuests(g, p);
      const k = trinketTurns.indexOf(g.turn);
      if (k >= 0) offerTrinkets(g, p, k === 1);
    }
    p.lifeMark = p.life;
  }
  g.phase = "shop";
}

export function buy(g, p, index) {
  const u = p.shop[index];
  const cost = buyCost(p, g);
  if (!u || p.gold < cost || !handRoom(p) || p.discover) return false;
  p.gold -= cost;
  spend(g, p, cost);
  p.discount = 0;
  p.shop.splice(index, 1);
  p.hand.push(u);
  questStep(g, p, "compra", 1, { tribe: u.tribe });
  for (const b of p.board) if (!b.silenced && b.id === 201 && isTribe(u, "Umano")) buff(b, mult(b), mult(b));   // Banditore
  checkTriple(g, p);
  return true;
}

// oboli che si ricevono vendendo la creatura (il Ladruncolo del Velo rende di più)
export const sellValue = u => (u.id === 225 ? 1 + mult(u) : rules.sell);

export function sell(g, p, index) {
  const u = p.board[index];
  if (!u || p.discover) return false;
  p.board.splice(index, 1);
  p.gold += sellValue(u);   // Ladruncolo del Velo: 2 (3 in Ascesa)
  questStep(g, p, "vendi");
  if (u.id === 10) { const d = p.board.filter(x => isTribe(x, "Demone")); if (d.length) buff(pickOne(g.r, d), mult(u), mult(u)); }
  for (const b of p.board) if (b.id === 218) for (const d of p.board) if (isTribe(d, "Demone")) buff(d, 2 * mult(b), mult(b));
  returnToPool(g, u);
  return true;
}

export function roll(g, p) {
  const cost = rollCost(p, g);
  if (p.gold < cost || p.discover) return false;
  p.gold -= cost;
  spend(g, p, cost);
  questStep(g, p, "rinnova");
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
  spend(g, p, cost);
  p.level++;
  p.upCost = rules.upCost[p.level];
  questStep(g, p, "livello", p.level);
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
  spend(g, p, pw.cost);
  p.powerUsed = true;
  if (p.hero === "Corte di Hollow") buff(pickOne(g.r, p.board), 1, 1);
  if (p.hero === "kira-statica") buff(pickOne(g.r, p.board), 2, 1);
  if (p.hero === "Senza Santi") for (const u of p.board) u.hp += 1;
  if (p.hero === "Carnevale degli Annegati") { const u = makeUnit(g, 122); u.atk += 1; u.kw.shield = true; u.kw.taunt = true; p.board.push(u); }
  if (p.hero === "vittoria-sale") { p.gold += 2; hurtHero(p, 1); }
  return true;
}

// ---------- Incantesimi: comprare e usare ----------
export function buySpell(g, p) {
  const s = p.spellShop;
  if (!s || p.discover || !handRoom(p)) return false;
  const sp = fairSpells[s.id];
  const cost = spellCost(g, s.id);
  if (p.gold < cost) return false;
  p.gold -= cost;
  spend(g, p, cost);
  p.spells.push({ uid: s.uid, id: s.id, uses: sp.uses ?? 1, usedTurn: 0 });
  p.spellShop = null;
  return true;
}
export const spellNeedsTarget = s => Boolean(fairSpells[s.id]?.target);
export function canCast(g, p, i) {
  const s = p.spells[i];
  if (!s || p.discover) return false;
  if (s.usedTurn === g.turn) return false;   // gli incantesimi con più utilizzi: una volta per turno
  if (spellNeedsTarget(s) && !p.board.length) return false;
  if (s.id === 312 && !handRoom(p)) return false;
  if (s.id === 305 && !p.board.length) return false;
  if ([307, 311].includes(s.id) && !p.board.length) return false;
  return true;
}
export function castSpell(g, p, i, target = null) {
  if (!canCast(g, p, i)) return false;
  const s = p.spells[i];
  const u = target === null ? null : p.board[target];
  if (spellNeedsTarget(s) && !u) return false;
  switch (s.id) {
    case 301: p.gold += 2; break;
    case 302: buff(u, 2, 1); break;
    case 303: p.freeRolls += 2; break;
    case 304: offerDiscover(g, p, p.level, true); break;
    case 305: { const n = 2 + p.chalices; buff(pickOne(g.r, p.board), n, n); p.chalices++; break; }
    case 306: offerDiscover(g, p, 3, true, 2); break;
    case 307: for (const x of p.board) buff(x, 1, 1); break;
    case 308: u.kw.shield = true; break;
    case 309: u.kw.reborn = true; break;
    case 310: buff(u, 4, 4); hurtHero(p, 3); break;
    case 311: {
      const counts = {};
      for (const x of p.board) if (x.tribe) counts[x.tribe] = (counts[x.tribe] ?? 0) + 1;
      const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0];
      for (const x of p.board) if (top ? x.tribe === top : true) buff(x, 3, 3);
      break;
    }
    case 312: { const c = makeUnit(g, u.id); c.atk = u.golden ? u.atk / 2 : u.atk; c.hp = u.golden ? u.hp / 2 : u.hp; c.kw = { ...u.kw }; p.hand.push(c); break; }
  }
  s.uses--;
  s.usedTurn = g.turn;
  questStep(g, p, "incanti");
  if (s.uses <= 0) p.spells.splice(i, 1);
  checkTriple(g, p);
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
    if (anomaly(g, "riflesso")) p.moreDiscover = (p.moreDiscover ?? 0) + 1;
    offerDiscover(g, p, Math.min(6, p.level + 1), true);
  }
  checkTriple(g, p);
  return true;
}

function offerDiscover(g, p, tier, exact, min = exact ? tier : 1) {
  const ids = Object.keys(g.pool).map(Number).filter(id => g.pool[id] > 0 && fairCard(id).tier >= min && fairCard(id).tier <= tier);
  const choice = shuffle(g.r, ids).slice(0, 3);
  if (choice.length) { p.discover = choice; p.discoverArgs = [tier, exact, min]; }
  else p.moreDiscover = 0;
}
export function pickDiscover(g, p, i) {
  if (!p.discover) return false;
  const id = p.discover[i];
  if (id === undefined) return false;
  p.discover = null;
  if (g.pool[id] > 0) g.pool[id]--;
  if (handRoom(p)) p.hand.push(makeUnit(g, id));
  checkTriple(g, p);
  if (p.moreDiscover > 0 && !p.discover) { p.moreDiscover--; offerDiscover(g, p, ...(p.discoverArgs ?? [p.level, true])); }
  return true;
}

function battlecry(g, p, u) {
  const m = mult(u);
  const rest = others(p.board, u);
  switch (u.id) {
    case 3: healHero(p, 3 * m); break;
    case 41: healHero(p, 2 * m); break;
    case 5: for (let i = 0; i < m && handRoom(p); i++) { const ids = Object.keys(g.pool).map(Number).filter(id => fairCard(id).tier === 1); if (ids.length) p.hand.push(makeUnit(g, pickOne(g.r, ids))); } break;
    case 52: p.gold += m; break;
    case 58: { hurtHero(p, 2); const d = rest.filter(x => isTribe(x, "Demone")); if (d.length) buff(pickOne(g.r, d), 2 * m, 2 * m); break; }
    case 64: { const n = rest.filter(x => isTribe(x, "Umano")).length; buff(u, n * m, n * m); break; }
    case 71: p.freeRolls += m; break;
    case 91: p.tide += m; break;
    case 97: for (const x of rest) if (isTribe(x, "Umano")) x.atk += m; break;
    case 101: if (p.tide >= 2) { p.tide -= 2; buff(u, 2 * m, 2 * m); u.kw.taunt = true; } break;
    case 107: for (let i = 0; i < 2 && p.board.length < rules.boardMax; i++) { const s = makeUnit(g, 122, u.golden); p.board.splice(p.board.indexOf(u) + 1, 0, s); } break;
    case 108: for (let i = 0; i < m && p.shop.length && handRoom(p); i++) p.hand.push(makeUnit(g, pickOne(g.r, p.shop).id)); break;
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
  const all = [...p.board, ...p.hand].filter(u => !u.golden && !u.companion);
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
  if (hasReward(p, "benedizione") && g.turn % 2 === 0) for (const x of p.board) buff(x, 1, 1);
  // una scelta lasciata aperta si chiude da sola
  if (p.trinketOffer) pickTrinket(g, p, 0);
  if (p.questOffer) pickQuest(g, p, 0);
  for (let k = 0; k < 4 && p.discover; k++) pickDiscover(g, p, 0);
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
    if (hero === "Sottocittà" && live(s).length) buff(live(s)[0], 2, 1);
    if (hero === "padre-lazzaro" && live(s).length) live(s).at(-1).kw.reborn = true;
    // Ninnoli, premi delle missioni e Anomalia
    const mine = live(s);
    for (const x of s.p.trinkets ?? []) {
      if (x.id === "stendardo") for (const u of mine) if (isTribe(u, x.tribe)) buff(u, 1, 1);
      if (x.id === "gonfalone") for (const u of mine) if (isTribe(u, x.tribe)) buff(u, 3, 3);
      if (x.id === "corona") for (const u of mine) buff(u, 2, 1);
      if (x.id === "latta" && mine.length) mine[0].kw.shield = true;
      if (x.id === "lanterna") for (const u of mine.slice(-2)) u.kw.reborn = true;
      if (x.id === "arpione") for (const f of shuffle(r, foes()).slice(0, 2)) damage(enemy(s), f, 4, null, s);
    }
    if (s.p.quest?.done && s.p.quest.reward === "custodi") for (const u of mine.slice(0, 3)) u.kw.shield = true;
    if (anomaly(g, "eco") && mine.length) mine[0].kw.shield = true;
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

// ---------- Fiera in coppia ----------
// Le coppie sono 0-1, 2-3, 4-5, 6-7. I due compagni condividono la vita: ogni danno o cura
// di uno vale per tutti e due. Ogni turno una coppia affronta un'altra coppia (uno contro uno).
export const isPairs = g => g.mode === "coppia";
export const teammate = (g, p) => (p.team === null || p.team === undefined ? null : g.players.find(x => x.team === p.team && x !== p) ?? null);
const teamsAlive = g => [...new Set(alive(g).map(p => p.team))];
// riporta su tutti e due i compagni le variazioni di vita di ciascuno dall'ultimo allineamento
export function syncTeams(g) {
  if (!isPairs(g)) return;
  for (const t of teamsAlive(g)) {
    const pair = g.players.filter(p => p.team === t);
    const mark = pair[0].lifeMark ?? pair[0].life;
    const life = Math.min(pair[0].maxLife, mark + pair.reduce((n, p) => n + (p.life - (p.lifeMark ?? p.life)), 0));
    for (const p of pair) { p.life = life; p.lifeMark = life; }
  }
}
function pairTeams(g) {
  const list = teamsAlive(g);
  let best = null;
  for (let attempt = 0; attempt < 12; attempt++) {
    const order = shuffle(g.r, list);
    const pairs = [];
    for (let i = 0; i + 1 < order.length; i += 2) pairs.push([order[i], order[i + 1]]);
    const repeats = pairs.filter(([a, b]) => g.lastTeamOpp?.[a] === b).length;
    if (!best || repeats < best.repeats) best = { pairs, extra: order.length % 2 ? order.at(-1) : null, repeats };
    if (!repeats) break;
  }
  return best;
}

// Combattimenti del turno. record: indice del giocatore di cui conservare i fotogrammi (di solito l'umano).
export function playRound(g, { record = null } = {}) {
  for (const p of alive(g)) endTurnEffects(g, p);
  syncTeams(g);
  const results = [];
  const apply = (p, opp, res, side, ghost = false) => {
    p.tide = res.tide[side];
    healHero(p, res.heal[side]);
    const won = res.winner === side, lost = res.winner === 1 - side;
    if (lost) hurtHero(p, res.damage + (anomaly(g, "crudele") ? 2 : 0));
    if (won) { p.wins++; if (p.hero === "dex-halogen") p.bonusGold += 3; questStep(g, p, "vittorie"); }
    if (lost) p.losses++;
    p.lastResult = won ? "win" : lost ? "loss" : "draw";
    p.lastOpp = ghost ? null : opp.idx;
    p.history.push({ turn: g.turn, opp: opp.idx, result: p.lastResult, damage: res.damage, ghost });
  };
  const duel = (a, b) => {
    const rec = record !== null && (a.idx === record || b.idx === record);
    const res = fight(g, a, b, { record: rec });
    apply(a, b, res, 0); apply(b, a, res, 1);
    results.push({ a: a.idx, b: b.idx, ...res });
  };
  const ghostDuel = (p, ghost) => {
    const res = fight(g, p, ghost, { record: record === p.idx, ghost: true });
    apply(p, ghost, res, 0, true);
    results.push({ a: p.idx, b: -1, ghost: true, ghostOf: ghost.ghostOf ?? null, ...res });
  };
  const emptyGhost = { idx: -1, name: "Fantasma", hero: null, board: [], level: 1, tide: 0 };
  if (isPairs(g)) {
    const { pairs, extra } = pairTeams(g);
    g.lastTeamOpp ??= {};
    for (const [ta, tb] of pairs) {
      const A = shuffle(g.r, alive(g).filter(p => p.team === ta)), B = shuffle(g.r, alive(g).filter(p => p.team === tb));
      for (let i = 0; i < Math.max(A.length, B.length); i++) {
        if (A[i] && B[i]) duel(A[i], B[i]);
        else ghostDuel(A[i] ?? B[i], emptyGhost);
      }
      g.lastTeamOpp[ta] = tb; g.lastTeamOpp[tb] = ta;
    }
    if (extra !== null) {
      const ghosts = g.ghosts ?? [];
      alive(g).filter(p => p.team === extra).forEach((p, i) => ghostDuel(p, ghosts[i] ?? ghosts[0] ?? emptyGhost));
    }
    // vita in comune: i danni dei due combattimenti si sommano
    syncTeams(g);
    const before = teamsAlive(g).length;
    const fallen = teamsAlive(g).filter(t => g.players.find(p => p.team === t).life <= 0)
      .sort((x, y) => g.players.find(p => p.team === y).life - g.players.find(p => p.team === x).life);
    fallen.forEach((t, i) => {
      const pair = g.players.filter(p => p.team === t);
      for (const p of pair) { p.alive = false; p.place = before - fallen.length + 1 + i; }
      g.ghosts = pair.map(p => ({ idx: p.idx, name: p.name, hero: p.hero, board: p.board.map(cloneUnit), level: p.level, tide: p.tide, ghostOf: p.idx }));
      g.ghost = g.ghosts[0];
    });
    const rest = teamsAlive(g);
    if (rest.length <= 1 || g.turn >= 40) {
      rest.sort((x, y) => g.players.find(p => p.team === y).life - g.players.find(p => p.team === x).life)
        .forEach((t, i) => { for (const p of g.players) if (p.team === t) p.place = i + 1; });
      g.over = true;
    }
    g.round = results;
    g.phase = "combat";
    return results;
  }
  const { pairs, extra } = pairings(g);
  for (const [a, b] of pairs) duel(a, b);
  if (extra) ghostDuel(extra, ghostOf(g) ?? emptyGhost);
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
