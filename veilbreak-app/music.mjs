// Musica generata dal gioco con Web Audio, in stile horror/fantasy cinematografico: nessun file audio.
// Un tema per il menu e uno per ogni ambientazione. Niente onde quadre né arpeggi veloci: archi e cori
// sintetizzati lenti, campane e pianoforte lontani, vento, battiti, riverbero da cattedrale e dissonanze.
// Ogni tema è una funzione che, battuta per battuta, programma gli strumenti; le melodie variano a caso
// dentro la scala del tema. Si può disattivare a parte dai suoni.
import { audioContext, audioOutput } from "./audio.mjs";
import { hz, seeded, envelope, end, strings, vowels, choir, organ, piano, bell, cello, drone, noiseBuffer, noise, wind, riser, thump, heartbeat, tom, impulse, ostinato, warDrum, clank } from "./synth.mjs";

const key = "veilbreak-music";
let enabled = true;
try { enabled = localStorage.getItem(key) !== "off"; } catch { enabled = true; }
export const musicEnabled = () => enabled;

// ---------- Temi ----------
// Ogni tema: durata di una battuta in secondi, volume e la funzione che riempie la battuta.
const pick = (r, list) => list[Math.floor(r() * list.length)];

export const themes = {
  // Menu: «Il Velo» (fase 6, più cupo e ritmato). Re frigio. Ciclo di 16 battute:
  // 0-3 ostinato e bordone che crescono, 4-11 tamburi da guerra e il tema al violoncello,
  // 12-15 il tema sale al coro e agli archi con le campane. Il tema è sempre lo stesso: si ricorda.
  menu: {
    name: "Il Velo", bar: 4, volume: 1.2,
    chords: [[38, 50, 53, 57], [34, 50, 53, 58], [31, 50, 55, 58], [33, 49, 52, 57]],
    // Re Fa Mi Re | La Sib La Sol | Fa Mi Re Do# | Re  (durate in ottavi)
    hook: [[[50, 2], [53, 2], [52, 2], [50, 2]], [[57, 2], [58, 1], [57, 1], [55, 4]], [[53, 2], [52, 2], [50, 2], [49, 2]], [[50, 8]]],
    play(ctx, d, at, bar, s) {
      const L = this.bar, e = L / 8;   // ottavo
      const phase = bar % 16;
      const chord = this.chords[bar % 4];
      const root = chord[0];
      drone(ctx, d, root - 12, at, L * 1.1, { vol: 0.09 });
      // ostinato: radice, radice, ottava, radice, seconda bemolle, radice, quinta, radice
      const cell = [0, 0, 12, 0, 1, 0, 7, 0];
      const grow = Math.min(1, 0.45 + phase * 0.15);
      cell.forEach((iv, i) => ostinato(ctx, d, root + 12 + iv, at + i * e, { vol: (i % 2 ? 0.032 : 0.045) * grow, length: e * 0.9, bright: 500 + 500 * grow }));
      strings(ctx, d, chord.slice(1), at, L * 1.05, { vol: phase < 4 ? 0.015 : 0.024, cut: 700 });
      if (phase >= 4) {
        warDrum(ctx, d, at, 0.45);
        warDrum(ctx, d, at + 3 * e, 0.28);
        warDrum(ctx, d, at + 4 * e, 0.38);
        if (bar % 2 === 1) { warDrum(ctx, d, at + 6 * e, 0.25); warDrum(ctx, d, at + 7 * e, 0.3); }
        clank(ctx, d, at + 2 * e, 0.012); clank(ctx, d, at + 6 * e, 0.012);
        // il tema
        let t = 0;
        const lift = phase >= 12 ? 12 : 0;
        for (const [n, len] of this.hook[bar % 4]) {
          cello(ctx, d, n - 12 + lift, at + t * e, len * e * 1.1, { vol: 0.07 });
          if (lift) choir(ctx, d, [n + lift], at + t * e, len * e * 1.05, { vol: 0.03, vowel: "a" });
          t += len;
        }
      } else {
        heartbeat(ctx, d, at, 0.3);
        if (phase === 3) riser(ctx, d, at + L * 0.4, L * 0.6, 0.025);
      }
      if (phase >= 8) choir(ctx, d, chord.slice(1), at, L * 1.05, { vol: 0.028, vowel: "u" });
      if (phase >= 12 && bar % 2 === 0) bell(ctx, d, 62, at, { vol: 0.03, length: 6 });
      if (phase === 15) riser(ctx, d, at + L * 0.3, L * 0.7, 0.02);
      wind(ctx, d, at, L * 1.4, 0.012);
    },
  },
  // Corte di Hollow: lamento gotico in La minore. Basso che scende, organo, coro «u», campana a morto.
  hollow: {
    name: "Sala del Consiglio", bar: 5.6, volume: 1.3,
    chords: [[45, 57, 60, 64], [43, 55, 59, 64], [41, 57, 60, 65], [40, 56, 59, 64]],
    play(ctx, d, at, bar, s) {
      const L = this.bar;
      const chord = this.chords[bar % 4];
      organ(ctx, d, [chord[0] - 12, chord[0]], at, L, { vol: 0.03 });
      choir(ctx, d, chord.slice(1), at, L * 1.05, { vol: 0.04, vowel: "u" });
      bell(ctx, d, 45, at, { vol: bar % 4 === 0 ? 0.045 : 0.02, length: 8 });
      // frammenti di pianoforte che scendono, sempre diversi
      if (bar % 2 === 1) {
        let n = pick(s.r, [76, 77, 79, 81]);
        for (let i = 0; i < 4; i++) { piano(ctx, d, n, at + L * (0.15 + i * 0.2), { vol: 0.03, length: 3.5 }); n -= pick(s.r, [1, 2, 2, 3]); }
      }
      if (bar % 8 === 6) strings(ctx, d, [chord[1] + 12, chord[2] + 12], at, L * 2, { vol: 0.022, cut: 1400 });
      wind(ctx, d, at, L * 1.5, 0.012);
    },
  },
  // Patto Neon: noir elettrico in Do# minore. Battito cardiaco, bordone che si apre, eco di vetro.
  neon: {
    name: "Centrale delle Frequenze", bar: 3.6, volume: 1.25,
    chords: [[37, 49, 52, 56], [33, 49, 52, 57], [42, 49, 54, 57], [44, 48, 51, 56]],
    play(ctx, d, at, bar, s) {
      const L = this.bar;
      const chord = this.chords[bar % 4];
      heartbeat(ctx, d, at, 0.4);
      heartbeat(ctx, d, at + L / 2, 0.3);
      strings(ctx, d, chord.slice(1), at, L * 1.05, { vol: 0.028, cut: 500 + 500 * Math.abs(Math.sin(bar / 3)), attack: L * 0.2 });
      drone(ctx, d, chord[0] - 12, at, L * 1.05, { vol: 0.09 });
      // impulsi spettrali: note acute e scordate che si perdono nel riverbero
      const count = 1 + Math.floor(s.r() * 3);
      for (let i = 0; i < count; i++) piano(ctx, d, pick(s.r, [73, 76, 80, 81, 85, 86]), at + s.r() * L, { vol: 0.025, detune: (s.r() - 0.5) * 60, length: 2.5 });
      // ticchettio teso, quasi un orologio dentro i cavi
      for (let i = 0; i < 8; i++) noise(ctx, d, at + i * L / 8, 0.05, { type: "highpass", from: 6000, to: 6000, vol: i % 2 ? 0.006 : 0.011, attack: 0.003, release: 0.04 });
      if (bar % 4 === 0) thump(ctx, d, at, { vol: 0.35, from: 45, to: 30, length: 3 });
      if (bar % 8 === 7) riser(ctx, d, at + L * 0.3, L * 0.7, 0.02);
    },
  },
  // Senza Santi: liturgia profanata in Mi frigio. Coro dominante, cluster dissonanti, pedale d'organo.
  saints: {
    name: "Cappella dell’Aureola Spezzata", bar: 6.4, volume: 1.75,
    chords: [[40, 52, 55, 59], [41, 53, 57, 60], [40, 50, 53, 57], [40, 52, 53, 59]],
    play(ctx, d, at, bar, s) {
      const L = this.bar;
      const chord = this.chords[bar % 4];
      organ(ctx, d, [28, 40], at, L, { vol: 0.03 });
      choir(ctx, d, chord.slice(1), at, L * 1.1, { vol: 0.05, vowel: bar % 2 ? "o" : "a" });
      if (bar % 4 === 3) choir(ctx, d, [chord[2] + 12, chord[2] + 13], at + L * 0.3, L * 0.8, { vol: 0.025, vowel: "a" });
      if (s.r() < 0.6) bell(ctx, d, pick(s.r, [76, 77, 83]), at + s.r() * L * 0.6, { vol: 0.018, length: 6 });
      if (bar % 4 === 2) riser(ctx, d, at + L * 0.5, L * 0.5, 0.012);
      wind(ctx, d, at, L * 1.4, 0.014);
    },
  },
  // Sottocittà: gallerie in Si minore. Rombo sotterraneo, tamburi lenti, lamiere, gocce, violoncello col tritono.
  undercity: {
    name: "Deposito Sotto le Rotaie", bar: 4.4, volume: 1.25,
    chords: [[35, 47, 50, 54], [36, 48, 52, 55], [35, 47, 50, 54], [42, 46, 49, 54]],
    play(ctx, d, at, bar, s) {
      const L = this.bar;
      const chord = this.chords[bar % 4];
      drone(ctx, d, 23, at, L * 1.1, { vol: 0.12 });
      noise(ctx, d, at, L * 1.3, { from: 120, to: 180, q: 1, vol: 0.05 });
      strings(ctx, d, chord.slice(1), at, L * 1.05, { vol: 0.022, cut: 600 });
      tom(ctx, d, at, 0.35);
      tom(ctx, d, at + L * 0.375, 0.2);
      tom(ctx, d, at + L * 0.5, 0.28);
      if (bar % 4 === 0) [[47, 1.2], [48, 0.8], [47, 1], [41, 1.6]].reduce((t, [n, len]) => { cello(ctx, d, n, at + t, len, { vol: 0.05 }); return t + len; }, 0.2);
      if (bar % 2 === 1) noise(ctx, d, at + s.r() * L * 0.5, 1.6, { type: "bandpass", from: 500 + s.r() * 400, to: 1800, q: 18, vol: 0.02 });
      for (let i = 0; i < 2; i++) if (s.r() < 0.7) piano(ctx, d, pick(s.r, [86, 88, 91, 93]), at + s.r() * L, { vol: 0.02, length: 1.2 });
    },
  },
  // Fase 6 · Carnevale degli Annegati: «Teatro Allagato», un valzer cupo in Sol minore (3/4).
  // Basso sul primo tempo, accordo pizzicato sul secondo e terzo, carillon stonato con il tema, coro ogni 8 battute.
  venice: {
    name: "Teatro Allagato", bar: 2.4, volume: 1.25,
    chords: [[43, 55, 58, 62], [36, 55, 60, 63], [38, 54, 57, 62], [43, 55, 58, 62], [39, 55, 58, 63], [36, 55, 60, 63], [38, 54, 57, 60], [43, 55, 58, 62]],
    // il tema del valzer: tre note per battuta (0 = pausa)
    tune: [[74, 73, 74], [75, 74, 72], [74, 70, 69], [67, 0, 0], [70, 72, 74], [75, 79, 75], [74, 72, 69], [67, 0, 0]],
    play(ctx, d, at, bar, s) {
      const L = this.bar, e = L / 3;
      const i = bar % 8;
      const chord = this.chords[i];
      cello(ctx, d, chord[0], at, e * 1.3, { vol: 0.07 });
      for (const beat of [1, 2]) for (const n of chord.slice(1)) ostinato(ctx, d, n, at + beat * e, { vol: 0.013, length: e * 0.7, bright: 1400 });
      drone(ctx, d, chord[0] - 12, at, L * 1.05, { vol: 0.05 });
      const phrase = Math.floor(bar / 8) % 2;   // la seconda volta il tema sale di un'ottava, più spettrale
      this.tune[i].forEach((n, k) => { if (n) piano(ctx, d, n + phrase * 12, at + k * e, { vol: 0.04, detune: (s.r() - 0.5) * 25, length: 2.2 }); });
      if (i === 0) bell(ctx, d, 55, at, { vol: 0.03, length: 7 });
      if (bar % 16 >= 8) choir(ctx, d, chord.slice(1), at, L * 1.05, { vol: 0.025, vowel: "u" });
      if (i === 7) riser(ctx, d, at + L * 0.4, L * 0.6, 0.015);
      if (bar % 2) noise(ctx, d, at, L * 1.2, { type: "lowpass", from: 260, to: 420, q: 2, vol: 0.02 });   // acqua che sciaborda
    },
  },
};

