// Usability task tests T1-T5 (SPEC §9.7). Run: node tests/usability/tasks.test.mjs [path-to-index.html]
// Needs global playwright (npm root -g). Counts user interactions: click, fill (focus+type = 1), key press (incl. each Tab).
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import path from 'node:path';
import url from 'node:url';
const require = createRequire(path.join(execSync('npm root -g').toString().trim(), '/'));
const { chromium } = require('playwright');
const here = path.dirname(url.fileURLToPath(import.meta.url));
const target = url.pathToFileURL(path.resolve(process.argv[2] ?? path.join(here, '../../dist-preview/index.html'))).href;

const results = [];
function record(id, ok, interactions, limit, notes) { results.push({ id, ok, interactions, limit, notes }); console.log(`${ok ? 'PASS' : 'FAIL'} ${id}: ${interactions} interactions${limit ? ` (limit ${limit})` : ''}${notes.length ? '\n   - ' + notes.join('\n   - ') : ''}`); }

class Session {
  constructor(page) { this.page = page; this.n = 0; this.notes = []; }
  async click(loc, what) { this.n++; await loc.click(); this.last = what; }
  async fill(loc) { return async (v) => { this.n++; await loc.click(); await loc.fill(v); await loc.blur(); }; }
  async press(key) { this.n++; await this.page.keyboard.press(key); }
  async type(text) { this.n++; await this.page.keyboard.type(text); }
}
const body = (page) => page.evaluate(() => document.body.innerText.replace(/[\u00a0\u202f]/g, ' '));
const active = (page) => page.evaluate(() => { const a = document.activeElement; return { tag: a?.tagName, type: a?.type, text: (a?.innerText || a?.getAttribute('aria-label') || a?.placeholder || a?.id || '').slice(0, 60), label: a?.labels?.[0]?.innerText ?? '', checked: a?.checked, role: a?.getAttribute?.('role') }; });

async function fresh(browser, width = 1280, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width, height: width < 600 ? 844 : 900 }, permissions: ['clipboard-read', 'clipboard-write'], ...opts });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(target); await page.waitForTimeout(300);
  return { ctx, page, errors };
}
const profitInput = (page) => page.getByPlaceholder('z. B. 80.000');
const freiberuflich = (page) => page.getByRole('radio', { name: /Freiberuflich/ });

const browser = await chromium.launch();

// ---- T1: freelancer, 70 000 EUR -> "Einzelunternehmen oder GmbH?" answer in <= 3 interactions
{
  const { ctx, page, errors } = await fresh(browser); const s = new Session(page); const notes = [];
  try {
    s.n++; await profitInput(page).click(); await profitInput(page).fill('70000'); await page.keyboard.press('Tab'); await page.waitForTimeout(400);
    await s.click(page.locator('label', { hasText: /^\s*Freiberuflich\s*$/ }).first(), 'Freiberuflich'); await page.waitForTimeout(400);
    const t = await body(page);
    const ok = /Bei 70\.000 € Gewinn ist [^:]*(Einzelunternehmen|Einzelpraxis|GmbH|Personengesellschaft)/.test(t) && /Einzel(unternehmen|praxis)/.test(t);
    const m = t.match(/Bei 70\.000 €[^\n]*/); if (m) notes.push(`answer sentence: "${m[0].slice(0, 160)}"`);
    if (/Freiberuf/.test(t) === false) notes.push('answer does not mention that the freelancer variant has no Gewerbesteuer');
    if (errors.length) notes.push('console errors: ' + errors.slice(0, 2).join(' | '));
    record('T1 answer for 70.000 EUR freelancer', ok && s.n <= 3, s.n, 3, notes);
  } catch (e) { record('T1', false, s.n, 3, [String(e).slice(0, 200)]); }
  await ctx.close();
}

// ---- T2: apply top saving measure in <= 2 clicks and see the new total
{
  const { ctx, page } = await fresh(browser); const s = new Session(page); const notes = [];
  try {
    const before = await body(page);
    const apply = page.getByRole('button', { name: /Anwenden/ }).first();
    const topTitle = await page.locator('text=Top 3 Sparhebel').locator('xpath=following::*[self::h3 or self::strong or self::b][1]').first().innerText().catch(() => '?');
    await s.click(apply, 'Anwenden'); await page.waitForTimeout(500);
    const after = await body(page);
    const gTotal = (t) => (t.match(/GmbH \/ UG[\s\S]{0,200}?Steuern gesamt[\s\S]{0,80}?([\d.]+) €/) ?? [])[1];
    const changed = before !== after;
    const reset = /Zurücksetzen/.test(after);
    const totals = [...after.matchAll(/Steuern gesamt[\s\S]{0,60}?\n\s*([\d.]+) €\s*\n?[^\n]*\n?\s*([\d.]+)? ?€?/g)].map((m) => m.slice(1).join(' / '));
    notes.push(`top measure: ${topTitle}`, `totals row after: ${totals[0] ?? 'n/a'}`, `"Zurücksetzen" visible: ${reset}`);
    const oldG = (before.match(/6\.857|30\.292/) || [])[0];
    record('T2 apply top saving measure', changed && reset && s.n <= 2, s.n, 2, notes);
  } catch (e) { record('T2', false, s.n, 2, [String(e).slice(0, 200)]); }
  await ctx.close();
}

