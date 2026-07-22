import pw from 'file:///C:/Users/bewho/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js';
const EXEC = 'C:/Users/bewho/AppData/Local/ms-playwright/chromium-1228/chrome-win64/chrome.exe';
const URL = 'http://localhost:8099/index.html';
const chromium = pw.chromium || (pw.default && pw.default.chromium);
const browser = await chromium.launch({ executablePath: EXEC, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
await page.goto(URL, { waitUntil: 'networkidle' });
await page.waitForFunction(() => document.body.getAttribute('data-loading') === 'false', { timeout: 15000 }).catch(() => {});
await page.click('#enter-btn').catch(() => {});
await page.waitForTimeout(800);

// search a KP with known desc+standard
await page.fill('#search-input', '我是中国人');
await page.waitForTimeout(400);
const kp = await page.evaluate(() => {
  const items = [...document.querySelectorAll('#search-results .sr-item')];
  const kpItem = items.find(el => el.querySelector('.sr-meta')?.textContent.includes('知识点'));
  if (kpItem) kpItem.click();
  return { found: !!kpItem, count: items.length };
});
await page.waitForTimeout(500);
const p = await page.evaluate(() => ({
  kind: document.querySelector('#p-kind')?.textContent,
  title: document.querySelector('#p-title')?.textContent,
  desc: document.querySelector('#p-desc')?.innerHTML?.slice(0, 400),
  hasStandard: (document.querySelector('#p-desc')?.textContent || '').includes('掌握标准'),
  hasVolume: (document.querySelector('#p-meta')?.textContent || '').includes('年级')
}));
console.log('KP_SEARCH:', JSON.stringify(kp));
console.log('KP_PANEL:', JSON.stringify(p));
console.log('ERRORS:', JSON.stringify(errors));
await browser.close();
console.log('DONE');