// Fase 6: anche i temi del tavolo hanno un battito: ostinato grave degli archi sulla radice dell'accordo
// e tamburi da guerra che entrano dopo le prime battute. Più cupi e più coinvolgenti, stesso carattere.
const pulseCells = { hollow: [0, 0, 7, 0, 0, 0, 8, 7], neon: [0, 12, 0, 0, 1, 0, 12, 0], saints: [0, 0, 0, 1, 0, 0, 0, 1], undercity: [0, 0, 6, 0, 0, 0, 6, 5] };
for (const [name, cell] of Object.entries(pulseCells)) {
  const theme = themes[name];
  const base = theme.play;
  theme.play = function (ctx, d, at, bar, s) {
    base.call(this, ctx, d, at, bar, s);
    const L = this.bar, e = L / 8;
    const root = this.chords[bar % 4][0];
    const grow = Math.min(1, 0.4 + (bar % 16) * 0.12);
    cell.forEach((iv, i) => ostinato(ctx, d, root + 12 + iv, at + i * e, { vol: (i % 2 ? 0.022 : 0.032) * grow, length: Math.min(0.5, e * 0.85), bright: 450 + 400 * grow }));
    if (bar % 16 >= 4) {
      warDrum(ctx, d, at, 0.32);
      warDrum(ctx, d, at + 4 * e, 0.24);
      if (bar % 4 === 3) { warDrum(ctx, d, at + 6 * e, 0.2); warDrum(ctx, d, at + 7 * e, 0.26); }
    }
  };
}

