// La Fiera del Velo · Rango (4 dicembre). Ogni partita dà o toglie punti Fama secondo il piazzamento;
// la Fama decide il rango. Non si scende mai sotto il rango già raggiunto (pavimento) e ogni rango,
// la prima volta che lo raggiungi, regala Schegge. Funzioni pure: le usano fiera-ui.mjs e i test.

export const ranks = [
  { name: "Vagabondo", from: 0, reward: 0 },
  { name: "Ambulante", from: 150, reward: 50 },
  { name: "Giocoliere", from: 400, reward: 75 },
  { name: "Saltimbanco", from: 750, reward: 100 },
  { name: "Imbonitore", from: 1200, reward: 150 },
  { name: "Banditore", from: 1800, reward: 200 },
  { name: "Gran Maestro della Fiera", from: 2600, reward: 300 },
  { name: "Signore del Velo", from: 3600, reward: 500 },
];

// Fama per piazzamento (indice = posto). Con la difficoltà le vittorie valgono di più, le sconfitte uguale.
export const famePoints = [0, 80, 55, 35, 15, -5, -10, -20, -25];
export const fameBonus = { Facile: 0.5, Normale: 1, Difficile: 1.5 };

export function fameFor(place, difficulty = "Normale") {
  const base = famePoints[place] ?? 0;
  return base > 0 ? Math.round(base * (fameBonus[difficulty] ?? 1)) : base;
}

export const rankIndex = fame => ranks.reduce((at, r, i) => (fame >= r.from ? i : at), 0);
export const rankOf = fame => ranks[rankIndex(fame)];

// quanto manca al rango successivo: { now, next, have, need, share (0-1) }
export function rankProgress(fame) {
  const i = rankIndex(fame);
  const next = ranks[i + 1] ?? null;
  if (!next) return { now: ranks[i], next: null, have: fame - ranks[i].from, need: 0, share: 1 };
  const span = next.from - ranks[i].from;
  return { now: ranks[i], next, have: fame - ranks[i].from, need: next.from - fame, share: (fame - ranks[i].from) / span };
}

// applica il risultato di una partita al record { fame, topRank } e restituisce cosa è cambiato
export function applyFame(rec, place, difficulty) {
  const before = rec.fame ?? 0;
  const delta = fameFor(place, difficulty);
  const floor = ranks[rankIndex(before)].from;   // non si perde il rango raggiunto
  const after = Math.max(floor, before + delta);
  const top = rec.topRank ?? 0;
  const reached = rankIndex(after);
  let reward = 0;
  for (let i = top + 1; i <= reached; i++) reward += ranks[i].reward;
  return { before, after, delta: after - before, promoted: reached > rankIndex(before), reward, record: { ...rec, fame: after, topRank: Math.max(top, reached) } };
}
