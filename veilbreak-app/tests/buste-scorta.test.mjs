import { test } from "node:test";
import assert from "node:assert/strict";
import { buyOffer, openPack, packStock, totalPacks } from "../profile.mjs";
import { cards } from "../cards.mjs";

const fresh = () => ({ version: 1, shards: 1000, packs: 0, extra: {}, titles: [], history: [], stats: { played: 0, won: 0 }, rewardsSeen: {} });

test("0.1.55: le buste comprate restano chiuse nella scorta, anche le speciali", () => {
  const p = fresh();
  assert.deepEqual(buyOffer("venezia", Math.random, p), { stored: 1, offer: "venezia" });
  assert.equal(p.shards, 870);
  assert.equal(p.packStock.venezia, 1);
  buyOffer("busta", Math.random, p);
  assert.deepEqual(packStock(p), [{ id: "busta", count: 1 }, { id: "venezia", count: 1 }]);
  assert.equal(totalPacks(p), 2);
});

test("0.1.55: si apre la busta scelta, con le carte del suo set", () => {
  const p = fresh();
  buyOffer("venezia", Math.random, p);
  const got = openPack(Math.random, p, "venezia");
  assert.equal(got.length, 5);
  assert.ok(got.every(r => cards.find(c => c.id === r.id).set === 3));
  assert.equal(totalPacks(p), 0);
  assert.equal(openPack(Math.random, p, "venezia"), null, "niente buste rimaste");
});
