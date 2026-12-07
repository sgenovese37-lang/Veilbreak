// La Fiera del Velo su telefono: ingresso, scelta del campione, Banco (compra, gioca, vendi, rinnova, trascina, incantesimi),
// combattimento animato, partita salvata e ripresa, classifica finale con le Schegge.
const { chromium, devices } = require('playwright');
const assert = require('assert');
const shots = (process.env.SHOTS ?? require('os').tmpdir()) + '/';
(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ ...devices['iPhone 13'], locale: 'it-IT' })).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('http://127.0.0.1:8000/veilbreak-app/');
  await page.evaluate(() => localStorage.setItem('veilbreak-fiera-anomalia-prova', 'nessuna'));   // regole di base: Banco e oboli come sempre
  await page.waitForSelector('#boot', { state: 'detached' });
  await page.click('.mode-tile.fiera');
  await page.click('.mode-intro >> text=Ho capito');
  assert.ok(await page.locator('.fair-cover').isVisible(), 'ingresso della Fiera');
  await page.click('.fair-levels >> text=Difficile');
  await page.click('text=Entra nella Fiera');
  assert.equal(await page.locator('.fair-hero').count(), 2, 'due campioni tra cui scegliere');
  await page.click('.fair-hero >> nth=1');
  assert.equal(await page.locator('.fair-board-list li').count(), 8, 'otto campioni in classifica');
  assert.equal(await page.locator('.fair-bank .fair-unit').count(), 3, 'tre creature al Banco al livello 1');
  assert.match(await page.locator('.fair-coins').innerText(), /3\/3/);
  // compra e gioca
  await page.click('.fair-bank .fair-unit >> nth=0');
  await page.click('.fair-preview >> text=Compra');
  assert.equal(await page.locator('.fair-hand .fair-unit').count(), 1, 'la creatura comprata è in mano');
  await page.click('.fair-hand .fair-unit >> nth=0');
  await page.click('.fair-preview >> text=Gioca');
  assert.equal(await page.locator('.fair-board .fair-unit').count(), 1, 'la creatura è nel campo');
  await page.screenshot({ path: shots + 'fiera-banco.png' });
  // dettagli della creatura
  await page.click('.fair-board .fair-unit >> nth=0');
  await page.click('.fair-preview >> text=Dettagli');
  await page.locator('.fair-details .card-face img').waitFor({ state: 'visible', timeout: 5000 });
  await page.click('.fair-modal >> text=Chiudi');
  await page.click('.fpv-close');
  assert.equal(await page.locator('.fair-preview').count(), 0, 'anteprima chiusa');
  // combattimento
  await page.click('.fair-go');
  await page.waitForSelector('.fair-fight');
  await page.click('.fair-skip').catch(() => {});
  await page.waitForSelector('.fair-fight > .primary', { timeout: 20000 });
  const banner = await page.locator('.fair-banner strong').innerText();
  assert.ok(/Vittoria|Sconfitta|Pareggio/.test(banner), 'esito del combattimento');
  await page.screenshot({ path: shots + 'fiera-esito.png' });
  await page.click('.fair-fight > .primary');
  assert.match(await page.locator('.fair-turn').innerText(), /2/, 'secondo turno');
  const coins2 = Number((await page.locator('.fair-coins').innerText()).split('/')[0]);
  assert.match(await page.locator('.fair-coins').innerText(), /\/4$/, 'quattro oboli al secondo turno');
  // vendi e rinnova
  await page.click('.fair-board .fair-unit >> nth=0');
  const gain = Number((await page.locator('.fair-preview button:has-text("Vendi")').innerText()).match(/(\d+) obol/)[1]);   // 1 (2 per il Ladruncolo)
  await page.click('.fair-preview button:has-text("Vendi")');
  assert.match(await page.locator('.fair-coins').innerText(), new RegExp(`${coins2 + gain}/4`), 'vendere rende oboli');
  const refresh = Number(await page.locator('.fair-plaque:has-text("Rinnova") .fp-gem').innerText());
  await page.click('.fair-plaque:has-text("Rinnova")');
  const coins3 = coins2 + gain - refresh;
  assert.match(await page.locator('.fair-coins').innerText(), new RegExp(`${coins3}/4`), 'rinnovare costa 1 obolo');
  // trascinare: dal Banco al campo compra e gioca in un solo gesto
  const drag = async (from, to) => {
    const a = await page.locator(from).boundingBox(), b = await page.locator(to).boundingBox();
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 }); await page.mouse.up();
  };
  await drag('.fair-bank .fair-unit >> nth=0', '.fair-board .fair-row');
  assert.equal(await page.locator('.fair-board .fair-unit').count(), 1, 'trascinata dal Banco al campo');
  assert.match(await page.locator('.fair-coins').innerText(), new RegExp(`${coins3 - 3}/4`), 'comprata trascinando');
  // incantesimo: Moneta del Traghettatore comprata e usata (+2 oboli)
  await page.evaluate(async () => { const m = await import('./fiera-ui.mjs'); const g = m.fairDebug.game(); g.players[0].gold += 1; g.players[0].spellShop = { uid: 99999, id: 301 }; m.fairDebug.showShop(); });
  await page.click('.fair-spell[data-zone="spellshop"]');
  assert.match(await page.locator('.fair-preview').innerText(), /Moneta del Traghettatore/);
  await page.click('.fair-preview >> text=Compra');
  assert.equal(await page.locator('.fair-hand .fair-spell').count(), 1, 'incantesimo in mano');
  const before = Number((await page.locator('.fair-coins').innerText()).split('/')[0]);
  await page.click('.fair-hand .fair-spell');
  await page.click('.fair-preview >> text=Usa');
  assert.equal(Number((await page.locator('.fair-coins').innerText()).split('/')[0]), before + 2, 'la Moneta dà 2 oboli');
  // incantesimo con bersaglio: Ceralacca dà Guscio alla creatura scelta
  await page.evaluate(async () => { const m = await import('./fiera-ui.mjs'); const g = m.fairDebug.game(); g.players[0].spells.push({ uid: 99998, id: 308, uses: 1, usedTurn: 0 }); m.fairDebug.showShop(); });
  await page.click('.fair-hand .fair-spell');
  await page.click('.fair-preview >> text=Usa');
  assert.equal(await page.locator('.fair-board .fair-unit.target').count(), 1, 'scegli il bersaglio');
  await page.click('.fair-board .fair-unit >> nth=0');
  assert.equal(await page.locator('.fair-board .fair-unit.shielded').count(), 1, 'Guscio dato');
  await page.screenshot({ path: shots + 'fiera-incantesimi.png' });
  // esci e riprendi
  page.once('dialog', d => d.accept());
  await page.click('.fair-exit');
  await page.waitForSelector('.fair-screen', { state: 'detached' });
  await page.click('text=Riprendi la partita');
  assert.match(await page.locator('.fair-turn').innerText(), /2/, 'partita ripresa');
  // fine: il giocatore resta senza vita, la Fiera si conclude da sola
  const shardsBefore = await page.evaluate(() => JSON.parse(localStorage.getItem('veilbreak-profile') || '{}').shards ?? 0);
  await page.evaluate(async () => { const m = await import('./fiera-ui.mjs'); const g = m.fairDebug.game(); g.players[0].life = 0; g.players[0].board = []; });
  await page.click('.fair-go');
  await page.click('.fair-skip').catch(() => {});
  await page.click('.fair-fight > .primary', { timeout: 20000 });
  await page.waitForSelector('.fair-end');
  assert.equal(await page.locator('.fair-final li').count(), 8, 'classifica di otto');
  const end = await page.locator('.fair-end h2').innerText();
  console.log('fine:', end);
  const shardsAfter = await page.evaluate(() => JSON.parse(localStorage.getItem('veilbreak-profile') || '{}').shards ?? 0);
  assert.equal(shardsAfter - shardsBefore, 15, 'premio dell’ottavo posto');
  await page.screenshot({ path: shots + 'fiera-fine.png' });
  await page.click('.fair-end >> text=Menu');
  assert.ok(await page.locator('.fair-cover').isVisible(), 'di nuovo all’ingresso');
  assert.match(await page.locator('.fair-stats').innerText(), /1/);
  console.log('errori:', errors.length ? errors : 'nessuno');
  assert.deepEqual(errors, []);
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
