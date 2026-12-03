// Profilo del giocatore: Schegge (valuta di gioco), collezione, buste, titoli e statistiche.
// Si salva nel browser. Senza memoria locale (per esempio nei test) resta in memoria.
import { cards } from "./cards.mjs";
import { starterDecks } from "./decks.mjs";
import { copyLimit } from "./game.mjs";
import { t } from "./i18n.mjs";

const storageKey = "veilbreak-profile";
export const packPrice = 100;
export const packSize = 5;
// Fase 7: le Leggendarie non escono più carta per carta. Ogni busta (di qualsiasi tipo) ha una probabilità
// a parte di contenerne UNA: in media una ogni ~15 buste, del tutto a caso; dopo 25 buste di fila senza,
// la successiva ne contiene sicuramente una. Le altre carte seguono questi pesi.
export const rarityWeights = { Common: 52, Uncommon: 28, Rare: 15, Epic: 5 };
export const legendaryChance = 0.05;
export const legendaryPity = 25;
export const duplicateValue = { Common: 5, Uncommon: 10, Rare: 25, Epic: 50, Legendary: 100 };
// Creare una copia di una carta che non hai ancora al completo costa Schegge, secondo la rarità.
export const craftCost = { Common: 40, Uncommon: 80, Rare: 200, Epic: 400, Legendary: 800 };
export const matchRewards = { Facile: 15, Normale: 25, Difficile: 40, sconfitta: 5 };
export const titles = {
  "primo-binder": { name: "Primo Binder", text: "Hai completato il tutorial." },
  "custode-del-velo": { name: "Custode del Velo", text: "Hai completato la modalità Storia." },
  "signore-delle-cisterne": { name: "Signore delle Cisterne", text: "Hai completato l’Atto II della Storia." },
  "collezionista": { name: "Collezionista della Notte", text: "Possiedi tutte le copie giocabili di ogni carta." },
  "viandante-del-velo": { name: "Viandante del Velo", text: "Hai completato i 30 livelli di una stagione del Percorso ricompense." },
};

const byId = new Map(cards.map(card => [card.id, card]));
let memory = null;

function storage() {
  try {
    if (typeof localStorage !== "undefined") return localStorage;
  } catch { /* memoria locale bloccata */ }
  return null;
}

function blank() {
  return { version: 1, shards: 0, packs: 1, extra: {}, titles: [], history: [], stats: { played: 0, won: 0 }, rewardsSeen: {} };
}

export function loadProfile() {
  if (memory) return memory;
  let saved = null;
  try { saved = JSON.parse(storage()?.getItem(storageKey) ?? "null"); } catch { saved = null; }
  memory = { ...blank(), ...(saved && typeof saved === "object" ? saved : {}) };
  return memory;
}

export function saveProfile(profile = loadProfile()) {
  memory = profile;
  try { storage()?.setItem(storageKey, JSON.stringify(profile)); return true; } catch { return false; }
}

export function resetProfileForTests() { memory = null; }

// Ogni carta del catalogo, comprese quelle di fazioni aggiunte in futuro, parte con una copia;
// le carte doppie dei mazzi predefiniti partono con due copie, così il mazzo predefinito è sempre tuo.
const starterCopies = new Map();
for (const deck of Object.values(starterDecks)) {
  const counts = new Map();
  for (const id of deck) counts.set(id, (counts.get(id) ?? 0) + 1);
  for (const [id, n] of counts) starterCopies.set(id, Math.max(starterCopies.get(id) ?? 1, n));
}
export const startingCopies = id => starterCopies.get(id) ?? 1;

export function owned(id, profile = loadProfile()) {
  const card = byId.get(id);
  if (!card) return 0;
  return Math.min(copyLimit(card), startingCopies(id) + (profile.extra[id] ?? 0));
}

export function addShards(amount, reason, profile = loadProfile()) {
  profile.shards += amount;
  note(profile, t("+{n} Schegge · {reason}", { n: amount, reason: t(reason) }));
  saveProfile(profile);
}

export function addPacks(amount, reason, profile = loadProfile()) {
  profile.packs += amount;
  note(profile, t(amount === 1 ? "+{n} busta · {reason}" : "+{n} buste · {reason}", { n: amount, reason: t(reason) }));
  saveProfile(profile);
}

