// Fase 6 · Venezia Sommersa: regole nuove del Carnevale degli Annegati.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createGame, mulligan, play, attack, endTurn, stats, price, canPlay, useHeroPower, currentPower, byId, playTargets, puppetId, dogaressaId, isGuard } from "../game.mjs";

const C = "Carnevale degli Annegati";
const seeded = seed => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
function fresh(seed = 1, names = [C, "Patto Neon"]) {
  const g = createGame(names, seeded(seed), [], { first: 0 });
  mulligan(g, []); mulligan(g, []);
  g.players[0].hand = []; g.players[1].hand = [];
  g.players[0].essence = 10; g.players[0].capacity = 10;
  return g;
}
const give = (g, side, id) => { g.players[side].hand.push(id); return g.players[side].hand.length - 1; };
const last = (g, side) => g.players[side].board.at(-1);
const enemyUnit = (g, card, extra = {}) => { const u = { uid: g.next++, card, damage: 0, weakened: 0, powerAttack: 0, guard: [0, 0], entered: -5, attacked: false, attacks: 0, silenced: false, borrowed: null, ...extra }; g.players[1].board.push(u); return u; };
const passTurns = (g, n) => { for (let i = 0; i < n; i++) { g.players[g.active].mustDiscard = 0; endTurn(g); } g.players[0].essence = 10; };

test("Maschera: entra 1/1, si rivela attaccando con i valori veri", () => {
  const g = fresh(2);
  assert.ok(play(g, give(g, 0, 93)));
  const bauta = last(g, 0);
  assert.deepEqual([stats(g, 0, bauta).attack, stats(g, 0, bauta).health], [1, 1]);
  passTurns(g, 2);
  const life = g.players[1].life;
  assert.ok(attack(g, bauta.uid, { side: 1, uid: null }));
  assert.equal(g.players[1].life, life - 3, "attacca con 3, non con 1");
  assert.equal(bauta.masked, false);
});

test("Maschera: subendo danni si rivela e conta la Difesa vera", () => {
  const g = fresh(3);
  play(g, give(g, 0, 105));                         // Arlecchino 4/3
  const arl = last(g, 0);
  arl.damage += 1;
  endTurn(g);                                        // settle durante il cambio turno
  assert.equal(arl.masked, false);
  assert.ok(g.players[0].board.includes(arl), "con 1 danno sopravvive: Difesa vera 3");
  assert.equal(stats(g, 0, arl).attack, 4);
});

test("Colombina: quando si rivela infligge 2 danni a una creatura nemica", () => {
  const g = fresh(4);
  const foe = enemyUnit(g, 11);                      // 3/3
  play(g, give(g, 0, 100));
  passTurns(g, 2);
  attack(g, last(g, 0).uid, { side: 1, uid: null });
  assert.equal(foe.damage, 2);
});

test("Acqua alta: sale a ogni creatura morta e si consuma", () => {
  const g = fresh(5);
  const p = g.players[0];
  play(g, give(g, 0, 91));
  assert.equal(p.tide, 1, "Gondoliere: +1");
  const foe = enemyUnit(g, 8);
  play(g, give(g, 0, 95), { side: 1, uid: foe.uid });   // Spruzzo uccide il Passerotto
  assert.equal(p.tide, 2, "una creatura morta: +1");
  play(g, give(g, 0, 106));
  assert.equal(p.tide, 5, "Marea di Mezzanotte: +3");
  play(g, give(g, 0, 101));
  const pozzo = last(g, 0);
  assert.equal(p.tide, 3, "Annegata del Pozzo consuma 2");
  assert.deepEqual([stats(g, 0, pozzo).attack, stats(g, 0, pozzo).health], [4, 4]);
  assert.ok(isGuard(pozzo), "ottiene Provocazione");
  p.tide = 10; p.essence = 10;
  assert.ok(play(g, give(g, 0, 115)));
  assert.equal(p.tide, 4);
  assert.equal(g.players[1].life, g.players[1].maxLife - 3, "con 6 Acqua alta colpisce anche l’eroe");
});

test("Missione: 6 creature con Maschera danno la Dogaressa Annegata", () => {
  const g = fresh(6);
  const p = g.players[0];
  play(g, give(g, 0, 114));
  for (let i = 0; i < 6; i++) { p.essence = 10; p.board = []; play(g, give(g, 0, 93)); }
  assert.ok(p.hand.includes(dogaressaId));
  assert.ok(p.quests[0].done);
});

