import { test } from "node:test";
import assert from "node:assert/strict";
import { buildOf, checkApkUpdate } from "../aggiornamenti.mjs";

const json = data => ({ ok: true, json: async () => data });

test("aggiornamento APK: si propone solo se su GitHub c'è un numero più alto", async () => {
  assert.equal(buildOf("VEILBREAK 0.1.42"), 42);
  assert.equal(buildOf("APK di prova"), 0);
  const fetcher = (latest, assets = [{ name: "VEILBREAK.apk" }]) => async url =>
    url === "./versione.json" ? json({ version: "0.1.40" }) : json({ name: `VEILBREAK 0.1.${latest}`, assets });
  assert.equal((await checkApkUpdate(fetcher(41))).version, "0.1.41");
  assert.equal(await checkApkUpdate(fetcher(40)), null);
  assert.equal(await checkApkUpdate(fetcher(39)), null);
  assert.equal(await checkApkUpdate(fetcher(41, [])), null, "release senza APK (in compilazione)");
  assert.equal(await checkApkUpdate(async () => { throw new Error("offline"); }), null);
});


import { opponentSkill, adaptOpponent } from "../avversario.mjs";
import { skillRange } from "../ai.mjs";
import { createGame, mulligan, endTurn, comeback } from "../game.mjs";

const memory = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };

test("avversario adattivo: sale se vinci, scende se perdi, resta nella fascia del livello", () => {
  const store = memory();
  const start = opponentSkill("Normale", store);
  assert.ok(adaptOpponent("Normale", true, 20, 0, store) > start, "vittoria facile: più forte");
  for (let i = 0; i < 30; i++) adaptOpponent("Normale", true, 20, 0, store);
  assert.equal(opponentSkill("Normale", store), skillRange.Normale[1]);
  for (let i = 0; i < 30; i++) adaptOpponent("Normale", false, 0, 20, store);
  assert.equal(opponentSkill("Normale", store), skillRange.Normale[0]);
  assert.equal(opponentSkill("Difficile", store), 1, "gli altri livelli non cambiano");
});

test("Soccorso del Velo: chi è molto indietro sul tavolo pesca una carta in più", () => {
  const seeded = seed => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const g = createGame(["Corte di Hollow", "Patto Neon"], seeded(3), [], { first: 0 });
  mulligan(g, []); mulligan(g, []);
  for (let i = 0; i < 6; i++) endTurn(g);          // tre turni a testa
  const unit = uid => ({ uid, card: 49, damage: 0, weakened: 0, powerAttack: 0, guard: [0, 0], entered: 0, attacked: false, silenced: false, borrowed: null });
  g.players[1].board.push(unit(801), unit(802), unit(803));
  const hand = g.players[0].hand.length;
  endTurn(g); endTurn(g);                          // tocca di nuovo al giocatore 0
  assert.ok(comeback.on);
  assert.equal(g.players[0].rescues, 1);
  assert.equal(g.players[0].hand.length, Math.min(10, hand + 2), "pescata normale + soccorso");
});

import { changesFromNotes, unseenEntries } from "../aggiornamenti.mjs";
import { readFileSync } from "node:fs";

test("novità: dalle note della release solo le versioni non ancora installate", () => {
  const body = "### c · Terza\n- uno\n- due\n### b · Seconda\n- tre\n### a · Prima\n- quattro\n\nCompilato da …";
  assert.deepEqual(changesFromNotes(body, "b"), ["uno", "due"]);
  assert.deepEqual(changesFromNotes(body, "a"), ["uno", "due", "tre"]);
  assert.deepEqual(changesFromNotes(body, null), ["uno", "due", "tre", "quattro"]);
});

test("novità dopo l'aggiornamento: niente alla prima installazione, poi solo le nuove", () => {
  const list = [{ id: "c" }, { id: "b" }, { id: "a" }];
  assert.deepEqual(unseenEntries(list, null), []);
  assert.deepEqual(unseenEntries(list, "c"), []);
  assert.deepEqual(unseenEntries(list, "a").map(e => e.id), ["c", "b"]);
  const novita = JSON.parse(readFileSync(new URL("../novita.json", import.meta.url)));
  assert.ok(novita.every(e => e.id && e.titolo && e.voci.length), "ogni versione ha id, titolo e voci");
  assert.equal(new Set(novita.map(e => e.id)).size, novita.length, "id tutti diversi");
});

test("service worker: nessun file ripetuto e tutti esistono (un doppione blocca l'installazione)", async () => {
  const { readFileSync, existsSync } = await import("node:fs");
  const root = new URL("../", import.meta.url);
  const sw = readFileSync(new URL("sw.js", root), "utf8");
  const shell = sw.slice(sw.indexOf("const SHELL"), sw.indexOf("];")).match(/"\.\/[^"]*"/g).map(x => x.slice(1, -1));
  assert.equal(new Set(shell).size, shell.length, "file ripetuti nella cache");
  for (const f of shell) if (f !== "./") assert.ok(existsSync(new URL(f, root)), f);
});

test("buste: al massimo una Leggendaria, in media una ogni ~15 buste, mai più di 25 buste di fila senza", async () => {
  const { openPack, loadProfile } = await import("../profile.mjs");
  const { cards } = await import("../cards.mjs");
  const legend = new Set(cards.filter(c => c.rarity === "Legendary").map(c => c.id));
  const p = loadProfile();
  let seed = 77; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  let withLegend = 0, longest = 0, dry = 0;
  const N = 3000;
  for (let i = 0; i < N; i++) {
    p.packs = 1;
    const got = openPack(rnd, p).filter(r => legend.has(r.id)).length;
    assert.ok(got <= 1, "mai due Leggendarie nella stessa busta");
    if (got) { withLegend++; dry = 0; } else longest = Math.max(longest, ++dry);
  }
  const every = N / withLegend;
  assert.ok(every > 12 && every < 17, `una Leggendaria ogni ${every.toFixed(1)} buste`);
  assert.ok(longest < 25, `buste di fila senza: ${longest}`);
});
