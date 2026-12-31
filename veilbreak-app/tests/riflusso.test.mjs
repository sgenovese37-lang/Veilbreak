import test from "node:test";
import assert from "node:assert/strict";
import { createGame, mulligan, endTurn, reflow, reflowMax, byId, play } from "../game.mjs";

const seeded = seed => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const start = () => { const g = createGame(["Corte di Hollow", "Patto Neon"], seeded(5)); mulligan(g, []); mulligan(g, []); return g; };

test("Riflusso del Velo: a mazzo vuoto tornano fino a 10 carte già usate, una volta sola", () => {
  const g = start();
  const p = g.players[1];
  p.deck = [];
  p.graveyard = [10, 11, 12, 13, 14, 15];
  p.used = [20, 21, 22, 23, 24, 25];
  p.discard = [30];
  const before = p.fatigue;
  endTurn(g);   // tocca al giocatore 1: pesca dopo il riflusso
  assert.ok(p.reflowed);
  assert.equal(p.fatigue, before, "niente danno da esaurimento al primo mazzo vuoto");
  assert.equal(p.deck.length + 1, reflowMax, "10 carte tornate, una già pescata");
  assert.deepEqual(p.graveyard, [10, 11, 12, 13, 14, 15], "il cimitero resta com'è");
  assert.equal(p.discard.length, 0);
  // la seconda volta arriva l'esaurimento
  p.deck = [];
  assert.equal(reflow(g, p), false);
});

test("Riflusso del Velo: senza carte usate non succede niente e arriva l'esaurimento", () => {
  const g = start();
  const p = g.players[1];
  p.deck = []; p.graveyard = []; p.used = []; p.discard = [];
  endTurn(g);
  assert.ok(!p.reflowed);
  assert.equal(p.fatigue, 1);
});

test("Riflusso del Velo: una Leggendaria torna al massimo in una copia", () => {
  const g = start();
  const p = g.players[0];
  const legend = [...byId.values()].find(c => c.rarity === "Legendary").id;
  p.deck = []; p.graveyard = [legend, legend, legend]; p.used = []; p.discard = [];
  assert.ok(reflow(g, p));
  assert.equal(p.deck.filter(id => id === legend).length, 1);
});

test("gli incantesimi e i Segreti giocati vengono ricordati per il Riflusso", () => {
  const g = start();
  const p = g.players[g.active];
  const secret = [...byId.values()].find(c => c.type === "Segreto" && !c.pact);
  p.hand.push(secret.id); p.essence = 10; p.capacity = 10;
  assert.ok(play(g, p.hand.length - 1));
  assert.ok(p.used.includes(secret.id));
});