// ---------- Mixer: riverbero da cattedrale e compressore ----------
function mixer(ctx, out, volume) {
  const bus = ctx.createGain();
  const dry = ctx.createGain(); dry.gain.value = 0.55;
  const verb = ctx.createConvolver(); verb.buffer = impulse(ctx);
  const wet = ctx.createGain(); wet.gain.value = 0.9;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -20; comp.ratio.value = 3; comp.attack.value = 0.05; comp.release.value = 0.4;
  const master = ctx.createGain(); master.gain.value = volume;
  bus.connect(dry).connect(comp);
  bus.connect(verb).connect(wet).connect(comp);
  comp.connect(master).connect(out);
  // strato dell'umore: passa dallo stesso riverbero, con un volume a parte per le dissolvenze
  const layer = ctx.createGain(); layer.gain.value = mood === "calm" ? 0.0001 : 1;
  layer.connect(bus);
  return { bus, layerBus: layer, layer, master, nodes: [bus, dry, verb, wet, comp, master, layer] };
}

// Musica che segue la partita (0.1.71). Sopra il tema dell'ambientazione si aggiunge uno strato:
// «calm» niente; «tension» (vita bassa di uno dei due eroi) battito più fitto, bordone grave, archi tesi;
// «finale» (un colpo può chiudere la partita) tamburi da guerra, coro e salite. Il tema resta lo stesso,
// cambia solo quanto è teso, a ogni nuova battuta.
export const moods = ["calm", "tension", "finale"];
let mood = "calm";
export const musicMood = () => mood;
export function setMusicMood(next) {
  if (!moods.includes(next) || next === mood) return;
  mood = next;
  if (current?.timer) {   // il cambio si sente subito: si riprogramma dalla prossima battuta
    const { ctx } = current;
    try {
      const g = current.mix.layer.gain;
      g.cancelScheduledValues(ctx.currentTime);
      g.setValueAtTime(Math.max(g.value, 0.0001), ctx.currentTime);
      g.linearRampToValueAtTime(next === "calm" ? 0.0001 : 1, ctx.currentTime + 1.2);
    } catch { /* audio non disponibile */ }
  }
}

