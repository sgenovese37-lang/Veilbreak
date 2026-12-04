import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { fairCard, fairCards, poolIds, adapted } from "../fiera-dati.mjs";
import { createGame, startTurn, buy, sell, roll, levelUp, play, pickDiscover, usePower, fight, playRound, alive, makeUnit, rules, fairPowers, fairHeroIds, heroOffer, levelCost } from "../fiera.mjs";
import { aiTurn } from "../fiera-ia.mjs";

const root = new URL("..", import.meta.url);
const unit = (g, id, atk, hp, kw = {}) => Object.assign(makeUnit(g, id), atk !== undefined ? { atk, hp } : {}, { kw: { ...makeUnit(g, id).kw, ...kw } });

test("100 creature nel Banco (72 adattate + 28 nuove) con illustrazione e livello", () => {
  assert.equal(Object.keys(adapted).length, 72);
  assert.equal(poolIds().length, 100);
  for (const c of fairCards()) {
    assert.ok(c.tier >= 1 && c.tier <= 6, c.name);
    assert.ok(c.art?.src, `illustrazione di ${c.name}`);
    assert.ok(existsSync(new URL(c.art.src, root)), c.art.src);
    assert.ok(existsSync(new URL(c.art.thumb, root)), c.art.thumb);
  }
  for (let tier = 1; tier <= 6; tier++) assert.ok(poolIds().filter(id => fairCard(id).tier === tier).length >= 8, `livello ${tier}`);
});

test("inizio: 8 giocatori, 5 tipi, Banco solo con quei tipi, 3 oboli e 3 creature", () => {
  const g = createGame({ seed: 4, human: { name: "Io", hero: "ottavia" } });
  assert.equal(g.players.length, 8);
  assert.equal(new Set(g.players.map(p => p.hero)).size, 8);
  assert.equal(g.players[0].hero, "ottavia");
  assert.equal(g.tribes.length, 5);
  for (const id of Object.keys(g.pool)) { const t = fairCard(Number(id)).tribe; assert.ok(!t || g.tribes.includes(t)); }
  startTurn(g);
  const me = g.players[0];
  assert.equal(me.gold, 3);
  assert.equal(me.shop.length, 3);
  assert.ok(me.shop.every(u => u.tier === 1));
  for (let i = 0; i < 9; i++) startTurn(g);
  assert.equal(me.gold, 10, "massimo 10 oboli");
});

test("comprare costa 3, vendere rende 1, rinnovare costa 1; il Banco comune si svuota e si riempie", () => {
  const g = createGame({ seed: 9, human: { name: "Io", hero: "ottavia" } });
  startTurn(g);
  const me = g.players[0];
  const id = me.shop[0].id;
  const before = g.pool[id];
  assert.ok(buy(g, me, 0));
  assert.equal(me.gold, 0);
  assert.equal(me.hand.length, 1);
  assert.ok(!buy(g, me, 0), "senza oboli non si compra");
  assert.ok(play(g, me, 0));
  assert.ok(sell(g, me, 0));
  assert.equal(me.gold, 1);
  assert.equal(g.pool[id], before + 1);
  assert.ok(roll(g, me));
  assert.equal(me.gold, 0);
});

test("Livello di Fiera: il costo scende di 1 a ogni turno; Orfeo paga 2 in meno", () => {
  const g = createGame({ seed: 1, human: { name: "Io", hero: "orfeo-grimm" } });
  startTurn(g); startTurn(g);
  const me = g.players[0];
  assert.equal(me.upCost, 4);
  assert.equal(levelCost(me), 2);
  assert.ok(levelUp(g, me));
  assert.equal(me.level, 2);
  assert.equal(me.shop.length, 3);
});

test("Ascesa: tre copie diventano una versione dorata con statistiche doppie; giocarla offre una scelta del livello superiore", () => {
  const g = createGame({ seed: 3, human: { name: "Io", hero: "ottavia" } });
  startTurn(g);
  const me = g.players[0];
  me.board = [makeUnit(g, 213), makeUnit(g, 213)];
  me.board[0].atk += 1;   // un potenziamento si conserva
  me.shop = [makeUnit(g, 213)];
  me.gold = 3;
  buy(g, me, 0);
  assert.equal(me.board.length, 0);
  assert.equal(me.hand.length, 1);
  const gold = me.hand[0];
  assert.ok(gold.golden);
  assert.equal(gold.atk, 2 * 2 + 1);
  assert.equal(gold.hp, 2);
  play(g, me, 0);
  assert.equal(me.discover.length, 3);
  assert.ok(me.discover.every(id => fairCard(id).tier === 2));
  pickDiscover(g, me, 0);
  assert.equal(me.hand.length, 1);
});

