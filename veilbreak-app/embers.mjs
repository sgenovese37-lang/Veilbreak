// Braci e cenere che salgono dietro i menu. Leggero: poche particelle, si ferma durante la partita,
// con l'app in secondo piano e se il telefono chiede meno animazioni.
export function startEmbers(canvas) {
  if (!canvas?.getContext) return;
  const ctx = canvas.getContext("2d");
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  let w = 0, h = 0, dpr = 1, last = 0;
  const parts = [];
  const resize = () => {
    dpr = 1;   // le braci sono sfumate: a piena risoluzione costerebbero fino a 7 volte di più senza differenze visibili
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  const spawn = (anywhere) => ({
    x: Math.random() * w,
    y: anywhere ? Math.random() * h : h + 10,
    r: 0.6 + Math.random() * 1.8,
    vy: 12 + Math.random() * 30,
    vx: -6 + Math.random() * 12,
    wob: Math.random() * Math.PI * 2,
    life: 0.5 + Math.random() * 0.5,
    hue: Math.random() < 0.18 ? 280 : 18 + Math.random() * 22,   // qualche scintilla viola del Velo
  });
  resize();
  window.addEventListener("resize", resize);
  const count = reduce ? 0 : Math.min(36, Math.round(w * h / 11000));
  for (let i = 0; i < count; i++) parts.push(spawn(true));
  // Ottimizzazione batteria: ogni brace è un piccolo disegno preparato una volta sola (prima si ricreava
  // la sfumatura di ogni brace a ogni immagine) e le braci si ridisegnano 24 volte al secondo.
  const sprites = new Map();
  const sprite = hue => {
    const key = Math.round(hue / 6) * 6;
    if (sprites.has(key)) return sprites.get(key);
    const size = 32, c = document.createElement("canvas");
    c.width = c.height = size;
    const x = c.getContext("2d"), g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, `hsla(${key}, 100%, 70%, 0.9)`);
    g.addColorStop(0.35, `hsla(${key}, 100%, 50%, 0.35)`);
    g.addColorStop(1, "hsla(0, 0%, 0%, 0)");
    x.fillStyle = g; x.fillRect(0, 0, size, size);
    sprites.set(key, c);
    return c;
  };
  const frame = time => {
    const asleep = document.hidden || document.body.classList.contains("in-match") || document.body.classList.contains("energy-save") || !parts.length;
    // in partita, in risparmio energetico o con l'app nascosta: si controlla solo due volte al secondo
    if (asleep) { setTimeout(() => requestAnimationFrame(frame), 500); last = 0; return; }
    requestAnimationFrame(frame);
    if (last && time - last < 41) return;
    const dt = Math.min(0.08, (time - last) / 1000 || 0);
    last = time;
    // dopo la partita la tela torna visibile: rimisurarla se la sua misura è cambiata
    if (canvas.clientWidth !== w || canvas.clientHeight !== h) resize();
    if (!w || !h) return;
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = "lighter";
    for (const p of parts) {
      p.wob += dt * 1.3;
      p.y -= p.vy * dt;
      p.x += (p.vx + Math.sin(p.wob) * 10) * dt;
      if (p.y < -10) { Object.assign(p, spawn(false)); p.img = null; }
      const fade = Math.max(0, Math.min(1, p.y / (h * 0.35))) * p.life;
      if (p.x > w + 20 || p.x < -20) p.x = Math.random() * w;
      if (fade <= 0.02) continue;
      const r = p.r * 4;
      ctx.globalAlpha = fade;
      ctx.drawImage(p.img ??= sprite(p.hue), p.x - r, p.y - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
  };
  requestAnimationFrame(frame);
}