test("Leviatano della Laguna: costa 1 in meno per ogni creatura morta", () => {
  const g = fresh(7);
  assert.equal(price(g, 0, byId.get(120)), 20);
  g.deaths = 13;
  assert.equal(price(g, 0, byId.get(120)), 7);
});

test("Burattinaio: evoca 2 Marionette; se muore passano all’avversario", () => {
  const g = fresh(8);
  play(g, give(g, 0, 107));
  const master = g.players[0].board.find(u => u.card === 107);
  assert.equal(g.players[0].board.filter(u => u.card === puppetId).length, 2);
  master.damage = 99;
  endTurn(g);
  assert.equal(g.players[1].board.filter(u => u.card === puppetId).length, 2);
});

test("Specchio di Murano: l’avversario gioca una creatura, io ne ricevo una copia 1/1", () => {
  const g = fresh(9);
  play(g, give(g, 0, 113));
  endTurn(g);
  const foe = g.players[1];
  foe.essence = 10; foe.hand = [11]; foe.mustDiscard = 0;
  assert.ok(play(g, 0));
  const copy = g.players[0].board.find(u => u.card === 11);
  assert.ok(copy);
  assert.deepEqual([stats(g, 0, copy).attack, stats(g, 0, copy).health], [1, 1]);
});

test("La Sposa del Canale: la creatura presa resta per sempre se sopravvive", () => {
  const g = fresh(10);
  const foe = enemyUnit(g, 11);
  assert.ok(play(g, give(g, 0, 118), { side: 1, uid: foe.uid }));
  passTurns(g, 1);
  assert.ok(g.players[0].board.includes(foe), "dopo il mio turno è ancora mia");
  passTurns(g, 2);
  assert.ok(g.players[0].board.includes(foe), "dopo il mio turno successivo resta mia");
  assert.equal(foe.borrowed, null);
  passTurns(g, 2);
  assert.ok(g.players[0].board.includes(foe));
});

test("Il Gran Ballo dei Morti: tutte le creature cambiano lato", () => {
  const g = fresh(11);
  play(g, give(g, 0, 94));
  const mine = last(g, 0);
  const foe = enemyUnit(g, 11);
  play(g, give(g, 0, 119));
  assert.ok(g.players[1].board.includes(mine));
  assert.ok(g.players[0].board.includes(foe));
});

test("Dottore della Peste: trasforma in Marionetta e dopo 3 usi funziona su creature più forti", () => {
  const g = fresh(12);
  const p = g.players[0];
  assert.equal(currentPower(p).maxAttack, 2);
  for (let i = 0; i < 3; i++) {
    const weak = enemyUnit(g, 8);
    p.essence = 10; p.powerUsed = false;
    assert.ok(useHeroPower(g, { side: 1, uid: weak.uid }));
    assert.equal(weak.card, puppetId);
  }
  assert.equal(currentPower(p).maxAttack, 4);
  enemyUnit(g, 11);
  p.powerUsed = false;
  assert.ok(useHeroPower(g, { side: 1, uid: last(g, 1).uid }), "ora anche una creatura con 3 Attacco");
});

test("Musico del Ridotto e Ladro di Volti", () => {
  const g = fresh(13);
  play(g, give(g, 0, 97));
  assert.equal(price(g, 0, byId.get(105)), 3, "la prossima Maschera costa 1 in meno");
  play(g, give(g, 0, 105));
  assert.equal(price(g, 0, byId.get(105)), 4, "solo la prossima");
  g.lastPlayed = [null, 30];
  play(g, give(g, 0, 108));
  assert.ok(g.players[0].hand.includes(30), "copia dell’ultima carta dell’avversario");
});

test("le pedine non sono collezionabili e il Carnevale ha 30 carte", async () => {
  const { cards, tokens } = await import("../cards.mjs");
  assert.ok(!cards.some(c => c.id > 120));
  assert.deepEqual(tokens.map(c => c.id), [121, 122, 123]);
  assert.equal(cards.filter(c => c.faction === C).length, 30);
  const g = fresh(14);
  assert.equal(playTargets(g, 110).length, 0);
  assert.ok(canPlay(g, give(g, 0, 110)), "la Cantante si gioca anche senza bersagli");
});
