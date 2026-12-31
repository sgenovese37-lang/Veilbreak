// Fase 6 · avversario che si adatta (il «matchmaking» del gioco offline).
// Ogni livello ha una forza che si muove dentro la sua fascia: se vinci sale, se perdi scende,
// di più quando la partita è stata a senso unico. Così le partite restano combattute (vicino al 50%).
import { levelSkill, skillRange } from "./ai.mjs";

const key = "veilbreak-avversario";
const read = store => { try { return JSON.parse(store.getItem(key) ?? "{}") ?? {}; } catch { return {}; } };

export function opponentSkill(level, store = globalThis.localStorage) {
  const saved = store ? read(store)[level] : undefined;
  const [lo, hi] = skillRange[level] ?? [0.35, 0.85];
  return typeof saved === "number" ? Math.min(hi, Math.max(lo, saved)) : levelSkill[level] ?? 0.55;
}

// myLife / enemyLife: vite a fine partita. Torna la nuova forza.
export function adaptOpponent(level, won, myLife, enemyLife, store = globalThis.localStorage) {
  const [lo, hi] = skillRange[level] ?? [0.35, 0.85];
  let step = 0.07;
  if (won && myLife >= 15) step += 0.05;          // vittoria facile: avversario più forte
  if (!won && enemyLife >= 15) step += 0.05;      // sconfitta netta: avversario più morbido
  const next = Math.round(Math.min(hi, Math.max(lo, opponentSkill(level, store) + (won ? step : -step))) * 100) / 100;
  if (store) {
    const all = read(store);
    all[level] = next;
    try { store.setItem(key, JSON.stringify(all)); } catch { /* solo per ora */ }
  }
  return next;
}

// 0..100 dentro la fascia del livello, per mostrarlo al giocatore
export function opponentPercent(level, store = globalThis.localStorage) {
  const [lo, hi] = skillRange[level] ?? [0.35, 0.85];
  return Math.round((opponentSkill(level, store) - lo) / (hi - lo) * 100);
}