// ---- T3: switch to Langfristig, read Barwert per form
{
  const { ctx, page } = await fresh(browser); const s = new Session(page); const notes = [];
  try {
    await s.click(page.locator('label', { hasText: /Langfristig/ }).first(), 'Langfristig'); await page.waitForTimeout(500);
    let t = await body(page);
    let hasBarwert = /Barwert/.test(t);
    if (!hasBarwert) {
      // allow one extra step: depth level Detail
      await s.click(page.locator('label', { hasText: /^\s*Detail\s*$/ }).first(), 'Detail'); await page.waitForTimeout(500);
      t = await body(page); hasBarwert = /Barwert/.test(t); notes.push('Barwert only visible after switching depth to "Detail" (extra interaction)');
    }
    const rows = [...t.matchAll(/Barwert[^\n]*\n?[^\n]*/g)].slice(0, 3).map((m) => m[0].replace(/\n/g, ' ').slice(0, 100));
    notes.push(...rows.map((r) => `Barwert text: ${r}`));
    const perForm = /Einzelunternehmen/.test(t) && /GmbH/.test(t) && /Barwert[\s\S]{0,400}\d/.test(t);
    record('T3 Langfristig Barwert per form', hasBarwert && perForm && s.n <= 2, s.n, 2, notes);
  } catch (e) { record('T3', false, s.n, 2, [String(e).slice(0, 200)]); }
  await ctx.close();
}

// ---- T4: copy summary
{
  const { ctx, page } = await fresh(browser); const s = new Session(page); const notes = [];
  try {
    await s.click(page.getByRole('button', { name: /Zusammenfassung kopieren/ }), 'copy'); await page.waitForTimeout(400);
    const clip = await page.evaluate(() => navigator.clipboard.readText()).catch((e) => 'ERR ' + e);
    const checks = { disclaimer: /Keine Steuerberatung/.test(clip), profit: /80\.000/.test(clip), result: /Einzelunternehmen/.test(clip), assumptions: /Annahme|Vereinfachung/i.test(clip), measures: /Sparhebel|Geschäftsführergehalt|Maßnahme/i.test(clip) };
    notes.push(`clipboard ${clip.length} chars; checks: ${JSON.stringify(checks)}`);
    const fb = /kopiert/i.test(await body(page)); notes.push(`visible confirmation ("kopiert"): ${fb}`);
    record('T4 copy summary', Object.values(checks).every(Boolean) && fb && s.n <= 1, s.n, 1, notes);
  } catch (e) { record('T4', false, s.n, 1, [String(e).slice(0, 200)]); }
  await ctx.close();
}

