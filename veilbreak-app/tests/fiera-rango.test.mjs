// Rango della Fiera: Fama per piazzamento, pavimento del rango, premi una volta sola.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ranks, fameFor, rankIndex, rankProgress, applyFame } from "../fiera-rango.mjs";

test("Fama: sale dal 1° al 4° posto, scende dal 5°; la difficoltà conta solo per le vittorie", () => {
  assert.ok(fameFor(1) > fameFor(2) && fameFor(4) > 0 && fameFor(5) < 0);
  assert.equal(fameFor(1, "Difficile"), 120);
  assert.equal(fameFor(1, "Facile"), 40);
  assert.equal(fameFor(8, "Difficile"), fameFor(8, "Normale"));
});

test("ranghi in ordine e barra di avanzamento", () => {
  for (let i = 1; i < ranks.length; i++) assert.ok(ranks[i].from > ranks[i - 1].from);
  assert.equal(rankIndex(0), 0);
  assert.equal(rankIndex(150), 1);
  const pr = rankProgress(275);
  assert.equal(pr.now.name, "Ambulante"); assert.equal(pr.need, 125);
  assert.equal(rankProgress(99999).next, null);
});

test("promozione con premio una volta sola, e non si scende sotto il rango raggiunto", () => {
  let r = applyFame({ fame: 120, topRank: 0 }, 1, "Normale");
  assert.equal(r.after, 200); assert.ok(r.promoted); assert.equal(r.reward, ranks[1].reward);
  r = applyFame(r.record, 8, "Normale");
  assert.equal(r.after, 175);
  r = applyFame({ ...r.record, fame: 155 }, 8, "Normale");
  assert.equal(r.after, 150, "pavimento di Ambulante");
  r = applyFame({ fame: 140, topRank: 1 }, 2, "Normale");
  assert.equal(r.reward, 0, "il premio di un rango già raggiunto non si ripete");
});
