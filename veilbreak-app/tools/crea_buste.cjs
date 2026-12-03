// Crea le immagini delle buste da tools/buste.html (fase 7). Uso: node tools/crea_buste.cjs (dalla cartella veilbreak-app)
const { chromium } = require('playwright');
const path = require('path');
const { execFileSync } = require('child_process');
(async () => {
  const dir = path.resolve(__dirname, '..');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 720, height: 1080 } });
  await page.goto('file://' + path.join(dir, 'tools/buste.html') + '?id=velo');
  const ids = await page.evaluate(() => window.packIds);
  for (const id of ids) {
    await page.goto('file://' + path.join(dir, 'tools/buste.html') + '?id=' + id);
    await page.waitForLoadState('networkidle'); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(150);
    const png = path.join(dir, `assets/buste/${id}.png`);
    await page.locator('#pack').screenshot({ path: png, omitBackground: true });
    console.log('busta', id);
  }
  await browser.close();
})();
