// Controllo carta per carta (4 dicembre): ogni effetto scritto sulla carta deve succedere davvero.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createGame, mulligan, play, attack, attackTargets, endTurn, stats, price, canPlay, byId, puppetId } from "../game.mjs";
import { cards } from "../cards.mjs";

const seeded = seed => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
function fresh(names = ["Corte di Hollow", "Patto Neon"], seed = 7) {
  const g = createGame(names, seeded(seed), [], { first: 0 });
  mulligan(g, []); mulligan(g, []);
  for (const p of g.players) { p.hand = []; p.essence = 10; p.capacity = 10; p.life = 20; }
  return g;
}
const give = (g, side, id) => { g.players[side].hand.push(id); return g.players[side].hand.length - 1; };
const put = (g, side, card, extra = {}) => { const u = { uid: g.next++, card, damage: 0, weakened: 0, powerAttack: 0, guard: [0, 0], entered: -5, attacked: false, attacks: 0, silenced: false, borrowed: null, ...extra }; g.players[side].board.push(u); return u; };
const cast = (g, id, target) => play(g, give(g, 0, id), target);
const at = (u) => ({ side: 0, uid: u.uid });
const foe = (u) => ({ side: 1, uid: u.uid });
const hero = side => ({ side, uid: null });
const st = (g, side, u) => { const s = stats(g, side, u); return [s.attack, s.health]; };
// passa il turno all'avversario e torna al giocatore 0 con 10 Essenza
const round = g => { endTurn(g); endTurn(g); g.players[0].essence = 10; };

test("ogni carta con un testo ha una prova in questo file", () => {
  const covered = new Set(String(test).length ? Object.keys(checked).map(Number) : []);
  const missing = cards.filter(c => c.text && !/^(Provocazione|Rapidità|Velato|Furia)\.?$/.test(c.text) && !covered.has(c.id)).map(c => `${c.id} ${c.name}`);
  assert.deepEqual(missing, []);
});

const checked = {};
const check = (id, name, fn) => { checked[id] = true; test(`${id} ${byId.get(id).name}: ${name}`, fn); };

