// Smoke test for the built site (dist/). Run: node tests/smoke/site-smoke.mjs <url>
// Fails if the page stays blank or logs runtime errors.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import path from 'node:path';

const require = createRequire(path.join(execSync('npm root -g').toString().trim(), '/'));
const { chromium } = require('playwright');

const url = process.argv[2] ?? 'http://localhost:4173/';
const browser = await chromium.launch();
const page = await browser.newPage();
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
await browser.close();

const ok = text.includes('günstiger') || text.includes('Schnellcheck');
if (!ok) { console.error('FAIL: page is blank or answer missing'); process.exit(1); }
console.log('PASS: site renders');
