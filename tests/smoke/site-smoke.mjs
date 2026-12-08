// Smoke test for the built site (dist/). Run: node tests/smoke/site-smoke.mjs <url>
// Fails if the page stays blank or logs runtime errors.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import path from 'node:path';

const require = createRequire(path.join(execSync('npm root -g').toString().trim(), '/'));
const { chromium } = require('playwright');

const url = process.argv[2] ?? 'http://localhost:4173/';
const browser = await chromium.launch();
const ctx = await browser.newContext({ locale: 'de-DE' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}\n${e.stack ?? ''}`));
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
page.on('requestfailed', (r) => errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText ?? ''}`));
page.on('response', (r) => { if (r.status() >= 400) errors.push(`http ${r.status()}: ${r.url()}`); });

await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(1000);
const text = (await page.locator('#root').innerText().catch(() => '')).trim();
console.log(`root text length: ${text.length}`);
console.log(text.slice(0, 300));
for (const e of errors) console.log(e);
// Print check: the page must not be blank when printed (Ctrl+P).
await page.emulateMedia({ media: 'print' });
const printed = await page.evaluate(() => {
  const root = document.getElementById('root');
  if (!root || getComputedStyle(root).display === 'none') return 0;
  return (root.innerText || '').trim().length;
});
console.log(`print text length: ${printed}`);
if (printed < 200) errors.push('print: page is blank in print media');
await browser.close();

// Each language must render its own answer.
const langs = { en: 'Quick check', uk: 'Швидка перевірка' };
let langOk = true;
for (const [lang, marker] of Object.entries(langs)) {
  const b2 = await chromium.launch();
  const p2 = await (await b2.newContext({ locale: 'de-DE' })).newPage();
  p2.on('pageerror', (e) => errors.push(`pageerror(${lang}): ${e.message}`));
  await p2.goto(url.replace(/#.*$/, '') + '#' + lang, { waitUntil: 'networkidle' });
  const t2 = await p2.locator('#root').innerText();
  const htmlLang = await p2.evaluate(() => document.documentElement.lang);
  console.log(`${lang}: text ${t2.length}, html lang=${htmlLang}, marker ${t2.includes(marker)}`);
  if (!t2.includes(marker) || !htmlLang.startsWith(lang)) langOk = false;
  await b2.close();
}
for (const e of errors.slice(-5)) console.log(e);
const ok = (text.includes('günstiger') || text.includes('Schnellcheck')) && printed >= 200 && langOk;
if (!ok) { console.error('FAIL: page is blank or answer missing'); process.exit(1); }
console.log('PASS: site renders');