// ---- T5: 390 px, keyboard only: T1-T4 equivalents
{
  const { ctx, page, errors } = await fresh(browser, 390, { hasTouch: false }); const s = new Session(page); const notes = [];
  const tabTo = async (pred, label, max = 80) => { for (let i = 0; i < max; i++) { await s.press('Tab'); const a = await active(page); if (pred(a)) return true; } notes.push(`could not reach "${label}" by Tab within ${max} presses`); return false; };
  try {
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (overflow > 1) notes.push(`horizontal overflow ${overflow}px at 390 px`);
    let ok = true;
    // T1 by keyboard
    ok &&= await tabTo((a) => a.tag === 'INPUT' && a.text.includes('80.000'), 'Gewinn field');
    await s.type('70000'); await page.waitForTimeout(400);
    const mark = s.n;
    ok &&= await tabTo((a) => a.tag === 'INPUT' && a.type === 'radio' && /Gewerblich/.test(a.label || a.text) , 'Tätigkeit radio');
    await s.press('ArrowRight'); await page.waitForTimeout(400);
    const t1 = await body(page); notes.push('answer text: ' + ((t1.split('Ergebnis')[1] ?? t1).trim().slice(0, 120).replace(/\n/g, ' '))); notes.push('profit field value after typing: ' + (await profitInput(page).inputValue())); const t1ok = /Bei 70\.000 € Gewinn/.test(t1);
    notes.push(`T1 by keyboard: ${s.n} key presses (answer shown: ${t1ok})`);
    // focus ring visible?
    const ring = await page.evaluate(() => { const a = document.activeElement; const c = getComputedStyle(a); const p = a.closest('label') ? getComputedStyle(a.closest('label')) : c; return { outline: c.outlineStyle + ' ' + c.outlineWidth, boxShadow: c.boxShadow !== 'none', parentOutline: p.outlineStyle }; });
    notes.push(`focus indicator on radio: ${JSON.stringify(ring)}`);
    // T2 by keyboard
    if (/keinen Sparhebel/.test(await body(page))) {
      notes.push('T2 context: after T1 (freelancer, 70.000 EUR) the app shows "keinen Sparhebel" (by design: only measures that beat the recommended form) -> T2 re-run on the default scenario after reload');
      await page.reload(); await page.waitForTimeout(400);
    }
    const before = s.n;
    ok &&= await tabTo((a) => /Anwenden/.test(a.text), 'Anwenden', 120);
    await s.press('Enter'); await page.waitForTimeout(400);
    notes.push(`T2 by keyboard: ${s.n - before} key presses from Tätigkeit to applied measure (Reset visible: ${/Zurücksetzen/.test(await body(page))})`);
    // T3 by keyboard (reverse: Shift+Tab to the horizon control, Langfristig)
    const b3 = s.n; let reached = false;
    for (let i = 0; i < 160 && !reached; i++) { await s.press('Tab'); const a = await active(page); if (/Mittelfristig|Kurzfristig|Langfristig/.test(a.label || a.text)) reached = true; }
    if (reached) { for (let i = 0; i < 3; i++) { const a = await active(page); if (/Langfristig/.test(a.label || a.text)) break; await s.press('ArrowRight'); } await page.waitForTimeout(400); }
    const t3 = await body(page);
    notes.push(`T3 by keyboard: ${s.n - b3} key presses; Barwert visible: ${/Barwert/.test(t3)}`);
    ok &&= reached && /Barwert/.test(t3);
    // T4 by keyboard
    const b4 = s.n;
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.focus('body');
    let copyOk = false;
    for (let i = 0; i < 60; i++) { await s.press('Tab'); const a = await active(page); if (/Zusammenfassung kopieren/.test(a.text)) { await s.press('Enter'); copyOk = true; break; } }
    await page.waitForTimeout(400);
    const clip = await page.evaluate(() => navigator.clipboard.readText()).catch(() => '');
    notes.push(`T4 by keyboard: ${s.n - b4} key presses; clipboard has content: ${clip.length > 50}`);
    ok &&= copyOk && clip.length > 50;
    if (errors.length) notes.push('console errors: ' + errors.slice(0, 2).join(' | '));
    record('T5 390 px keyboard only (T1-T4 equivalents)', ok && t1ok && overflow <= 1, s.n, null, notes);
  } catch (e) { record('T5', false, s.n, null, [...notes, String(e).slice(0, 200)]); }
  await ctx.close();
}

// ---- T6 (extra): Lernmodus renders without KaTeX errors; at 390 px the answer is visible without scrolling past the inputs
{
  const { ctx, page } = await fresh(browser, 390); const notes = []; let ok = true;
  try {
    const ans = page.getByText(/Bei [\d.]+[\s\u00a0\u202f]*€[\s\u00a0\u202f]*Gewinn/).first();
    const y = (await ans.boundingBox())?.y ?? 99999; const qc = (await page.getByText('Schnellcheck').first().boundingBox())?.y ?? 0;
    notes.push(`answer y=${Math.round(y)}px, Schnellcheck y=${Math.round(qc)}px, viewport 844px`);
    if (y > 844) { ok = false; notes.push('answer is below the fold at 390 px'); }
    await page.locator('label', { hasText: /Lernmodus/ }).first().click(); await page.waitForTimeout(800);
    const err = await page.locator('.katex-error').count(); const kat = await page.locator('.katex').count();
    notes.push(`KaTeX: ${kat} rendered, ${err} errors`); if (err > 0) ok = false;
  } catch (e) { ok = false; notes.push(String(e).slice(0, 200)); }
  record('T6 (extra) answer-first at 390 px and Lernmodus KaTeX', ok, 1, null, notes);
  await ctx.close();
}
await browser.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} usability tasks passed`);
process.exit(failed ? 1 : 0);
