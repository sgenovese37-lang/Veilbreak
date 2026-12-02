// Fase 6 · telefono ruotato (iPhone 13 in orizzontale): menu con la colonna delle sezioni a sinistra,
// nessuna pagina che scorre di lato, mano iniziale con il pulsante visibile, partita con Fine turno a portata di dito.
const { chromium, devices } = require('playwright');
const shots = (process.env.SHOTS ?? require('os').tmpdir()) + '/';
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['iPhone 13 landscape'], locale: 'it-IT' });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('http://127.0.0.1:8000/veilbreak-app/');
  await page.waitForSelector('#boot', { state: 'detached' });
  const view = page.viewportSize();
  const sideways = async name => { const w = await page.evaluate(() => document.documentElement.scrollWidth); if (w > view.width + 2) console.log('ERRORE: scorre di lato', name, w); };
  const dock = await page.locator('nav.dock').boundingBox();
  console.log('colonna delle sezioni:', Math.round(dock.width), 'x', Math.round(dock.height), dock.x === 0 && dock.height > view.height * 0.9 ? 'a sinistra' : 'ERRORE posizione');
  for (const id of ['#story-nav', '#quests-nav', '#decks', '#library', '#shop-nav', '#missions', '#match']) { await page.click(id); await page.waitForTimeout(300); await sideways(id); }
  await page.click('text=Inizia partita');
  await page.waitForSelector('text=Conferma mano');
  const ok = await page.locator('text=Conferma mano').boundingBox();
  console.log('Conferma mano visibile:', ok.y + ok.height <= view.height ? 'sì' : 'ERRORE');
  await page.screenshot({ path: shots + 'or-mano-iniziale.png' });
  await page.click('text=Conferma mano');
  await page.waitForSelector('.arena.my-turn .end-turn:not([disabled]), .result', { timeout: 40000 });
  await page.waitForTimeout(2600);
  const end = await page.locator('.end-turn').first().boundingBox();
  const life = await page.locator('.hero-strip.mine .life').boundingBox();
  console.log('Fine turno dentro lo schermo:', end.x + end.width <= view.width && end.y + end.height <= view.height ? 'sì' : 'ERRORE');
  console.log('vita del mio eroe visibile:', life.y + life.height <= view.height ? 'sì' : 'ERRORE');
  await sideways('partita');
  await page.screenshot({ path: shots + 'or-partita.png' });
  console.log('errori:', errors.length ? errors : 'nessuno');
  await browser.close();
})();
