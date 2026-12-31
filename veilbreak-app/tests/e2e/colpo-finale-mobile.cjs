// Prova su iPhone 13 simulato: il colpo che vince la partita mostra il «colpo finale»
// (rallentatore, impatto, titolo VITTORIA) prima della schermata di fine partita; lo stesso per il computer (SCONFITTA).
const { chromium, devices } = require('playwright');
const shots = (process.env.SHOTS ?? require('os').tmpdir()) + '/';
const unit = 'uid: 0, card: 4, damage: 0, weakened: 0, powerAttack: 0, guard: [0, 0], entered: 0, attacked: false, attacks: 0, silenced: false, borrowed: null, haste: true, atkBonus: 3';
async function start(page) {
  await page.goto('http://127.0.0.1:8000/veilbreak-app/');
  await page.evaluate(() => { window.__vbFirst = 0; });
  await page.click('[data-level="Facile"]');
  await page.click('#pick-first [data-faction="Corte di Hollow"]');
  await page.click('#pick-second [data-faction="Patto Neon"]');
  await page.click('text=Inizia partita');
  await page.click('text=Conferma mano');
  await page.waitForSelector('.arena.my-turn .end-turn:not([disabled])', { timeout: 60000 });
  await page.waitForTimeout(800);
}
(async () => {
  const browser = await chromium.launch();
  let failed = false;
  const errors = [];
  // 1. il mio colpo vince la partita
  {
    const page = await (await browser.newContext({ ...devices['iPhone 13'], locale: 'it-IT' })).newPage();
    page.on('pageerror', e => errors.push(e.message));
    await start(page);
    await page.evaluate(u => { const g = __vb.game(); g.players[1].board = []; g.players[1].secrets = []; g.players[0].board = [{ ...u, uid: g.next++ }]; g.players[1].life = 2; __vb.render(); }, eval(`({${unit}})`));
    await page.waitForTimeout(400);
    await page.locator('.board.mine .token.can-attack').first().click({ force: true });
    await page.waitForSelector('.hero-portrait.target');
    await page.evaluate(() => document.querySelector('.hero-portrait.target').click());
    const seen = await page.waitForSelector('.finale', { timeout: 5000 }).then(() => true, () => false);
    await page.waitForSelector('.finale-title', { timeout: 8000 }).catch(() => {});
    const title = await page.locator('.finale-title b').innerText().catch(() => '');
    await page.screenshot({ path: shots + '90-colpo-finale.png' });
    const result = await page.waitForSelector('.result', { timeout: 15000 }).then(() => true, () => false);
    const leftover = await page.locator('.finale').count();
    await page.waitForTimeout(600);
    console.log('mio colpo finale:', seen, '| titolo:', title, '| schermata di fine:', result, '| livello rimasto dopo:', await page.locator('.finale').count());
    if (!seen || title !== 'VITTORIA' || !result || (await page.locator('.finale').count())) failed = true;
  }
  // 2. il computer vince con un attacco
  {
    const page = await (await browser.newContext({ ...devices['iPhone 13'], locale: 'it-IT' })).newPage();
    page.on('pageerror', e => errors.push(e.message));
    await start(page);
    await page.evaluate(u => { const g = __vb.game(); g.players[0].board = []; g.players[0].secrets = []; g.players[1].board = [{ ...u, uid: g.next++ }]; g.players[0].life = 2; __vb.render(); }, eval(`({${unit}})`));
    await page.click('.end-turn', { force: true });
    const seen = await page.waitForSelector('.finale.foe', { timeout: 30000 }).then(() => true, () => false);
    await page.waitForSelector('.finale-title', { timeout: 8000 }).catch(() => {});
    const title = await page.locator('.finale-title b').innerText().catch(() => '');
    await page.screenshot({ path: shots + '91-colpo-finale-avversario.png' });
    const result = await page.waitForSelector('.result', { timeout: 15000 }).then(() => true, () => false);
    console.log('colpo finale del computer:', seen, '| titolo:', title, '| schermata di fine:', result);
    if (!seen || title !== 'SCONFITTA' || !result) failed = true;
  }
  console.log('errori:', errors.length ? errors : 'nessuno');
  if (errors.length) failed = true;
  await browser.close();
  if (failed) process.exitCode = 1;
})();
