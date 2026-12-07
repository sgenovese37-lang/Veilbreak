// Fiera del Velo, novità del 7 dicembre: Anomalia, Ninnoli, Missione, Compagno, Fiera in coppia.
import test from "node:test";
import assert from "node:assert/strict";
import {
  createGame, startTurn, buy, roll, playRound, alive, rules, buyCost, rollCost, fight, makeUnit, endTurnEffects,
  anomalies, trinkets, quests, questRewards, pickTrinket, pickQuest, callCompanion, canCallCompanion, companions, fairHeroIds, teammate, syncTeams, loadGame, saveGame,
} from "../fiera.mjs";
import { aiTurn } from "../fiera-ia.mjs";
import { fairCard } from "../fiera-dati.mjs";

const human = { name: "Io", hero: "ottavia" };
const turnTo = (g, n) => { while (g.turn < n) { if (g.turn) { for (const p of alive(g)) if (!p.human) aiTurn(g, p); playRound(g); } startTurn(g); } };

test("senza extras la Fiera resta quella di prima", () => {
  const g = createGame({ seed: 5, human });
  assert.equal(g.anomaly, null);
  turnTo(g, 5);
  assert.equal(g.players[0].trinketOffer, null);
  assert.equal(g.players[0].questOffer, null);
  assert.equal(canCallCompanion(g, g.players[0]), false);
});

test("Anomalia: una regola a caso, con effetto sulle regole", () => {
  const seen = new Set();
  for (let s = 0; s < 60; s++) seen.add(createGame({ seed: s, extras: true }).anomaly);
  assert.ok(seen.size >= 6, "le anomalie cambiano da una partita all'altra");
  for (const id of seen) assert.ok(anomalies[id]);
  const saldi = createGame({ seed: 1, human, extras: true, anomaly: "saldi" }); startTurn(saldi);
  assert.equal(buyCost(saldi.players[0], saldi), 2);
  const affollato = createGame({ seed: 1, human, extras: true, anomaly: "affollato" }); startTurn(affollato);
  assert.equal(affollato.players[0].shop.length, rules.shopSize[1] + 1);
  const girevoli = createGame({ seed: 1, human, extras: true, anomaly: "girevoli" }); startTurn(girevoli);
  const p = girevoli.players[0];
  assert.equal(rollCost(p, girevoli), 0); roll(girevoli, p); assert.equal(rollCost(p, girevoli), 1);
  const lunga = createGame({ seed: 1, human, extras: true, anomaly: "lunga" });
  assert.equal(lunga.players[0].life, rules.life + 10);
  const borse = createGame({ seed: 1, human, extras: true, anomaly: "borse" }); startTurn(borse);
  assert.equal(borse.players[0].gold, rules.startGold + 1);
});

test("Ninnoli: scelta ai turni 5 e 9, minori e poi maggiori", () => {
  const g = createGame({ seed: 7, human, extras: true, anomaly: "eco" });
  turnTo(g, 5);
  const p = g.players[0];
  assert.equal(p.trinketOffer.length, 3);
  assert.ok(p.trinketOffer.every(x => !trinkets[x.id].major));
  const chosen = p.trinketOffer[0].id;
  assert.ok(pickTrinket(g, p, 0));
  assert.equal(p.trinketOffer, null);
  assert.deepEqual(p.trinkets.map(x => x.id), [chosen]);
  turnTo(g, 9);
  if (p.alive) {
    assert.ok(p.trinketOffer.every(x => trinkets[x.id].major));
    pickTrinket(g, p, 1);
    assert.equal(p.trinkets.length, 2);
  }
});

test("Ninnoli: i bonus di combattimento funzionano", () => {
  const g = createGame({ seed: 3, human, extras: true, anomaly: "eco" });
  startTurn(g);
  const [a, b] = g.players;
  a.hero = b.hero = "orfeo-grimm";   // potere passivo che non tocca il combattimento
  a.board = [makeUnit(g, 207)]; b.board = [makeUnit(g, 207)];
  a.trinkets = [{ id: "corona" }];
  const res = fight(g, a, b, { record: true });
  const ready = res.frames.find(f => f.kind === "ready");
  assert.equal(ready.boards[0][0].atk, fairCard(207).attack + 2);
  assert.equal(ready.boards[0][0].kw.shield, true, "Eco del Velo: Guscio alla prima creatura");
  // Borsello: +1 obolo a ogni turno
  a.trinkets.push({ id: "borsello" });
  startTurn(g);
  assert.equal(a.gold, a.maxGold + 1);
});