test("combattimento: Provocazione prima, Guscio annulla il primo danno, Ritorno riporta in campo con 1 di Difesa", () => {
  const g = createGame({ seed: 5 });
  g.turn = 10;
  const a = g.players[1], b = g.players[2];
  a.hero = b.hero = "dex-halogen";
  a.board = [unit(g, 4, 10, 10)];
  b.board = [unit(g, 210, 1, 3), unit(g, 13, 1, 30)];   // Automa (Guscio) e Segretaria (Provocazione)
  const res = fight(g, a, b, { record: true });
  const firstAttack = res.frames.find(f => f.kind === "attack" && f.side === 0);
  assert.equal(firstAttack.target, b.board[1].uid, "attacca la Provocazione");
  // Guscio
  const shield = unit(g, 210, 1, 1);
  a.board = [unit(g, 4, 5, 50)]; b.board = [shield];
  const r2 = fight(g, a, b, { record: true });
  assert.ok(r2.frames.some(f => f.kind === "shield"));
  // Ritorno: lo Scheletro torna una volta
  a.board = [unit(g, 4, 5, 50)]; b.board = [unit(g, 213)];
  const r3 = fight(g, a, b, { record: true });
  assert.equal(r3.frames.filter(f => f.kind === "death" && f.side === 1).length, 2);
  assert.equal(r3.winner, 0);
});

test("danni all'eroe: livello del vincitore + livelli delle creature rimaste, con il limite dei primi turni", () => {
  const g = createGame({ seed: 6 });
  const a = g.players[1], b = g.players[2];
  a.hero = b.hero = "dex-halogen";
  a.level = 3;
  a.board = [unit(g, 49, 20, 20), unit(g, 54, 20, 20)];   // livelli 4 e 3
  b.board = [unit(g, 8, 1, 1)];
  g.turn = 10;
  assert.equal(fight(g, a, b).damage, 3 + 4 + 3);
  g.turn = 2;
  assert.equal(fight(g, a, b).damage, 5);
});

test("poteri: dodici eroi con potere; Rogito Notturno dà 2 oboli e toglie 2 vita", () => {
  assert.equal(fairHeroIds.length, 12);
  for (const pw of Object.values(fairPowers)) assert.ok(pw.name && pw.text);
  assert.equal(heroOffer(7).length, 2);
  const g = createGame({ seed: 2, human: { name: "Io", hero: "vittoria-sale" } });
  startTurn(g);
  const me = g.players[0];
  assert.ok(usePower(g, me));
  assert.equal(me.gold, 5);
  assert.equal(me.life, 28);
  assert.ok(!usePower(g, me), "una volta per turno");
});

test("una partita intera tra computer finisce con otto piazzamenti diversi", () => {
  for (const difficulty of ["Facile", "Normale", "Difficile"]) {
    const g = createGame({ seed: 11, difficulty });
    while (!g.over) { startTurn(g); for (const p of alive(g)) aiTurn(g, p); playRound(g); }
    assert.deepEqual(g.players.map(p => p.place).sort(), [1, 2, 3, 4, 5, 6, 7, 8]);
    assert.ok(g.turn >= 6 && g.turn <= 30, `turni ${g.turn}`);
    for (const p of g.players) assert.ok(p.board.length <= rules.boardMax && p.hand.length <= rules.handMax);
  }
});

test("i fotogrammi del combattimento del giocatore si registrano solo per lui", () => {
  const g = createGame({ seed: 12, human: { name: "Io", hero: "ottavia" } });
  startTurn(g);
  for (const p of alive(g)) if (!p.human) aiTurn(g, p);
  const me = g.players[0];
  buy(g, me, 0); play(g, me, 0);
  const results = playRound(g, { record: 0 });
  const mine = results.find(r => r.a === 0 || r.b === 0);
  assert.ok(mine.frames.length >= 2);
  assert.ok(results.filter(r => r !== mine).every(r => r.frames.length === 0));
});