// ---------- Corte di Hollow ----------
check(1, "prende una creatura nemica che può attaccare subito, poi torna indietro", () => {
  const g = fresh();
  const u = put(g, 1, 11, { attacked: true, attacks: 1 });   // ha attaccato nel turno avversario
  assert.ok(cast(g, 1, foe(u)));
  assert.ok(g.players[0].board.includes(u));
  assert.ok(attackTargets(g, u.uid).length > 0, "la creatura presa può attaccare");
  endTurn(g);
  assert.ok(g.players[1].board.includes(u), "torna all'avversario");
});
check(2, "le creature nemiche costano 1 in più", () => {
  const g = fresh(); put(g, 1, 2);
  assert.equal(price(g, 0, byId.get(11)), 5);
});
check(3, "cura 4", () => { const g = fresh(); cast(g, 3); assert.equal(g.players[0].life, 24); });
check(5, "pesca 1", () => { const g = fresh(); cast(g, 5); assert.equal(g.players[0].hand.length, 1); });
check(6, "1 danno alle creature nemiche a fine turno", () => {
  const g = fresh(); cast(g, 6); const u = put(g, 1, 11); endTurn(g); assert.equal(u.damage, 1);
});
check(7, "rivela la prima carta del mazzo avversario", () => {
  const g = fresh(); cast(g, 7); assert.match(g.log.at(-1), new RegExp(byId.get(g.players[1].deck[0]).name.replace(/[’()]/g, ".")));
});
check(55, "2 danni", () => { const g = fresh(); const u = put(g, 1, 11); cast(g, 55, foe(u)); assert.equal(u.damage, 2); });
check(9, "2 danni", () => { const g = fresh(); const u = put(g, 1, 11); cast(g, 9, foe(u)); assert.equal(u.damage, 2); });
check(12, "silenzia e 2 danni", () => { const g = fresh(); const u = put(g, 1, 31); cast(g, 12, foe(u)); assert.equal(u.damage, 2); assert.ok(u.silenced); });
check(14, "pesca a inizio turno", () => { const g = fresh(); cast(g, 14); const n = g.players[0].hand.length; round(g); assert.equal(g.players[0].hand.length, n + 2); });
check(15, "prende tutte le creature nemiche fino a fine turno", () => {
  const g = fresh(); const a = put(g, 1, 11, { attacked: true, attacks: 1 }), b = put(g, 1, 8);
  cast(g, 15);
  assert.equal(g.players[0].board.length, 2);
  assert.ok(attackTargets(g, a.uid).length > 0, "possono attaccare");
  endTurn(g);
  assert.ok(g.players[1].board.includes(a) && g.players[1].board.includes(b));
});
check(16, "distrugge tutto e ognuno pesca 2", () => {
  const g = fresh(); put(g, 0, 11); put(g, 1, 11);
  const h1 = g.players[1].hand.length;
  cast(g, 16);
  assert.equal(g.players[0].board.length + g.players[1].board.length, 0);
  assert.equal(g.players[0].hand.length, 2); assert.equal(g.players[1].hand.length, h1 + 2);
});
// ---------- Patto Neon ----------
check(17, "4 danni, +2 Essenza se muore", () => {
  const g = fresh(); const u = put(g, 1, 11); cast(g, 17, foe(u)); assert.equal(g.players[0].essence, 8);
});
check(18, "colpendo l'eroe l'avversario scarta", () => {
  const g = fresh(); const u = put(g, 0, 18); g.players[1].hand = [8, 8];
  attack(g, u.uid, hero(1)); assert.equal(g.players[1].hand.length, 1);
});
check(19, "-3 Attacco ai nemici fino a fine turno", () => {
  const g = fresh(); const u = put(g, 1, 31); cast(g, 19); assert.equal(stats(g, 1, u).attack, 2); endTurn(g); assert.equal(stats(g, 1, u).attack, 5);
});
check(20, "attacca l'eroe ignorando la Provocazione", () => {
  const g = fresh(); const u = put(g, 0, 20); put(g, 1, 4);
  assert.ok(attack(g, u.uid, hero(1)));
});
check(21, "due Frammenti 1/1", () => { const g = fresh(); cast(g, 21); assert.equal(g.players[0].board.length, 2); });
check(22, "incantesimo scontato di 1 una volta per turno", () => {
  const g = fresh(); cast(g, 22); round(g);
  assert.equal(price(g, 0, byId.get(27)), 2);
  cast(g, 27); assert.equal(price(g, 0, byId.get(27)), 3);
});
check(23, "3 danni a creatura o eroe", () => {
  const g = fresh(); const u = put(g, 1, 31); cast(g, 23, foe(u)); assert.equal(u.damage, 3);
  cast(g, 23, hero(1)); assert.equal(g.players[1].life, 17);
});
check(25, "1 danno all'eroe nemico alla fine di ogni turno", () => {
  const g = fresh(); cast(g, 25); endTurn(g); assert.equal(g.players[1].life, 19);
});
check(27, "pesca 2", () => { const g = fresh(); cast(g, 27); assert.equal(g.players[0].hand.length, 2); });
check(28, "1 danno all'eroe nemico a fine turno", () => { const g = fresh(); put(g, 0, 28); endTurn(g); assert.equal(g.players[1].life, 19); });
check(30, "1 danno a tutte le creature nemiche", () => { const g = fresh(); const u = put(g, 1, 11); cast(g, 30); assert.equal(u.damage, 1); });
check(31, "le altre creature +1/+1, morendo pesca 3", () => {
  const g = fresh(); const u = put(g, 0, 11); const e = put(g, 0, 31);
  assert.deepEqual(st(g, 0, u), [4, 4]);
  e.damage = 9; cast(g, 9, at(u));   // un incantesimo qualsiasi per far controllare i morti
  assert.equal(g.players[0].hand.length, 3);
});
// ---------- Senza Santi ----------
check(32, "cura 2 a fine turno", () => { const g = fresh(); put(g, 0, 32); endTurn(g); assert.equal(g.players[0].life, 22); });
check(33, "cura 5", () => { const g = fresh(); cast(g, 33); assert.equal(g.players[0].life, 25); });
check(35, "cura 3", () => { const g = fresh(); cast(g, 35); assert.equal(g.players[0].life, 23); });
check(36, "cura 2 a inizio turno", () => { const g = fresh(); cast(g, 36); round(g); assert.equal(g.players[0].life, 22); });
check(38, "2 danni a tutte le creature nemiche", () => { const g = fresh(); const u = put(g, 1, 11); cast(g, 38); assert.equal(u.damage, 2); });
check(39, "quando l'eroe subisce danno pesca 2", () => {
  const g = fresh(); cast(g, 39); const u = put(g, 1, 11); endTurn(g);
  const n = g.players[0].hand.length; attack(g, u.uid, hero(0)); assert.equal(g.players[0].hand.length, n + 2);
});
check(40, "2 all'eroe nemico e 1 al tuo", () => { const g = fresh(); cast(g, 40); assert.equal(g.players[1].life, 18); assert.equal(g.players[0].life, 19); });
check(41, "cura 2", () => { const g = fresh(); cast(g, 41); assert.equal(g.players[0].life, 22); });
check(43, "cura 4 e pesca 1", () => { const g = fresh(); cast(g, 43); assert.equal(g.players[0].life, 24); assert.equal(g.players[0].hand.length, 1); });
check(44, "+1 Difesa alle tue creature", () => { const g = fresh(); const u = put(g, 0, 11); cast(g, 44); assert.deepEqual(st(g, 0, u), [3, 4]); });
check(45, "morendo cura completamente", () => {
  const g = fresh(); g.players[0].life = 5; const u = put(g, 0, 45, { damage: 4 }); cast(g, 23, at(u));
  assert.equal(g.players[0].life, 25);
});
// ---------- Sottocittà ----------
check(46, "pesca 1 per creatura nemica", () => { const g = fresh(); put(g, 1, 8); put(g, 1, 8); cast(g, 46); assert.equal(g.players[0].hand.length, 2); });
check(50, "3 danni alla creatura giocata dall'avversario", () => {
  const g = fresh(); g.players[1].secrets.push(50);
  play(g, give(g, 0, 31)); assert.equal(g.players[0].board.at(-1).damage, 3);
});
check(52, "guarda la prima carta del mazzo", () => { const g = fresh(); cast(g, 52); assert.equal(g.players[0].peek, g.players[0].deck[0]); });
check(53, "-1 Attacco ai nemici", () => { const g = fresh(); const u = put(g, 1, 11); cast(g, 53); assert.equal(stats(g, 1, u).attack, 2); });
check(56, "uccidendo pesca 1", () => { const g = fresh(); const u = put(g, 0, 56); const e = put(g, 1, 8); attack(g, u.uid, foe(e)); assert.equal(g.players[0].hand.length, 1); });
check(58, "scarta 1 e pesca 2", () => { const g = fresh(); g.players[0].hand = [8]; cast(g, 58); assert.equal(g.players[0].hand.length, 2); });
check(59, "le tue creature hanno Rapidità", () => { const g = fresh(); cast(g, 59); const u = g.players[0].board.at(-1); assert.ok(attackTargets(g, u.uid).length > 0); });
// ---------- Secondo set ----------
check(61, "Lascito: pesca 1", () => { const g = fresh(); const u = put(g, 0, 61); cast(g, 9, at(u)); assert.equal(g.players[0].hand.length, 1); });
check(62, "Lascito: Passerotto", () => { const g = fresh(); const u = put(g, 0, 62, { damage: 2 }); cast(g, 9, at(u)); assert.equal(g.players[0].board[0].card, 8); });
check(63, "il nemico non può attaccare nel suo prossimo turno", () => {
  const g = fresh(); const u = put(g, 1, 11); cast(g, 63, foe(u)); endTurn(g);
  assert.equal(attackTargets(g, u.uid).length, 0); endTurn(g); endTurn(g);
  assert.ok(attackTargets(g, u.uid).length > 0, "il turno dopo sì");
});
check(64, "distrugge un artefatto nemico, altrimenti +1/+1", () => {
  const g = fresh(); g.players[1].artifacts.push(25); cast(g, 64); assert.equal(g.players[1].artifacts.length, 0);
  cast(g, 64); assert.deepEqual(st(g, 0, g.players[0].board.at(-1)), [4, 5]);
});
check(65, "creatura nemica morta: cura 2", () => { const g = fresh(); cast(g, 65); const u = put(g, 1, 8); cast(g, 9, foe(u)); assert.equal(g.players[0].life, 22); });
check(66, "rimanda in mano al proprietario", () => { const g = fresh(); const u = put(g, 1, 11); const n = g.players[1].hand.length; cast(g, 66, foe(u)); assert.equal(g.players[1].hand.length, n + 1); });
check(67, "prende per sempre una creatura con 3 Attacco o meno", () => {
  const g = fresh(); const u = put(g, 1, 11); cast(g, 67, foe(u)); round(g); assert.ok(g.players[0].board.includes(u));
});
check(68, "silenzia tutte le creature nemiche", () => { const g = fresh(); const u = put(g, 1, 31); cast(g, 68); assert.ok(u.silenced); });
check(69, "Furia: due attacchi", () => { const g = fresh(); const u = put(g, 0, 69); attack(g, u.uid, hero(1)); assert.ok(attack(g, u.uid, hero(1))); });
check(70, "2 alla creatura e 1 all'eroe", () => { const g = fresh(); const u = put(g, 1, 31); cast(g, 70, foe(u)); assert.equal(u.damage, 2); assert.equal(g.players[1].life, 19); });
check(71, "Patto e prossimo incantesimo -2", () => { const g = fresh(); cast(g, 71); assert.equal(g.players[0].life, 16); assert.equal(price(g, 0, byId.get(27)), 1); });
check(72, "Velato e +1 Attacco per incantesimo", () => { const g = fresh(); const u = put(g, 0, 72, { veiled: true }); cast(g, 27); assert.equal(stats(g, 0, u).attack, 4); });
check(73, "distrugge chi attacca il tuo eroe", () => {
  const g = fresh(); cast(g, 73); const u = put(g, 1, 31); endTurn(g); attack(g, u.uid, hero(0));
  assert.ok(!g.players[1].board.includes(u)); assert.equal(g.players[0].life, 20);
});
check(74, "copia di una creatura alleata", () => { const g = fresh(); const u = put(g, 0, 31); cast(g, 74, at(u)); assert.equal(g.players[0].board.filter(x => x.card === 31).length, 2); });
check(75, "danni all'eroe per incantesimo lanciato (max 5)", () => { const g = fresh(); cast(g, 27); cast(g, 27); g.players[0].essence = 10; cast(g, 75); assert.equal(g.players[1].life, 18); });
check(76, "+1 Attacco quando il tuo eroe subisce danni", () => { const g = fresh(); const u = put(g, 0, 76); cast(g, 40); assert.equal(stats(g, 0, u).attack, 2); });
check(77, "Lascito: cura 3", () => { const g = fresh(); const u = put(g, 0, 77); cast(g, 9, at(u)); assert.equal(g.players[0].life, 23); });
check(78, "Patto: pesca 2", () => { const g = fresh(); cast(g, 78); assert.equal(g.players[0].life, 17); assert.equal(g.players[0].hand.length, 2); });
check(79, "a fine turno cura 3 la creatura più ferita", () => { const g = fresh(); cast(g, 79); const u = put(g, 0, 49, { damage: 4 }); endTurn(g); assert.equal(u.damage, 1); });
check(80, "subendo danni cura 1 il tuo eroe", () => { const g = fresh(); const u = put(g, 0, 80); cast(g, 9, at(u)); assert.equal(g.players[0].life, 21); });
check(81, "Patto: riporta l'ultima creatura morta", () => { const g = fresh(); const u = put(g, 0, 11); cast(g, 23, at(u)); cast(g, 81); assert.equal(g.players[0].board[0].card, 11); });
check(82, "Lascito: Infermiera Stanca", () => { const g = fresh(); const u = put(g, 0, 82, { damage: 4 }); cast(g, 9, at(u)); assert.equal(g.players[0].board[0].card, 34); });
check(83, "riporta le 2 creature più costose", () => {
  const g = fresh(); for (const id of [8, 49, 11]) { const u = put(g, 0, id, { damage: 9 }); void u; } cast(g, 30);
  cast(g, 83); assert.deepEqual(g.players[0].board.map(u => u.card).sort(), [11, 49, 83].sort());
});
check(84, "tre Frammenti di Veil", () => { const g = fresh(); cast(g, 84); assert.equal(g.players[0].board.length, 3); });
check(86, "uccidendo ottiene +1/+1", () => { const g = fresh(); const u = put(g, 0, 86); const e = put(g, 1, 8); attack(g, u.uid, foe(e)); assert.deepEqual(st(g, 0, u), [3, 3]); });
check(87, "2 danni all'attaccante prima del combattimento", () => {
  const g = fresh(); cast(g, 87); const u = put(g, 1, 31); endTurn(g); attack(g, u.uid, hero(0));
  assert.equal(u.damage, 2); assert.equal(g.players[0].life, 15);
});
check(88, "evoca un Frammento a fine turno", () => { const g = fresh(); put(g, 0, 88); endTurn(g); assert.equal(g.players[0].board.length, 2); });
check(89, "le altre creature con Rapidità +1 Attacco", () => { const g = fresh(); const u = put(g, 0, 47); put(g, 0, 89); assert.equal(stats(g, 0, u).attack, 5); });
check(90, "costa 1 in meno per creatura in campo", () => { const g = fresh(); put(g, 0, 8); put(g, 1, 8); assert.equal(price(g, 0, byId.get(90)), 7); });
// ---------- Carnevale degli Annegati ----------
check(91, "+1 Acqua alta", () => { const g = fresh(); cast(g, 91); assert.equal(g.players[0].tide, 1); });
check(93, "Maschera: entra 1/1 e si rivela 3/2", () => { const g = fresh(); cast(g, 93); const u = g.players[0].board[0]; assert.deepEqual(st(g, 0, u), [1, 1]); u.entered = -5; attack(g, u.uid, hero(1)); assert.equal(g.players[1].life, 17); });
check(95, "2 danni", () => { const g = fresh(); const u = put(g, 1, 31); cast(g, 95, foe(u)); assert.equal(u.damage, 2); });
check(96, "Lascito: Marionetta", () => { const g = fresh(); const u = put(g, 0, 96); cast(g, 9, at(u)); assert.equal(g.players[0].board[0].card, puppetId); });
check(97, "prossima Maschera costa 1 in meno", () => { const g = fresh(); cast(g, 97); assert.equal(price(g, 0, byId.get(93)), 1); });
check(98, "+1 Acqua alta a inizio turno", () => { const g = fresh(); cast(g, 98); round(g); assert.equal(g.players[0].tide, 1); });
check(99, "Rubavita", () => { const g = fresh(); const u = put(g, 0, 99); attack(g, u.uid, hero(1)); assert.equal(g.players[0].life, 22); });
check(100, "rivelandosi 2 danni a un nemico", () => { const g = fresh(); const e = put(g, 1, 31); const u = put(g, 0, 100, { masked: true }); attack(g, u.uid, hero(1)); assert.equal(e.damage, 2); });
check(101, "consuma 2 Acqua alta: +1/+1 e Provocazione", () => { const g = fresh(); g.players[0].tide = 2; cast(g, 101); const u = g.players[0].board.at(-1); assert.deepEqual(st(g, 0, u), [4, 4]); assert.ok(u.taunt); assert.equal(g.players[0].tide, 0); });
check(102, "scambia Attacco e Difesa e pesca", () => { const g = fresh(); const u = put(g, 1, 47); cast(g, 102, foe(u)); assert.deepEqual(st(g, 1, u), [3, 4]); assert.equal(g.players[0].hand.length, 1); });
check(103, "il nemico non può attaccare nel suo prossimo turno", () => { const g = fresh(); const u = put(g, 1, 11); cast(g, 103, foe(u)); endTurn(g); assert.equal(attackTargets(g, u.uid).length, 0); });
check(104, "Lascito: +2 Acqua alta", () => { const g = fresh(); const u = put(g, 0, 104, { damage: 4 }); cast(g, 9, at(u)); assert.equal(g.players[0].tide, 3); });
check(105, "Maschera e Furia", () => { const g = fresh(); const u = put(g, 0, 105, { masked: true }); attack(g, u.uid, hero(1)); assert.ok(attack(g, u.uid, hero(1))); assert.equal(g.players[1].life, 12); });
check(106, "+3 Acqua alta e pesca 1", () => { const g = fresh(); cast(g, 106); assert.equal(g.players[0].tide, 3); assert.equal(g.players[0].hand.length, 1); });
check(107, "2 Marionette che passano all'avversario se muore", () => {
  const g = fresh(); cast(g, 107); assert.equal(g.players[0].board.length, 3);
  cast(g, 23, at(g.players[0].board[0])); cast(g, 9, at(g.players[0].board[0]));
  assert.equal(g.players[1].board.length, 2);
});
check(108, "copia dell'ultima carta giocata dall'avversario", () => { const g = fresh(); g.lastPlayed = [null, 27]; cast(g, 108); assert.deepEqual(g.players[0].hand, [27]); });
check(109, "consuma 3 Acqua alta: copia 2/2 dell'ultima creatura morta", () => {
  const g = fresh(); const u = put(g, 0, 31, { damage: 9 }); void u; cast(g, 30); g.players[0].tide = 3; cast(g, 109);
  assert.deepEqual(st(g, 0, g.players[0].board.find(x => x.card === 31)), [2, 2]);
});
check(110, "silenzia una creatura nemica", () => { const g = fresh(); const u = put(g, 1, 31); cast(g, 110, foe(u)); assert.ok(u.silenced); });
check(111, "attaccando +1 Acqua alta", () => { const g = fresh(); const u = put(g, 0, 111); attack(g, u.uid, hero(1)); assert.equal(g.players[0].tide, 1); });
check(112, "+1/+1 quando muore una tua Marionetta", () => {
  const g = fresh(); const b = put(g, 0, 112); const m = put(g, 0, puppetId); const t = put(g, 0, 96); cast(g, 9, at(m)); cast(g, 9, at(t));
  assert.deepEqual(st(g, 0, b), [6, 8], "Marionetta e Marionetta Tarlata");
});
check(113, "copia 1/1 della creatura giocata dall'avversario", () => {
  const g = fresh(); g.players[1].secrets.push(113);
  play(g, give(g, 0, 31)); assert.equal(g.players[1].board.at(-1).card, 31);
});
check(114, "Missione: 6 Maschere danno la Dogaressa", () => {
  const g = fresh(); cast(g, 114); for (let i = 0; i < 6; i++) { g.players[0].board = []; g.players[0].essence = 10; cast(g, 93); }
  assert.ok(g.players[0].hand.includes(121));
});
check(115, "3 danni ai nemici, con 6 Acqua alta anche all'eroe", () => { const g = fresh(); g.players[0].tide = 6; const u = put(g, 1, 31); cast(g, 115); assert.equal(u.damage, 3); assert.equal(g.players[1].life, 17); });
check(116, "prende una creatura con 3 Attacco o meno", () => { const g = fresh(); const u = put(g, 1, 11); cast(g, 116, foe(u)); round(g); assert.ok(g.players[0].board.includes(u)); });
check(117, "creatura nemica morta: 1 danno all'eroe nemico", () => { const g = fresh(); cast(g, 117); const u = put(g, 1, 8); cast(g, 9, foe(u)); assert.equal(g.players[1].life, 19); });
check(118, "prende una creatura e la tiene se resta viva", () => {
  const g = fresh(); const u = put(g, 1, 11, { attacked: true, attacks: 1 }); cast(g, 118, foe(u));
  assert.ok(attackTargets(g, u.uid).length > 0, "può attaccare subito");
  round(g); endTurn(g); endTurn(g); assert.ok(g.players[0].board.includes(u));
});
check(119, "tutte le creature cambiano lato", () => { const g = fresh(); const a = put(g, 0, 8), b = put(g, 1, 11); cast(g, 119); assert.ok(g.players[1].board.includes(a) && g.players[0].board.includes(b)); });
check(120, "costa meno per ogni morte, Rubavita", () => { const g = fresh(); g.deaths = 12; assert.equal(price(g, 0, byId.get(120)), 8); const u = put(g, 0, 120); attack(g, u.uid, hero(1)); assert.equal(g.players[0].life, 30); });
check(121, "prende le abilità delle Maschere morte", () => {
  const g = fresh(); g.players[0].deadMasked = [105, 93]; cast(g, 121); const u = g.players[0].board.at(-1);
  assert.ok(u.fury); assert.deepEqual(st(g, 0, u), [8, 8]);
});
