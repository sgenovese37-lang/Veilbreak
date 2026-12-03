import { test } from "node:test";
import assert from "node:assert/strict";
import { createGame, mulligan, endTurn, canPlay, discardFromHand, rules, byId } from "../game.mjs";
import { tribeOf, tribes } from "../tribes.mjs";
import { cards } from "../cards.mjs";

const seeded = seed => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

test("mano piena: chi sceglie lo scarto deve scartare prima di giocare o passare il turno", () => {
  const g = createGame(["Corte di Hollow", "Patto Neon"], seeded(4), [], { first: 0, chooseDiscard: [true, false] });
  mulligan(g, []); mulligan(g, []);
  const me = g.players[0];
  while (me.hand.length < rules.handLimit) me.hand.push(me.deck.shift());
  endTurn(g); endTurn(g);                                // il computer passa, io pesco l'11ª carta
  assert.equal(me.hand.length, rules.handLimit + 1);
  assert.equal(me.mustDiscard, 1);
  assert.equal(canPlay(g, 0), false, "niente giocate finché non scarto");
  assert.equal(endTurn(g), false, "niente fine turno finché non scarto");
  const dropped = me.hand[3];
  assert.ok(discardFromHand(g, 0, 3));
  assert.equal(me.hand.length, rules.handLimit);
  assert.equal(me.mustDiscard, 0);
  assert.ok(me.discard.includes(dropped));
  assert.ok(endTurn(g));
});

test("mano piena: il computer perde ancora la carta pescata", () => {
  const g = createGame(["Corte di Hollow", "Patto Neon"], seeded(5), [], { first: 0, chooseDiscard: [true, false] });
  mulligan(g, []); mulligan(g, []);
  const cpu = g.players[1];
  while (cpu.hand.length < rules.handLimit) cpu.hand.push(cpu.deck.shift());
  endTurn(g);
  assert.equal(cpu.hand.length, rules.handLimit);
  assert.equal(cpu.mustDiscard, 0);
  assert.equal(cpu.burned, 1);
});

test("ogni creatura ha un tipo tra quelli previsti", () => {
  for (const c of cards.filter(c => c.type === "Creatura")) {
    assert.ok(tribes.includes(tribeOf(c)), `${c.id} ${c.name}`);
  }
  assert.equal(tribeOf(byId.get(9)), null, "gli incantesimi non hanno tipo");
});

test("Percorso ricompense (fase 7): esperienza da partite e missioni, 30 livelli, premi da riscattare una volta", async () => {
  const { claimMission, currentMissions, trackState, claimTrackReward, recordEvent, xpPerLevel, trackLevels } = await import("../missions.mjs");
  const profile = { shards: 0, packs: 0, history: [], extra: {}, titles: [], stats: { played: 0, won: 0 } };
  const day = new Date(2026, 11, 3);
  recordEvent({ won: true, faction: "Patto Neon", level: "Normale", stats: { cards: 99, creatures: 99, spells: 99, heroDamage: 999, kills: 99, powers: 99 } }, day, profile);
  assert.equal(trackState(day, profile).xp, 50, "vittoria: +50 XP");
  for (const m of currentMissions(day, profile).daily) claimMission(m.id, day, profile);
  const st = trackState(day, profile);
  assert.ok(st.xp >= 50 + 100, `XP dalle missioni: ${st.xp}`);
  assert.equal(st.level, Math.floor(st.xp / xpPerLevel));
  assert.equal(st.rewards.length, trackLevels);
  assert.ok(claimTrackReward(1, day, profile));
  assert.equal(claimTrackReward(1, day, profile), null, "un premio si riscatta una volta sola");
  assert.equal(claimTrackReward(trackLevels, day, profile), null, "il livello 30 non è ancora raggiunto");
  profile.track.xp = trackLevels * xpPerLevel;
  const final = claimTrackReward(trackLevels, day, profile);
  assert.ok(final.final && profile.titles.includes("viandante-del-velo"));
  assert.equal(trackState(new Date(2027, 0, 2), profile).xp, 0, "il mese dopo inizia una nuova stagione");
});

import { attack, useHeroPower, currentPower, tradeCard, canTrade, stats } from "../game.mjs";
import { heroes } from "../heroes.mjs";

const fresh = (seed, names = ["Corte di Hollow", "Patto Neon"]) => {
  const g = createGame(names, seeded(seed), [], { first: 0 });
  mulligan(g, []); mulligan(g, []);
  return g;
};
const unitOf = (uid, card) => ({ uid, card, damage: 0, weakened: 0, powerAttack: 0, guard: [0, 0], entered: 0, attacked: false, silenced: false, borrowed: null, haste: true });

test("Rubavita: i danni dell'attacco curano l'eroe, anche quando la creatura si difende", () => {
  const card = byId.get(11);   // Assessore Corrotto 3/3
  const old = card.text;
  card.text = "Rubavita.";
  try {
    const g = fresh(21);
    g.players[0].life = 10; g.players[1].life = 10;
    g.players[0].board.push(unitOf(901, 11));
    assert.ok(attack(g, 901, { side: 1, uid: null }));
    assert.equal(g.players[1].life, 7);
    assert.equal(g.players[0].life, 13, "cura pari ai danni inflitti");
    g.players[0].life = g.players[0].maxLife - 1;
    g.players[0].board[0].attacked = false; g.players[0].board[0].attacks = 0;
    assert.ok(attack(g, 901, { side: 1, uid: null }));
    assert.equal(g.players[0].life, g.players[0].maxLife + 2, "fase 6: le cure superano i 25 punti vita");
  } finally { card.text = old; }
});

test("Scambio: 1 Essenza, la carta torna nel mazzo e se ne pesca un'altra", () => {
  const card = byId.get(9);
  const old = card.text;
  card.text = `${old} Scambio.`;
  try {
    const g = fresh(22);
    const p = g.players[0];
    p.hand[0] = 9; p.essence = 2;
    const deck = p.deck.length, hand = p.hand.length;
    assert.ok(canTrade(g, 0));
    assert.ok(tradeCard(g, 0));
    assert.equal(p.essence, 1);
    assert.equal(p.hand.length, hand);
    assert.equal(p.deck.length, deck);
    assert.ok(p.deck.includes(9));
    p.essence = 0; p.hand[0] = 9;
    assert.equal(canTrade(g, 0), false, "serve 1 Essenza");
  } finally { card.text = old; }
});

test("potere che si evolve: dopo 3 usi diventa più forte", () => {
  const power = heroes["Patto Neon"].power;
  power.evolve = { after: 3, power: { damage: 4 } };
  try {
    const g = fresh(23, ["Patto Neon", "Corte di Hollow"]);
    const p = g.players[0];
    for (let i = 0; i < 3; i++) {
      assert.equal(currentPower(p).damage, power.damage);
      g.players[1].board.push(unitOf(950 + i, 49));
      p.essence = 5; p.powerUsed = false;
      assert.ok(useHeroPower(g, { side: 1, uid: 950 + i }));
    }
    assert.equal(currentPower(p).damage, 4);
    assert.ok(currentPower(p).evolved);
  } finally { delete power.evolve; }
});