export function grantTitle(id, profile = loadProfile()) {
  if (!titles[id] || profile.titles.includes(id)) return false;
  profile.titles.push(id);
  note(profile, t("Titolo sbloccato · {title}", { title: t(titles[id].name) }));
  saveProfile(profile);
  return true;
}

function note(profile, text) {
  profile.history.unshift(text);
  profile.history.length = Math.min(profile.history.length, 30);
}

export function buyPack(profile = loadProfile()) {
  if (profile.shards < packPrice) return false;
  profile.shards -= packPrice;
  profile.packs++;
  saveProfile(profile);
  return true;
}

function pickRarity(random) {
  const total = Object.values(rarityWeights).reduce((a, b) => a + b, 0);
  let roll = random() * total;
  for (const [rarity, weight] of Object.entries(rarityWeights)) {
    if ((roll -= weight) < 0) return rarity;
  }
  return "Common";
}

// Offerte del Negozio. Tutte le buste si conservano e si aprono quando vuoi.
// filter: quali carte possono uscire; legendary: l'ultima carta è sicuramente Leggendaria.
export const packOffers = [
  { id: "busta", name: "Busta del Velo", text: "5 carte di tutte le fazioni.", price: packPrice, count: 1 },
  { id: "scorta", name: "Scorta di mezzanotte", text: "5 buste del Velo con uno sconto.", price: 450, count: 5 },
  { id: "archivi", name: "Busta degli Archivi", text: "5 carte del secondo set «Gli Archivi del Velo».", price: 130, special: true, filter: card => card.set === 2 },
  { id: "venezia", name: "Busta di Venezia Sommersa", text: "5 carte del terzo set «Venezia Sommersa»: il Carnevale degli Annegati.", price: 130, special: true, filter: card => card.set === 3 },
  ...[...new Set(cards.map(c => c.faction))].map(faction => ({
    id: `fazione-${faction}`, name: `Busta: ${faction}`, text: "5 carte di una sola fazione.", price: 150, special: true, faction,
    filter: card => card.faction === faction,
  })),
  { id: "leggenda", name: "Reliquiario Leggendario", text: "5 carte, l’ultima è sicuramente Leggendaria.", price: 400, special: true, legendary: true },
];

// Dorsi delle carte: si comprano con le Schegge e si scelgono nel Negozio.
export const cardBacks = [
  { id: "velo", name: "Dorso del Velo", price: 0 },
  { id: "corte", name: "Dorso della Corte", price: 300 },
  { id: "neon", name: "Dorso al Neon", price: 300 },
  { id: "santi", name: "Dorso dei Santi", price: 300 },
  { id: "sottocitta", name: "Dorso della Sottocittà", price: 300 },
  { id: "carnevale", name: "Dorso del Carnevale", price: 300 },
  { id: "sangue", name: "Dorso Insanguinato", price: 600 },
  { id: "ossa", name: "Dorso d’Ossa", price: 800 },
];
export const ownedBacks = (profile = loadProfile()) => ["velo", ...(profile.backs ?? [])];
export const currentBack = (profile = loadProfile()) => (ownedBacks(profile).includes(profile.back) ? profile.back : "velo");
export function buyBack(id, profile = loadProfile()) {
  const back = cardBacks.find(b => b.id === id);
  if (!back || ownedBacks(profile).includes(id) || profile.shards < back.price) return false;
  profile.shards -= back.price;
  profile.backs = [...(profile.backs ?? []), id];
  profile.back = id;
  note(profile, t("Dorso sbloccato · {name}", { name: t(back.name) }));
  saveProfile(profile);
  return true;
}
export function setBack(id, profile = loadProfile()) {
  if (!ownedBacks(profile).includes(id)) return false;
  profile.back = id;
  saveProfile(profile);
  return true;
}

