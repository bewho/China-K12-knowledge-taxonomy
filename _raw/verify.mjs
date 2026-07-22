import pw from 'file:///C:/Users/bewho/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js';
const { chromium } = pw;

const URL = 'http://localhost:8123/index.html';
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));

await page.goto(URL, { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
await page.click('#enter-btn').catch(() => {});
await page.waitForTimeout(2500);

// ---- helper: canvas pixel statistics ----
async function canvasStats() {
  return await page.evaluate(() => {
    const c = document.querySelector('#graph-canvas');
    const ctx = c.getContext('2d');
    const img = ctx.getImageData(0, 0, c.width, c.height);
    const d = img.data;
    const W = c.width, H = c.height;
    let nonBg = 0, bright = 0, goldish = 0, indigo = 0, bluish = 0, total = W * H;
    // bg ~ #060912 -> (6,9,18)
    for (let p = 0; p < d.length; p += 4) {
      const r = d[p], g = d[p + 1], b = d[p + 2];
      const dr = r - 6, dg = g - 9, db = b - 18;
      const dist = Math.sqrt(dr * dr + dg * dg + db * db);
      if (dist > 28) nonBg++;
      const lum = (0.299 * r + 0.587 * g + 0.114 * b);
      if (lum > 150) bright++;
      // gold: high r, mid g, low b
      if (r > 150 && g > 110 && b < 110) goldish++;
      // indigo/violet accent: b>r and b>120
      if (b > 110 && b > r + 25) indigo++;
      // blue stage: b high, r low
      if (b > 140 && r < 130) bluish++;
    }
    return {
      W, H, total,
      nonBgPct: +(100 * nonBg / total).toFixed(2),
      brightPct: +(100 * bright / total).toFixed(2),
      goldish, indigo, bluish
    };
  });
}

const report = {};

// 0) canvas visibility + data-loading + UI presence
const vis0 = await page.evaluate(() => {
  const c = document.querySelector('#graph-canvas');
  const cs = getComputedStyle(c);
  const introHidden = document.querySelector('#intro').classList.contains('hidden');
  return {
    canvasOpacity: cs.opacity,
    dataLoading: document.body.getAttribute('data-loading'),
    loaderHidden: document.querySelector('#loader').classList.contains('hidden'),
    introHidden
  };
});
report.visibility = vis0;

// 1) star layout stats
report.star = await canvasStats();

// 2) switch to scroll layout, re-check
await page.click('.ls-btn[data-layout="scroll"]').catch(e => errors.push('scroll click: ' + e.message));
await page.waitForTimeout(2500);
report.scroll = await canvasStats();

// 3) switch to grid
await page.click('.ls-btn[data-layout="grid"]').catch(e => errors.push('grid click: ' + e.message));
await page.waitForTimeout(2500);
report.grid = await canvasStats();

// 4) sphere
await page.click('.ls-btn[data-layout="sphere"]').catch(e => errors.push('sphere click: ' + e.message));
await page.waitForTimeout(2500);
report.sphere = await canvasStats();

// 5) tornado
await page.click('.ls-btn[data-layout="tornado"]').catch(e => errors.push('tornado click: ' + e.message));
await page.waitForTimeout(2500);
report.tornado = await canvasStats();

// 6) ring
await page.click('.ls-btn[data-layout="ring"]').catch(e => errors.push('ring click: ' + e.message));
await page.waitForTimeout(2500);
report.ring = await canvasStats();

// 7) detail panel verification via search -> select
await page.click('.ls-btn[data-layout="force"]').catch(() => {});
await page.waitForTimeout(1500);
await page.fill('#search-input', '语文');
await page.waitForTimeout(800);
const srCount = await page.evaluate(() => document.querySelectorAll('#search-results .sr-item').length);
report.search语文_results = srCount;
const firstResText = await page.evaluate(() => {
  const el = document.querySelector('#search-results .sr-item');
  return el ? el.textContent.trim() : null;
});
report.firstSearchResult = firstResText;
await page.click('#search-results .sr-item').catch(e => errors.push('search click: ' + e.message));
await page.waitForTimeout(1200);
const panel = await page.evaluate(() => {
  const kind = document.querySelector('#p-kind')?.textContent;
  const title = document.querySelector('#p-title')?.textContent;
  const desc = document.querySelector('#p-desc')?.textContent?.slice(0, 120);
  const listItems = document.querySelectorAll('#p-list li').length;
  const listLabel = document.querySelector('#p-list-label')?.textContent;
  const actions = document.querySelectorAll('#p-actions a, #p-actions button').length;
  const open = document.querySelector('#panel')?.classList.contains('open');
  return { open, kind, title, desc, listItems, listLabel, actions };
});
report.panelAfterSelect = panel;

// 8) textbook select via second search result that is a textbook
await page.fill('#search-input', '一年级');
await page.waitForTimeout(800);
const txtRes = await page.evaluate(() => {
  const items = Array.from(document.querySelectorAll('#search-results .sr-item'));
  const t = items.find(i => i.textContent.includes('教科书')) || items[0];
  return t ? t.textContent.trim() : null;
});
report.textbookSearchResult = txtRes;
await page.evaluate(() => {
  const items = Array.from(document.querySelectorAll('#search-results .sr-item'));
  const t = items.find(i => i.textContent.includes('教科书')) || items[0];
  if (t) t.click();
});
await page.waitForTimeout(1200);
const txtPanel = await page.evaluate(() => {
  const kind = document.querySelector('#p-kind')?.textContent;
  const title = document.querySelector('#p-title')?.textContent;
  const meta = document.querySelector('#p-meta')?.textContent;
  const actions = Array.from(document.querySelectorAll('#p-actions a')).map(a => a.textContent.trim());
  const breadcrumb = document.querySelector('#p-breadcrumb')?.textContent;
  return { kind, title, meta, actions, breadcrumb };
});
report.textbookPanel = txtPanel;

console.log(JSON.stringify(report, null, 2));
console.log('ERRORS:', errors.length ? JSON.stringify(errors, null, 1) : 'none');
await browser.close();
