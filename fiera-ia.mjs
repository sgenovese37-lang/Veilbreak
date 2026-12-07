// La Fiera del Velo: i sette avversari del computer. Ognuno ha un carattere (persona) che decide
// quando salire di livello e cosa comprare; la difficoltà cambia quanto bene sceglie.
import { fairCard } from "./fiera-dati.mjs";
import { rules, handRoom, fairSpells, buySpell, castSpell, canCast, spellNeedsTarget, buy, sell, roll, play, levelUp, levelCost, buyCost, rollCost, usePower, canUsePower, pickDiscover, toggleFreeze, fairPowers, spellCost, trinkets, pickTrinket, pickQuest, quests, canCallCompanion, callCompanion } from "./fiera.mjs";

// valore aggiunto degli effetti (oltre alle statistiche)
const effectValue = {
  201: 2, 202: 4, 203: 8, 204: 2, 205: 4, 206: 5, 207: 3, 208: 5, 209: 7, 210: 3, 211: 5, 212: 7, 213: 3, 214: 4, 215: 6,
  216: 3, 217: 4, 218: 6, 219: 3, 220: 3, 221: 6, 222: 2, 223: 4, 224: 7, 225: 1, 226: 1, 227: 4, 228: 9,
  1: 6, 2: 4, 20: 3, 28: 4, 29: 2, 31: 7, 45: 6, 46: 5, 54: 3, 59: 5, 60: 2, 62: 3, 68: 6, 75: 6, 82: 5, 83: 7, 88: 4,
  89: 5, 96: 2, 100: 3, 105: 4, 107: 4, 110: 5, 112: 4, 116: 5, 118: 5, 120: 6, 69: 2, 99: 2,
};
const keywordValue = { taunt: 1.5, shield: 3, reborn: 2.5, fury: 2, veiled: 1, rapid: 1, lifesteal: 1, sniper: 1 };

function tribeCounts(p) {
  const n = {};
  for (const u of p.board) if (u.tribe) n[u.tribe] = (n[u.tribe] ?? 0) + 1;
  return n;
}

export function unitValue(g, p, u, { buying = false } = {}) {
  let v = u.atk + u.hp + u.tier * 1.5 + (effectValue[u.id] ?? 0) * (u.golden ? 2 : 1);
  for (const [k, on] of Object.entries(u.kw)) if (on) v += keywordValue[k] ?? 0;
  const counts = tribeCounts(p);
  if (u.tribe) v += (counts[u.tribe] ?? 0) * 1.2 + (p.favor === u.tribe ? 3 : 0);
  if (buying && !u.golden) {
    const copies = [...p.board, ...p.hand].filter(x => x.id === u.id && !x.golden).length;
    if (copies === 2) v += 15; else if (copies === 1) v += 3;
  }
  return v;
}

// a che turno salire a ogni livello, secondo il carattere
const curves = {
  equilibrato: [0, 0, 2, 5, 7, 9, 11],
  aggressivo: [0, 0, 3, 6, 8, 10, 12],
  costruttore: [0, 0, 2, 4, 7, 8, 10],
  tribale: [0, 0, 2, 5, 7, 9, 11],
};
function wantLevel(g, p) {
  if (p.level >= 6) return false;
  const delay = g.difficulty === "Facile" ? 2 : g.difficulty === "Difficile" ? -0.5 : 0;
  const target = (curves[p.persona] ?? curves.equilibrato)[p.level + 1] + delay;
  if (g.turn >= target) return true;
  // occasione: costa poco e il campo è già pieno
  return g.difficulty !== "Facile" && levelCost(p) <= 2 && p.board.length >= 5;
}

function playHand(g, p) {
  while (p.hand.length && p.board.length < rules.boardMax && !p.discover) {
    // prima le versioni Ascesa, poi le più forti
    const order = p.hand.map((u, i) => [unitValue(g, p, u) + (u.golden ? 50 : 0), i]).sort((a, b) => b[0] - a[0]);
    play(g, p, order[0][1], placement(p, p.hand[order[0][1]]));
    if (p.discover) chooseDiscover(g, p);
  }
}
// i Lasciti e il Ritorno a sinistra (muoiono per primi e lasciano qualcosa), le Provocazioni e i grandi a destra
function placement(p, u) {
  const early = u.kw.reborn || [207, 54, 62, 96, 42, 61, 104, 109, 215].includes(u.id);
  return early ? 0 : p.board.length;
}
function chooseDiscover(g, p) {
  const best = p.discover.map((id, i) => [unitValue(g, p, { id, atk: fairCard(id).attack, hp: fairCard(id).health, tier: fairCard(id).tier, tribe: fairCard(id).tribe, kw: {}, golden: false }, { buying: true }), i]).sort((a, b) => b[0] - a[0]);
  pickDiscover(g, p, best[0][1]);
}

