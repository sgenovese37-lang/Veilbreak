import test from "node:test";
import assert from "node:assert/strict";
import { createGame, rules, secondLifeBonus } from "../game.mjs";

test("chi gioca per secondo parte con 2 punti vita in più", () => {
  const g = createGame(["Corte di Hollow", "Patto Neon"], () => 0.5);
  assert.equal(g.players[0].life, rules.maxLife);
  assert.equal(g.players[1].life, rules.maxLife + secondLifeBonus);
  assert.equal(g.players[1].maxLife, rules.maxLife + 2);
  const h = createGame(["Corte di Hollow", "Patto Neon"], () => 0.5, [], { first: 1 });
  assert.equal(h.players[0].life, rules.maxLife + 2);
  assert.equal(h.players[1].life, rules.maxLife);
  const d = createGame(["Corte di Hollow", "Patto Neon"], () => 0.5, [], { lives: [25, 18] });
  assert.equal(d.players[1].life, 18, "le vite scelte dalle modalità restano come sono");
});