test("una partita salvata si riprende identica (anche la casualità)", async () => {
  const { saveGame, loadGame } = await import("../fiera.mjs");
  const g = createGame({ seed: 21, human: { name: "Io", hero: "ottavia" } });
  startTurn(g);
  const copy = loadGame(saveGame(g));
  assert.ok(copy);
  for (const x of [g, copy]) { for (const p of alive(x)) if (!p.human) aiTurn(x, p); playRound(x); startTurn(x); }
  assert.deepEqual(copy.players.map(p => [p.life, p.shop.map(u => u.id)]), g.players.map(p => [p.life, p.shop.map(u => u.id)]));
});

test("incantesimi del Banco: uno nello spazio a destra, si comprano, vanno in mano e si usano", async () => {
  const { fairSpells, buySpell, castSpell, canCast, handRoom } = await import("../fiera.mjs");
  assert.equal(Object.keys(fairSpells).length, 12);
  for (const sp of Object.values(fairSpells)) assert.ok(sp.img && existsSync(new URL(sp.img, root)), `illustrazione di ${sp.name}`);
  const g = createGame({ seed: 31, human: { name: "Io", hero: "ottavia" } });
  startTurn(g);
  const me = g.players[0];
  assert.ok(me.spellShop && fairSpells[me.spellShop.id].tier === 1, "un incantesimo del livello 1");
  // Moneta del Traghettatore: costa 1, dà 2 oboli
  me.spellShop = { uid: 900, id: 301 };
  me.gold = 1;
  assert.ok(buySpell(g, me));
  assert.equal(me.gold, 0);
  assert.equal(me.spellShop, null);
  assert.equal(me.spells.length, 1);
  assert.ok(castSpell(g, me, 0));
  assert.equal(me.gold, 2);
  assert.equal(me.spells.length, 0);
  // con bersaglio: Lucido da Ottoni +2/+1; senza creature non si può usare
  me.spells.push({ uid: 901, id: 302, uses: 1, usedTurn: 0 });
  assert.ok(!canCast(g, me, 0), "serve una creatura");
  me.board = [makeUnit(g, 213)];
  const { atk, hp } = me.board[0];
  assert.ok(!castSpell(g, me, 0), "senza bersaglio non parte");
  assert.ok(castSpell(g, me, 0, 0));
  assert.deepEqual([me.board[0].atk, me.board[0].hp], [atk + 2, hp + 1]);
  // Sguardo oltre il Velo: tre utilizzi, uno per turno, scopre creature di livello 2 o 3
  me.spells.push({ uid: 902, id: 306, uses: 3, usedTurn: 0 });
  assert.ok(castSpell(g, me, 0));
  assert.ok(me.discover.every(id => [2, 3].includes(fairCard(id).tier)));
  pickDiscover(g, me, 0);
  assert.equal(me.spells[0].uses, 2);
  assert.ok(!canCast(g, me, 0), "una volta per turno");
  startTurn(g);
  assert.ok(canCast(g, me, 0));
  // Calice della Fiera: cresce a ogni uso
  me.board = [makeUnit(g, 213)];
  const base = me.board[0].atk;
  me.spells = [{ uid: 903, id: 305, uses: 1, usedTurn: 0 }, { uid: 904, id: 305, uses: 1, usedTurn: 0 }];
  castSpell(g, me, 0); castSpell(g, me, 0);
  assert.equal(me.board[0].atk, base + 2 + 3);
  // gli incantesimi occupano posto in mano
  me.hand = []; me.spells = Array.from({ length: 10 }, (_, i) => ({ uid: 1000 + i, id: 301, uses: 1, usedTurn: 0 }));
  assert.ok(!handRoom(me));
  me.gold = 10;
  assert.ok(!buy(g, me, 0), "mano piena");
});

test("una partita salvata prima degli incantesimi si riprende", async () => {
  const { saveGame, loadGame } = await import("../fiera.mjs");
  const g = createGame({ seed: 41, human: { name: "Io", hero: "ottavia" } });
  startTurn(g);
  const old = JSON.parse(saveGame(g));
  for (const p of old.players) { delete p.spells; delete p.spellShop; delete p.chalices; }
  const copy = loadGame(JSON.stringify(old));
  assert.deepEqual(copy.players[0].spells, []);
  for (const p of alive(copy)) if (!p.human) aiTurn(copy, p);
  playRound(copy); startTurn(copy);
  assert.ok(copy.players[0].spellShop);
});
