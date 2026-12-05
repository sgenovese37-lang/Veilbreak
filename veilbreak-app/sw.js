// Service worker: rende il gioco installabile e giocabile offline.
// Cambia VERSION quando pubblichi una nuova versione dei file.
const VERSION = "veilbreak-v49";
const SHELL = [
  "./voci.mjs", "./achievements.mjs", "./descent.mjs", "./scene.mjs", "./intro.mjs", "./advisor.mjs", "./assets/dorsi/velo.webp", "./assets/dorsi/velo-grande.webp", "./assets/dorsi/corte.webp", "./assets/dorsi/corte-grande.webp", "./assets/dorsi/neon.webp", "./assets/dorsi/neon-grande.webp", "./assets/dorsi/santi.webp", "./assets/dorsi/santi-grande.webp", "./assets/dorsi/sottocitta.webp", "./assets/dorsi/sottocitta-grande.webp", "./assets/dorsi/carnevale.webp", "./assets/dorsi/carnevale-grande.webp", "./assets/dorsi/sangue.webp", "./assets/dorsi/sangue-grande.webp", "./assets/dorsi/ossa.webp", "./assets/dorsi/ossa-grande.webp",
  "./icons.mjs", "./synth.mjs", "./sfx.mjs", "./embers.mjs", "./i18n.mjs", "./lingue/en.mjs", "./lingue/de.mjs", "./lingue/es.mjs", "./assets/fonts/cinzel-latin-600-normal.woff2", "./assets/fonts/cinzel-latin-700-normal.woff2", "./assets/fonts/cinzel-latin-900-normal.woff2", "./assets/fonts/cinzel-decorative-latin-900-normal.woff2", "./assets/fonts/cinzel-decorative-latin-700-normal.woff2", "./assets/sfondi/home-hollow.webp", "./assets/sfondi/home-neon.webp", "./assets/sfondi/home-saints.webp", "./assets/sfondi/home-undercity.webp", "./assets/sfondi/home-venice.webp", "./assets/originali-chatgpt/dorso-carte.webp", "./assets/eroi/carte/ada-vesper.webp", "./assets/eroi/carte/iona-volt.webp", "./assets/eroi/carte/elena-voss.webp", "./assets/eroi/carte/mara-sottorotaia.webp", "./assets/eroi/carte/orfeo-grimm.webp", "./assets/eroi/carte/dex-halogen.webp", "./assets/eroi/carte/ottavia.webp", "./assets/eroi/carte/nonna-ines.webp", "./assets/eroi/carte/dottore-della-peste.webp",
  "./", "./index.html", "./style.css", "./manifest.webmanifest",
  "./app.mjs", "./aggiornamenti.mjs", "./novita.json", "./avversario.mjs", "./backup.mjs", "./options.mjs", "./tribes.mjs", "./fasce.mjs", "./finestre.mjs", "./music.mjs", "./game.mjs", "./ai.mjs", "./cards.mjs", "./heroes.mjs", "./illustrations.mjs",
  "./fiera.mjs", "./fiera-dati.mjs", "./fiera-ia.mjs", "./fiera-ui.mjs", "./fiera-rango.mjs", "./assets/fiera/copertina-fiera.webp", "./assets/fiera/banco-fiera.webp", "./assets/fiera/sfondo-fiera-del-velo.webp", "./assets/fiera/simbolo-fiera.webp",
  "./tutorial.mjs", "./profile.mjs", "./missions.mjs", "./story.mjs", "./audio.mjs", "./decks.mjs",
  "./assets/icone/icona-180.png", "./assets/icone/icona-192.png", "./assets/icone/icona-512.png",
  "./assets/ornamenti/filigrana.webp", "./assets/ornamenti/divisore.webp", "./environments.mjs",
  "./assets/ambientazioni/hollow.webp", "./assets/ambientazioni/neon.webp", "./assets/ambientazioni/saints.webp", "./assets/ambientazioni/undercity.webp", "./assets/ambientazioni/venice.webp",
  "./assets/fonts/eb-garamond-latin-500-normal.woff", "./assets/fonts/eb-garamond-latin-600-normal.woff", "./assets/fonts/eb-garamond-latin-500-italic.woff",
  "./assets/ornamenti/dorso.webp", "./assets/eroi/ritratti/ada-vesper.webp", "./assets/eroi/ritratti/iona-volt.webp", "./assets/eroi/ritratti/elena-voss.webp", "./assets/eroi/ritratti/mara-sottorotaia.webp",
  "./assets/eroi/ritratti/orfeo-grimm.webp", "./assets/eroi/ritratti/dex-halogen.webp", "./assets/eroi/ritratti/ottavia.webp", "./assets/eroi/ritratti/nonna-ines.webp", "./assets/eroi/ritratti/dottore-della-peste.webp", "./assets/miniature/frammento-essenza.webp", "./assets/originali-chatgpt/frammento-essenza.webp",
  "./assets/eroi/hollow.webp", "./assets/eroi/neon.webp", "./assets/eroi/saints.webp", "./assets/eroi/undercity.webp", "./assets/eroi/venice.webp", "./assets/miniature/busta-venezia.webp", "./assets/buste/velo.webp", "./assets/buste/archivi.webp", "./assets/buste/reliquia.webp", "./assets/buste/hollow.webp", "./assets/buste/neon.webp", "./assets/buste/saints.webp", "./assets/buste/undercity.webp", "./assets/buste/venice.webp",
];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await cache.addAll(SHELL);
    try {
      const list = await (await fetch("./assets/miniature/elenco.json")).json();
      await cache.addAll(list.map(path => "./" + path));
    } catch { /* le miniature verranno salvate quando si aprono */ }
    // Fase 6: alla prima installazione parte subito; se c'è già una versione aperta, aspetta
    // che il giocatore tocchi «AGGIORNA ORA» nel popup (messaggio "aggiorna").
    if (!self.registration.active) await self.skipWaiting();
  })());
});

self.addEventListener("message", event => { if (event.data === "aggiorna") self.skipWaiting(); });

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== VERSION) await caches.delete(key);
    await self.clients.claim();
  })());
});

// Fase 6, contro i blocchi con la rete lenta:
// - immagini, caratteri e suoni: prima la copia salvata (istantanea), la rete solo se manca;
// - pagina e codice: la copia salvata della versione installata, così pagina e codice restano coerenti
//   finché non si tocca «AGGIORNA ORA»; se manca, la rete con un limite di 4 secondi.
const isAsset = url => /\.(webp|png|jpe?g|svg|woff2?|mp3|ogg|wav)$/i.test(url.pathname);
const timeout = (promise, ms) => Promise.race([promise, new Promise((_, no) => setTimeout(() => no(new Error("lenta")), ms))]);
self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin) return;
  // le novità della versione in arrivo si leggono sempre dalla rete
  if (url.pathname.endsWith("/novita.json") && url.search.includes("nuove")) return;
  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const saved = await cache.match(request, { ignoreSearch: true });
    if (saved) return saved;
    try {
      const response = await timeout(fetch(request), isAsset(url) ? 15000 : 4000);
      if (response.ok) cache.put(request, response.clone());
      return response;
    } catch {
      return (await cache.match(request, { ignoreSearch: true })) ?? Response.error();
    }
  })());
});
