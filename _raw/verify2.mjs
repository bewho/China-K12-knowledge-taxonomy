import pw from 'file:///C:/Users/bewho/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js';

const EXEC = 'C:/Users/bewho/AppData/Local/ms-playwright/chromium-1228/chrome-win64/chrome.exe';
const URL = process.env.URL || 'http://localhost:8099/index.html';
const chromium = pw.chromium || (pw.default && pw.default.chromium);

const browser = await chromium.launch({ executablePath: EXEC, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));

await page.goto(URL, { waitUntil: 'networkidle' });
// wait for loader hidden / data-loading false
await page.waitForFunction(() => document.body.getAttribute('data-loading') === 'false', { timeout: 15000 }).catch(() => {});
await page.click('#enter-btn').catch(() => {});
await page.waitForTimeout(1500);

const r = await page.evaluate(() => {
  const out = {};
  out.dataLoading = document.body.getAttribute('data-loading');
  out.loaderHidden = document.querySelector('#loader').classList.contains('hidden');
  out.statKp = document.querySelector('#stat-kp')?.textContent;
  out.statClu = document.querySelector('#stat-clu')?.textContent;
  out.statBook = document.querySelector('#stat-book')?.textContent;
  out.chips = document.querySelectorAll('#subject-chips .chip').length;
  out.legend = document.querySelectorAll('#legend-list li').length;
  out.bars = document.querySelectorAll('#subject-bars .sb-row').length;
  // canvas pixel stats
  const c = document.querySelector('#graph-canvas');
  const ctx = c.getContext('2d');
  const img = ctx.getImageData(0, 0, c.width, c.height).data;
  let lit = 0, maxA = 0;
  for (let i = 3; i < img.length; i += 4 * 200) { if (img[i] > 8) lit++; if (img[i] > maxA) maxA = img[i]; }
  out.canvasLitSamples = lit;
  out.canvasMaxAlpha = maxA;
  out.canvasW = c.width; out.canvasH = c.height;
  return out;
});
console.log('BASE:', JSON.stringify(r));

// Interaction 1: search a KP and open panel
await page.fill('#search-input', '一次函数');
await page.waitForTimeout(400);
const srCount = await page.evaluate(() => document.querySelectorAll('#search-results .sr-item').length);
console.log('SEARCH_RESULTS:', srCount);
if (srCount > 0) {
  await page.click('#search-results .sr-item');
  await page.waitForTimeout(600);
  const p = await page.evaluate(() => ({
    kind: document.querySelector('#p-kind')?.textContent,
    title: document.querySelector('#p-title')?.textContent,
    listItems: document.querySelectorAll('#p-list li').length,
    depToggleHidden: document.querySelector('#p-dep-toggle')?.hidden,
    hasResHead: !!document.querySelector('#p-list .res-head'),
    resCount: document.querySelectorAll('#p-list .res-head').length ? 1 : 0
  }));
  console.log('PANEL_AFTER_SEARCH:', JSON.stringify(p));
}

// Interaction 2: resource toggle
await page.click('#resource-btn');
await page.waitForTimeout(400);
const resOn = await page.evaluate(() => document.querySelector('#resource-btn').getAttribute('aria-pressed'));
console.log('RESOURCE_PRESSED:', resOn);

// Interaction 3: heatmap layout
await page.click('.ls-btn[data-layout="heatmap"]');
await page.waitForTimeout(700);
const hm = await page.evaluate(() => ({
  open: document.querySelector('#heatmap').classList.contains('open'),
  cells: document.querySelectorAll('#heat-grid .hm-cell').length,
  colHeads: document.querySelectorAll('#heat-grid .hm-col-h').length,
  rowHeads: document.querySelectorAll('#heat-grid .hm-row-h').length,
  total: document.querySelector('#heatmap-total')?.textContent
}));
console.log('HEATMAP:', JSON.stringify(hm));

// Interaction 4: back to force + 3D layouts (error check only)
await page.click('#heatmap-close');
await page.waitForTimeout(500);
await page.click('.ls-btn[data-layout="sphere"]');
await page.waitForTimeout(800);
const after3d = await page.evaluate(() => {
  const c = document.querySelector('#graph-canvas');
  const ctx = c.getContext('2d');
  const img = ctx.getImageData(0, 0, c.width, c.height).data;
  let lit = 0; for (let i = 3; i < img.length; i += 4 * 200) if (img[i] > 8) lit++;
  return { lit, canvasDisplay: getComputedStyle(c).display };
});
console.log('AFTER_3D:', JSON.stringify(after3d));

console.log('CONSOLE_ERRORS:', JSON.stringify(errors));
await page.screenshot({ path: 'F:/Documents/notey/002-Area/AI时代的教育/china-textbook-knowledge-map/_raw/verify_shot.png' });
await browser.close();
console.log('DONE');
