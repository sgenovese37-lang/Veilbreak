// Simula partite della Fiera del Velo tra otto computer: durata, piazzamenti per potere ed effetto dei tipi.
// Uso: node tools/simula_fiera.mjs [partite] [difficoltà]
import { createGame, startTurn, playRound, alive, standings } from "../fiera.mjs";
import { aiTurn } from "../fiera-ia.mjs";
const N = Number(process.argv[2] ?? 300), diff = process.argv[3] ?? "Normale";
const byHero = {}, byPersona = {}, byTribe = {}, turns = [];
let golden = 0;
const t0 = Date.now();
for (let s = 1; s <= N; s++) {
  const g = createGame({ seed: s * 7919, difficulty: diff });
  while (!g.over) { startTurn(g); for (const p of alive(g)) aiTurn(g, p); playRound(g); }
  turns.push(g.turn);
  for (const p of g.players) {
    const add = (t, k) => { t[k] ??= { n: 0, place: 0, wins: 0, top4: 0 }; t[k].n++; t[k].place += p.place; if (p.place === 1) t[k].wins++; if (p.place <= 4) t[k].top4++; };
    add(byHero, p.hero); add(byPersona, p.persona);
    const counts = {}; for (const u of p.board) if (u.tribe) counts[u.tribe] = (counts[u.tribe] ?? 0) + 1;
    const main = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    if (main && main[1] >= 3) add(byTribe, main[0]);
    golden += p.triples ?? 0;
  }
}
const fmt = t => Object.entries(t).map(([k, v]) => `${k.padEnd(26)} n=${String(v.n).padStart(4)} posto medio ${(v.place / v.n).toFixed(2)}  vittorie ${(v.wins / v.n * 100).toFixed(1)}%  primi4 ${(v.top4 / v.n * 100).toFixed(0)}%`).sort().join("\n");
console.log(`${N} partite (${diff}) in ${Date.now() - t0} ms · turni medi ${(turns.reduce((a, b) => a + b, 0) / N).toFixed(1)} (min ${Math.min(...turns)}, max ${Math.max(...turns)}) · Ascese per partita ${(golden / N).toFixed(1)}`);
console.log("\nPOTERI\n" + fmt(byHero) + "\n\nCARATTERI\n" + fmt(byPersona) + "\n\nTIPO PRINCIPALE (3+ creature)\n" + fmt(byTribe));