function moodLayer(ctx, d, at, bar, theme, level) {
  if (level === "calm" || !theme.chords) return;
  const L = theme.bar;
  const chord = theme.chords[bar % theme.chords.length];
  const root = chord[0];
  // battito: due colpi a battuta in tensione, quattro nel finale
  const beats = level === "finale" ? 4 : 2;
  for (let i = 0; i < beats; i++) heartbeat(ctx, d, at + i * L / beats, level === "finale" ? 0.32 : 0.26);
  drone(ctx, d, root - 12, at, L * 1.05, { vol: level === "finale" ? 0.07 : 0.05 });
  // archi tesi: la seconda minore sopra la radice, sempre un po' stonata rispetto all'accordo
  strings(ctx, d, [root + 13, root + 24], at, L * 1.05, { vol: level === "finale" ? 0.02 : 0.014, cut: 1200, attack: L * 0.5 });
  if (level === "finale") {
    warDrum(ctx, d, at, 0.42);
    warDrum(ctx, d, at + L * 0.5, 0.32);
    warDrum(ctx, d, at + L * 0.75, 0.26);
    choir(ctx, d, chord.slice(1).map(n => n + 12), at, L * 1.05, { vol: 0.03, vowel: "a" });
    if (bar % 2 === 1) riser(ctx, d, at + L * 0.4, L * 0.6, 0.022);
  } else if (bar % 4 === 3) riser(ctx, d, at + L * 0.5, L * 0.5, 0.014);
}