// 0.1.55: ogni busta comprata va nella scorta, anche le speciali; si apre quando lo decide il giocatore.
// profile.packs = Buste del Velo; profile.packStock = { idOfferta: quante } per le altre.
export const packStock = (profile = loadProfile()) => {
  const out = [];
  if (profile.packs > 0) out.push({ id: "busta", count: profile.packs });
  for (const [id, count] of Object.entries(profile.packStock ?? {})) if (count > 0 && packOffers.some(o => o.id === id)) out.push({ id, count });
  return out;
};
export const totalPacks = (profile = loadProfile()) => packStock(profile).reduce((n, s) => n + s.count, 0);
export function buyOffer(id, random = Math.random, profile = loadProfile()) {
  const offer = packOffers.find(o => o.id === id);
  if (!offer || profile.shards < offer.price) return null;
  profile.shards -= offer.price;
  if (!offer.special) profile.packs += offer.count;
  else profile.packStock = { ...(profile.packStock ?? {}), [id]: (profile.packStock?.[id] ?? 0) + (offer.count ?? 1) };
  saveProfile(profile);
  return { stored: offer.count ?? 1, offer: id };
}

// Apre una busta della scorta (di default una Busta del Velo): 5 carte. Le copie oltre il massimo giocabile diventano Schegge.
export function openPack(random = Math.random, profile = loadProfile(), id = "busta") {
  if (id === "busta" || id === "scorta") {
    if (profile.packs < 1) return null;
    profile.packs--;
    return rollPack(random, profile, {});
  }
  const offer = packOffers.find(o => o.id === id);
  if (!offer || !(profile.packStock?.[id] > 0)) return null;
  profile.packStock[id]--;
  return rollPack(random, profile, offer);
}

function rollPack(random, profile, { filter = () => true, legendary = false } = {}) {
  const results = [];
  const dry = profile.packsSinceLegendary ?? 0;
  const hasLegend = cards.some(c => c.rarity === "Legendary" && filter(c));
  const withLegend = hasLegend && (legendary || dry + 1 >= legendaryPity || random() < legendaryChance);
  profile.packsSinceLegendary = withLegend ? 0 : dry + 1;
  const legendSlot = withLegend ? Math.floor(random() * packSize) : -1;
  for (let i = 0; i < packSize; i++) {
    let rarity = i === legendSlot ? "Legendary" : pickRarity(random);
    let pool = cards.filter(card => card.rarity === rarity && filter(card));
    if (!pool.length) pool = cards.filter(filter);
    const card = pool[Math.floor(random() * pool.length)] ?? cards[0];
    if (owned(card.id, profile) < copyLimit(card)) {
      profile.extra[card.id] = (profile.extra[card.id] ?? 0) + 1;
      results.push({ id: card.id, newCopy: true, shards: 0 });
    } else {
      const value = duplicateValue[card.rarity] ?? 5;
      profile.shards += value;
      results.push({ id: card.id, newCopy: false, shards: value });
    }
  }
  if (cards.every(card => owned(card.id, profile) >= copyLimit(card))) grantTitle("collezionista", profile);
  note(profile, t("Busta aperta"));
  saveProfile(profile);
  return results;
}

export function collectionProgress(profile = loadProfile()) {
  const have = cards.reduce((sum, card) => sum + owned(card.id, profile), 0);
  const max = cards.reduce((sum, card) => sum + copyLimit(card), 0);
  return { have, max };
}

// Ricompensa di fine partita contro il computer (anche in Storia).
export function rewardMatch(won, level, profile = loadProfile()) {
  const amount = won ? matchRewards[level] ?? matchRewards.Normale : matchRewards.sconfitta;
  profile.stats.played++;
  if (won) profile.stats.won++;
  addShards(amount, won ? t("vittoria ({level})", { level: t(level) }) : t("partita giocata"), profile);
  return amount;
}

// Premi assegnati una sola volta per chiave (tutorial, capitoli della Storia).
export function rewardOnce(key, apply, profile = loadProfile()) {
  if (profile.rewardsSeen[key]) return false;
  profile.rewardsSeen[key] = true;
  apply(profile);
  saveProfile(profile);
  return true;
}

export function canCraft(id, profile = loadProfile()) {
  const card = byId.get(id);
  return Boolean(card) && owned(id, profile) < copyLimit(card) && profile.shards >= craftCost[card.rarity];
}

export function craftCard(id, profile = loadProfile()) {
  const card = byId.get(id);
  if (!canCraft(id, profile)) return false;
  profile.shards -= craftCost[card.rarity];
  profile.extra[id] = (profile.extra[id] ?? 0) + 1;
  note(profile, t("Carta creata · {card} (−{n} Schegge)", { card: card.name, n: craftCost[card.rarity] }));
  saveProfile(profile);
  return true;
}