test("Missione: al turno 4, avanza e dà il premio", () => {
  const g = createGame({ seed: 11, human, extras: true, anomaly: "eco" });
  turnTo(g, 4);
  const p = g.players[0];
  assert.equal(p.questOffer.length, 3);
  for (const q of p.questOffer) { assert.ok(quests[q.id]); assert.ok(questRewards[q.reward]); }
  p.questOffer[0] = { id: "rinnova", goal: 3, reward: "tesoro", tribe: null };
  pickQuest(g, p, 0);
  p.gold = 10;
  for (let k = 0; k < 3; k++) roll(g, p);
  assert.equal(p.quest.done, true);
  assert.equal(p.quest.progress, 3);
  startTurn(g);
  assert.equal(p.gold, p.maxGold + 3, "Tesoro della Fiera: +3 oboli");
});

test("Missione: comprare creature di un tipo conta solo quel tipo", () => {
  const g = createGame({ seed: 12, human, extras: true, anomaly: "eco" });
  turnTo(g, 4);
  const p = g.players[0];
  const tribe = g.tribes[0];
  p.questOffer = [{ id: "tipo", goal: 2, reward: "ristoro", tribe }];
  pickQuest(g, p, 0);
  p.gold = 30; p.hand = [];
  p.shop = [makeUnit(g, 225), ...Array.from({ length: 2 }, () => ({ ...makeUnit(g, 207), tribe }))];
  buy(g, p, 0);
  assert.equal(p.quest.progress, 0, "una creatura senza tipo non conta");
  p.life = 10;
  buy(g, p, 0); buy(g, p, 0);
  assert.equal(p.quest.done, true);
  assert.equal(p.life, 25, "Ristoro dell'alba: cura 15");
});

test("Compagno: uno per eroe, una volta sola, più forte col livello", () => {
  for (const h of fairHeroIds) { const c = fairCard(companions[h]); assert.ok(c && !c.token, `compagno di ${h}`); }
  assert.equal(new Set(Object.values(companions)).size, fairHeroIds.length, "compagni tutti diversi");
  const g = createGame({ seed: 9, human, extras: true, anomaly: "eco" });
  startTurn(g);
  const p = g.players[0];
  assert.equal(canCallCompanion(g, p), false, "non al turno 1");
  startTurn(g);
  p.level = 3;
  assert.ok(callCompanion(g, p));
  const u = p.hand.at(-1);
  assert.equal(u.id, companions.ottavia);
  assert.equal(u.atk, fairCard(u.id).attack + 3);
  assert.equal(u.companion, true);
  assert.equal(callCompanion(g, p), false, "una volta sola");
});

test("Fiera in coppia: vita in comune, niente scontri tra compagni, quattro posti", () => {
  for (let s = 0; s < 25; s++) {
    const g = createGame({ seed: 300 + s, human, extras: true, mode: "coppia" });
    assert.equal(g.players[0].life, rules.pairLife + (g.anomaly === "lunga" ? 10 : 0));
    assert.equal(teammate(g, g.players[0]).idx, 1);
    while (!g.over) {
      startTurn(g);
      for (const p of alive(g)) aiTurn(g, p);
      const results = playRound(g);
      for (const r of results) if (r.b >= 0) assert.notEqual(g.players[r.a].team, g.players[r.b].team, "i compagni non si affrontano");
      for (const p of alive(g)) assert.equal(p.life, teammate(g, p).life, "vita in comune");
    }
    const places = g.players.map(p => p.place);
    assert.deepEqual([...new Set(places)].sort(), [1, 2, 3, 4]);
    for (const p of g.players) assert.equal(p.place, teammate(g, p).place);
  }
});

test("Fiera in coppia: i danni di uno valgono per tutti e due", () => {
  const g = createGame({ seed: 4, human, extras: true, mode: "coppia" });
  startTurn(g);
  const [a, b] = g.players;
  const start = a.life;
  a.life -= 3; b.life -= 2;
  syncTeams(g);
  assert.equal(a.life, start - 5); assert.equal(b.life, start - 5);
});

test("partite salvate: le novità si salvano e si riprendono", () => {
  const g = createGame({ seed: 21, human, extras: true, mode: "coppia" });
  turnTo(g, 5);
  const again = loadGame(saveGame(g));
  assert.equal(again.mode, "coppia");
  assert.equal(again.anomaly, g.anomaly);
  assert.deepEqual(again.players[0].trinketOffer, g.players[0].trinketOffer);
  // una partita salvata prima delle novità si carica con i valori di partenza
  const old = JSON.parse(saveGame(createGame({ seed: 2 })));
  delete old.mode; delete old.anomaly; delete old.extras;
  for (const p of old.players) { delete p.trinkets; delete p.quest; delete p.maxLife; }
  const loaded = loadGame(JSON.stringify(old));
  assert.equal(loaded.mode, "solo");
  assert.deepEqual(loaded.players[0].trinkets, []);
  startTurn(loaded);
  endTurnEffects(loaded, loaded.players[0]);
});