// Programma le battute fino al tempo «until».
function scheduleUntil(state, until) {
  const theme = themes[state.name];
  while (state.nextAt < until) {
    theme.play(state.ctx, state.mix.bus, state.nextAt, state.bar, state);
    if (state.name !== "menu") moodLayer(state.ctx, state.mix.layerBus, state.nextAt, state.bar, theme, state.mood ?? mood);
    state.bar++;
    state.nextAt += theme.bar;
  }
}

function startState(ctx, out, name, at, seed) {
  const theme = themes[name];
  const mix = mixer(ctx, out, theme.volume);
  const r = seeded(seed);
  return { name, ctx, mix, r, bar: 0, nextAt: at, motif: [74, 77, 76, 73] };
}

let current = null;

// Avvia il tema richiesto (menu, hollow, neon, saints, undercity). Se suona già, non riparte.
export function playMusic(name) {
  if (!themes[name]) name = "menu";
  if (current?.name === name) return;
  stopMusic();
  mood = "calm";
  if (!enabled) return;
  try {
    const ctx = audioContext();
    const out = audioOutput();
    if (!ctx || !out) return;
    const state = startState(ctx, out, name, ctx.currentTime + 0.1, Date.now() % 100000);
    const m = state.mix.master.gain;
    const v = themes[name].volume;
    m.setValueAtTime(0.0001, ctx.currentTime);
    m.exponentialRampToValueAtTime(v, ctx.currentTime + 3);
    state.timer = setInterval(() => {
      if (document.hidden) return;   // app in secondo piano: niente note da programmare
      if (state.nextAt < ctx.currentTime - 2) state.nextAt = ctx.currentTime + 0.1;   // dopo una pausa del telefono
      scheduleUntil(state, ctx.currentTime + 1.5);
    }, 250);
    scheduleUntil(state, ctx.currentTime + 1.5);
    current = state;
  } catch { current = null; }
}

export function stopMusic() {
  if (!current) return;
  const { mix, timer, ctx } = current;
  clearInterval(timer);
  current = null;
  try {
    const g = mix.master.gain;
    g.cancelScheduledValues(ctx.currentTime);
    g.setValueAtTime(Math.max(g.value, 0.0001), ctx.currentTime);
    g.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.5);
    setTimeout(() => { for (const n of mix.nodes) { try { n.disconnect(); } catch { /* già scollegato */ } } }, 1800);
  } catch { /* audio non disponibile */ }
}

export function setMusic(on, name) {
  enabled = on;
  try { localStorage.setItem(key, on ? "on" : "off"); } catch { /* solo per questa sessione */ }
  if (!on) stopMusic(); else if (name) playMusic(name);
}

// Registra un tema in un AudioBuffer (per ascoltarlo fuori dal gioco: tools/registra_musica.cjs).
export async function renderTheme(name, seconds = 40, sampleRate = 44100, level = "calm") {
  const ctx = new OfflineAudioContext(2, Math.floor(seconds * sampleRate), sampleRate);
  const state = startState(ctx, ctx.destination, name, 0.05, 12345);
  state.mood = level;
  state.mix.layer.gain.value = level === "calm" ? 0.0001 : 1;
  scheduleUntil(state, seconds - 1);
  const g = state.mix.master.gain;
  g.setValueAtTime(themes[name].volume, seconds - 3);
  g.linearRampToValueAtTime(0.0001, seconds - 0.2);
  return ctx.startRendering();
}
