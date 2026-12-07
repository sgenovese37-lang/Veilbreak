// La Fiera del Velo, novità del 7 dicembre: Fiera in coppia (alleato e vita in comune), Anomalia della notte,
// Compagno dell'eroe, Missione della Fiera al turno 4, Ninnoli ai turni 5 e 9, fino alla classifica finale.
const { chromium, devices } = require('playwright');
const assert = require('assert');
const shots = (process.env.SHOTS ?? require('os').tmpdir()) + '/';
(async () => {
  const browser = await chromium.launch();
  const device = process.env.LANDSCAPE ? { ...devices['iPhone 13 landscape'] } : devices['iPhone 13'];
  const page = await (await browser.newContext({ ...device, locale: 'it-IT' })).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', d => d.accept());
  await page.goto('http://127.0.0.1:8000/veilbreak-app/');
  await page.evaluate(() => localStorage.setItem('veilbreak-fiera-anomalia-prova', 'affollato'));
  await page.waitForSelector('#boot', { state: 'detached' });
  await page.click('.mode-tile.fiera');
  await page.click('.mode-intro >> text=Ho capito');
  await page.click('.fair-modes >> text=In coppia');
  assert.match(await page.locator('.fair-mode-note').innerText(), /alleato/);
  assert.equal(await page.locator('.fair-prizes > span').count(), 12, 'quattro posti in coppia');
  await page.screenshot({ path: shots + 'fn-0-ingresso.png', fullPage: true });
  await page.click('text=Entra nella Fiera');
  await page.click('.fair-hero >> nth=0');
  // introduzione: alleato e Anomalia
  await page.waitForSelector('.fair-info');
  const intro = await page.locator('.fair-info').innerText();
  assert.match(intro, /Banco affollato/); assert.match(intro, /alleato/);
  await page.screenshot({ path: shots + 'fn-1-intro.png' });
  await page.click('.fair-info >> text=Ho capito');
  assert.equal(await page.locator('.fair-bank .fair-unit').count(), 4, 'Banco affollato: una creatura in più');
  assert.equal(await page.locator('.fair-board-list li.ally').count(), 1, 'alleato in classifica');
  assert.equal(await page.locator('.fair-chip.anomaly').count(), 1);
  assert.equal(await page.locator('.fair-chip.companion').count(), 1);
  await page.screenshot({ path: shots + 'fn-2-banco.png' });
  const turn = async () => {
    const dbg = () => page.evaluate(() => import('./fiera-ui.mjs').then(m => { const g = m.fairDebug.game(); const p = g.players.find(x => x.human); return { turn: g.turn, gold: p.gold, life: p.life, ally: g.players[1].life, over: g.over, alive: p.alive }; }));
    // compra quello che può e gioca tutto
    for (let k = 0; k < 4; k++) {
      const bank = page.locator('.fair-bank .fair-unit.can');
      if (!(await bank.count()) || (await page.locator('.fair-board .fair-unit').count()) >= 7) break;
      await bank.first().click(); await page.click('.fair-preview >> text=Compra');
      if (await page.locator('.fair-modal').count()) break;
      if (await page.locator('.fair-hand .fair-unit').count()) { await page.locator('.fair-hand .fair-unit').first().click(); await page.click('.fair-preview >> text=Gioca'); }
      if (await page.locator('.fair-modal').count()) break;
    }
    if (await page.locator('.fair-modal').count()) await page.locator('.fair-modal .fair-offer, .fair-modal .fair-pick').first().click();
    await page.click('.fair-go');
    await page.waitForSelector('.fair-fight');
    await page.click('.fair-skip').catch(() => {});
    await page.waitForSelector('.fair-fight >> text=/Torna al Banco|Vedi la classifica/', { timeout: 20000 });
    const banner = await page.locator('.fair-banner').innerText();
    await page.click('.fair-fight >> text=/Torna al Banco|Vedi la classifica/');
    return { ...(await dbg()), banner };
  };
  let st = await turn();
  assert.equal(st.life, st.ally, 'vita in comune con l\'alleato');
  assert.match(st.banner, /alleato/i);
  console.log('dopo il turno 1:', st.life, st.ally, '|', st.banner.replace(/\n/g, ' '));
  // Compagno al turno 2
  await page.click('.fair-chip.companion');
  await page.screenshot({ path: shots + 'fn-3-compagno.png' });
  await page.click('.fair-info >> text=Chiama il Compagno');
  assert.equal(await page.locator('.fair-chip.companion').count(), 0, 'compagno chiamato una volta sola');
  assert.ok(await page.locator('.fair-hand .fair-unit').count() >= 1, 'compagno in mano');
  st = await turn();
  st = await turn();
  // turno 4: missione
  await page.waitForSelector('.fair-offer.quest');
  assert.equal(await page.locator('.fair-offer.quest').count(), 3);
  await page.screenshot({ path: shots + 'fn-4-missione.png' });
  await page.click('.fair-offer.quest >> nth=0');
  assert.equal(await page.locator('.fair-chip.quest').count(), 1);
  st = await turn();
  // turno 5: ninnolo
  await page.waitForSelector('.fair-offer');
  assert.equal(await page.locator('.fair-offer').count(), 3);
  await page.screenshot({ path: shots + 'fn-5-ninnolo.png' });
  await page.click('.fair-offer >> nth=0');
  assert.equal(await page.locator('.fair-chip.trinket').count(), 1);
  await page.screenshot({ path: shots + 'fn-6-banco-completo.png' });
  for (let k = 0; k < 40 && !st.over && st.alive; k++) st = await turn();
  if (!st.over) { /* l'umano è uscito: la classifica arriva subito */ }
  await page.waitForSelector('.fair-end', { timeout: 20000 });
  const end = await page.locator('.fair-end').innerText();
  assert.match(end, /coppie|Fiera!/);
  assert.equal(await page.locator('.fair-final li').count(), 8);
  await page.screenshot({ path: shots + 'fn-7-fine.png', fullPage: true });
  console.log('fine:', end.split('\n').slice(0, 3).join(' · '));
  await page.evaluate(() => localStorage.removeItem('veilbreak-fiera-anomalia-prova'));
  assert.deepEqual(errors, [], 'nessun errore: ' + errors.join(' | '));
  console.log('Fiera novità: tutto ok');
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
