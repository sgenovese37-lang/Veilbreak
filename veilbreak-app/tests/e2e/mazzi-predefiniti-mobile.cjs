// Prova su iPhone 13 simulato (fase 7): «I tuoi mazzi» a scatole, costruttore con collezione e lista del mazzo,
// copie possedute ben visibili, mazzo predefinito da 30 carte salvato con «Fine».
const { chromium, devices } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ ...devices['iPhone 13'], locale: 'it-IT' })).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('http://127.0.0.1:8000/veilbreak-app/');
  await page.waitForSelector('#boot', { state: 'detached' });
  await page.click('#decks');
  console.log('scatole dei mazzi:', await page.locator('.deck-box:not(.new)').count(), '| «Nuovo mazzo»:', await page.locator('#new-deck').count());
  await page.click('.deck-box-art[data-deck="Corte di Hollow"]');
  console.log('carte nel mazzo:', await page.locator('.db-counter').innerText());
  const row = async id => (await page.locator(`#row-${id}`).count()) ? (await page.locator(`#row-${id}`).innerText()).replace(/\n/g, ' ') : '—';
  console.log('Specchio Incrinato (6):', await row(6), '| Ultima Legge (15):', await row(15));
  console.log('nella collezione, Ultima Legge:', await page.locator('#card-15 .db-card-count').innerText());
  // aggiungere una carta già al massimo spiega il perché
  await page.click('#card-15');
  console.log('messaggio:', await page.locator('.db-message').innerText());
  await page.click('#deck-done');
  console.log('esito:', await page.locator('.toast').innerText(), '| scatola:', await page.locator('.deck-box[data-faction="Corte di Hollow"] .deck-box-count').innerText());
  console.log('errori:', errors.length ? errors : 'nessuno');
  await browser.close();
})();