function wantSpell(g, p, id) {
  if (id === 310) return p.life > 12 && p.board.length > 0;
  if ([302, 305, 307, 308, 309, 311, 312].includes(id)) return p.board.length > 0;
  return true;
}
function bestTarget(g, p, id) {
  const value = u => unitValue(g, p, u) + (id === 308 && u.kw.shield ? -50 : 0) + (id === 309 && u.kw.reborn ? -50 : 0);
  return p.board.map((u, i) => [value(u), i]).sort((a, b) => b[0] - a[0])[0]?.[1] ?? null;
}
function castAll(g, p) {
  for (let guard = 0; guard < 12; guard++) {
    const i = p.spells.findIndex((s, k) => canCast(g, p, k) && wantSpell(g, p, s.id));
    if (i < 0) break;
    const s = p.spells[i];
    if (!castSpell(g, p, i, spellNeedsTarget(s) ? bestTarget(g, p, s.id) : null)) break;
    if (p.discover) chooseDiscover(g, p);
    playHand(g, p);
  }
}

// Ninnoli: preferisce i bonus di combattimento per il suo tipo, poi le monete
const trinketScore = { gonfalone: 9, corona: 8, clessidra: 7, arpione: 6, lanterna: 6, biglietto: 7, stendardo: 6, borsello: 5, latta: 5, campanella: 4, lente: 4, ferro: 3 };
// Missioni: le più facili da completare per come gioca il computer
const questScore = { compra: 6, oboli: 6, livello: 5, rinnova: 4, tipo: 4, vittorie: 3, vendi: 2, incanti: 2 };
function chooseOffers(g, p) {
  if (p.trinketOffer) {
    const best = p.trinketOffer.map((x, i) => [(trinketScore[x.id] ?? 1) + (x.id === "ferro" && p.life < 15 ? 6 : 0) + (g.difficulty === "Facile" ? g.r() * 6 : 0), i]).sort((a, b) => b[0] - a[0]);
    pickTrinket(g, p, best[0][1]);
    if (p.discover) chooseDiscover(g, p);
  }
  if (p.questOffer) {
    const best = p.questOffer.map((q, i) => [(questScore[q.id] ?? 1) + g.r(), i]).sort((a, b) => b[0] - a[0]);
    pickQuest(g, p, best[0][1]);
  }
  while (p.discover) chooseDiscover(g, p);
}
// Compagno: lo chiama quando è già forte (livello 4) o a fine partita, se c'è posto
function maybeCompanion(g, p) {
  if (!canCallCompanion(g, p)) return;
  if ((p.level >= 3 && g.turn >= 6 || p.level >= 4 || p.life <= 10) && p.board.length + p.hand.length < rules.boardMax) callCompanion(g, p);
}

export function aiTurn(g, p) {
  const r = g.r;
  chooseOffers(g, p);
  maybeCompanion(g, p);
  const easy = g.difficulty === "Facile", hard = g.difficulty === "Difficile";
  const noise = () => (easy ? (r() - 0.5) * 12 : hard ? 0 : (r() - 0.5) * 3);
  if (p.persona === "tribale" && !p.favor && p.board.length >= 3) {
    const counts = Object.entries(tribeCounts(p)).sort((a, b) => b[1] - a[1]);
    if (counts.length) p.favor = counts[0][0];
  }
  if (p.hero === "vittoria-sale" && p.life > 15 && g.turn >= 2) usePower(g, p);
  castAll(g, p);   // incantesimi con più utilizzi rimasti in mano
  if (wantLevel(g, p)) levelUp(g, p);
  let rolls = 0;
  const maxRolls = easy ? 1 : hard ? 6 : 3;
  for (let guard = 0; guard < 60; guard++) {
    playHand(g, p);
    if (p.discover) { chooseDiscover(g, p); continue; }
    const cost = buyCost(p, g);
    const offers = p.shop.map((u, i) => [unitValue(g, p, u, { buying: true }) + noise(), i]).sort((a, b) => b[0] - a[0]);
    const room = p.board.length + p.hand.length < rules.boardMax;
    if (offers.length && p.gold >= cost && handRoom(p)) {
      if (room) { buy(g, p, offers[0][1]); continue; }
      if (!easy && p.board.length) {
        const weakest = p.board.map((u, i) => [unitValue(g, p, u), i]).sort((a, b) => a[0] - b[0])[0];
        if (offers[0][0] > weakest[0] + 2) { sell(g, p, weakest[1]); buy(g, p, offers[0][1]); continue; }
      }
    }
    const rc = rollCost(p, g);
    const rollBonus = p.board.some(u => [204, 205, 72, 26].includes(u.id));
    if (rolls < maxRolls && p.gold >= rc && (p.gold >= rc + cost || (rollBonus && p.gold >= rc)) && (room || !easy)) { roll(g, p); rolls++; continue; }
    if (p.level < 6 && p.gold >= levelCost(p) && wantLevel(g, p)) { levelUp(g, p); continue; }
    break;
  }
  // con gli oboli avanzati: incantesimo del Banco (usato subito), poi potere dell'eroe
  if (p.spellShop && wantSpell(g, p, p.spellShop.id) && p.gold >= spellCost(g, p.spellShop.id) && !(easy && r() < 0.5)) buySpell(g, p);
  castAll(g, p);
  // poi il potere dell'eroe e il Banco congelato se c'è una terza copia
  if (canUsePower(p) && fairPowers[p.hero].cost > 0) usePower(g, p);
  playHand(g, p);
  if (!easy && p.shop.some(u => [...p.board, ...p.hand].filter(x => x.id === u.id && !x.golden).length >= 2) && !p.frozen) toggleFreeze(g, p);
}
