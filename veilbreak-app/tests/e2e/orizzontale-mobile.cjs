// Fase 6 · telefono ruotato (iPhone 13 in orizzontale): menu con la barra delle sezioni in basso,
// nessuna pagina che scorre di lato, mano iniziale con il pulsante visibile, partita con Fine turno a portata di dito.
const { chromium, devices } = require('playwright');
const shots = (process.env.SHOTS ?? require('os').tmpdir()) + '/';
(async () => {
  const browser = await chromium.launch();
  // VIEW=1000x454 riproduce il telefono Android dell'utente ruotato
  const [vw, vh] = (process.env.VIEW ?? '').split('x').map(Number);
  const base = vw ? { ...devices['Pixel 7 landscape'], viewport: { width: vw, height: vh }, screen: { width: vw, height: vh } } : devices['iPhone 13 landscape'];
  const ctx = await browser.newContext({ ...base, locale: 'it-IT' });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('http://127.0.0.1:8000/veilbreak-app/');
  await page.waitForSelector('#boot', { state: 'detached' });
  const view = page.viewportSize();
  const sideways = async name => { const w = await page.evaluate(() => document.documentElement.scrollWidth); if (w > view.width + 2) console.log('ERRORE: scorre di lato', name, w); };
  const dock = await page.locator('nav.dock').boundingBox();
  // 0.1.69: la barra delle sezioni resta in basso anche in orizzontale
  const inBasso = dock.y + dock.height >= view.height - 1 && dock.width >= view.width * 0.95 && dock.height < view.height * 0.25;
  console.log('barra delle sezioni:', Math.round(dock.width), 'x', Math.round(dock.height), inBasso ? 'in basso' : 'ERRORE posizione');
  if (!inBasso) process.exitCode = 1;
  for (const id of ['#story-nav', '#quests-nav', '#decks', '#library', '#shop-nav', '#missions', '#match']) { await page.click(id); await page.waitForTimeout(300); await sideways(id); }
  // nei menu la pagina deve scorrere col dito (prima in orizzontale era bloccata e «Inizia partita» non si raggiungeva)
  await page.evaluate(() => scrollTo(0, 0));
  const start = await page.locator('text=Inizia partita').boundingBox();
  await page.mouse.move(view.width / 2, view.height / 2);
  for (let i = 0; i < 12 && (await page.locator('text=Inizia partita').boundingBox()).y > view.height - 60; i++) { await page.mouse.wheel(0, 400); await page.waitForTimeout(150); }
  const reach = await page.locator('text=Inizia partita').boundingBox();
  console.log('Inizia partita raggiungibile scorrendo:', reach.y + reach.height <= view.height && reach.y >= 0 ? 'sì' : `ERRORE (da ${Math.round(start.y)} a ${Math.round(reach.y)})`);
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
  // anteprima di una carta tenuta premuta: spiegazione a sinistra, carta a destra
  const card = await page.locator('.hand .hand-card').first().boundingBox();
  await page.mouse.move(card.x + card.width / 2, card.y + 10);
  await page.mouse.down(); await page.waitForTimeout(700);
  const face = await page.locator('.peek-card .peek-face').boundingBox().catch(() => null);
  const rules = await page.locator('.peek-card .peek-rules').boundingBox().catch(() => null);
  console.log('anteprima carta:', face && rules ? (face.x > rules.x && face.y + face.height <= view.height ? 'carta a destra, spiegazione a sinistra' : 'ERRORE disposizione') : 'ERRORE non aperta');
  await page.screenshot({ path: shots + 'or-anteprima.png' });
  await page.mouse.up();
  await page.screenshot({ path: shots + 'or-partita.png' });
  console.log('errori:', errors.length ? errors : 'nessuno');
  await browser.close();
})();
