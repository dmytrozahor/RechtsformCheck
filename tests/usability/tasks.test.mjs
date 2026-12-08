// Usability task tests T1-T9 (SPEC §9.7 / §9.9). Run: node tests/usability/tasks.test.mjs [path-to-index.html | url]
// Needs global playwright. The locale is set explicitly (de-DE unless a test says otherwise), so results do not depend on the runner.
// Interactions = clicks + field fills (focus+type = 1) + key presses (each Tab counts).
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import path from 'node:path';
import url from 'node:url';
const require = createRequire(path.join(execSync('npm root -g').toString().trim(), '/'));
const { chromium } = require('playwright');
const here = path.dirname(url.fileURLToPath(import.meta.url));
const arg = process.argv[2];
const target = arg && /^https?:/.test(arg) ? arg : url.pathToFileURL(path.resolve(arg ?? path.join(here, '../../dist-preview/index.html'))).href;

const results = [];
function record(id, ok, interactions, limit, notes) { results.push({ id, ok, interactions, limit, notes }); console.log(`${ok ? 'PASS' : 'FAIL'} ${id}: ${interactions} interactions${limit ? ` (limit ${limit})` : ''}${notes.length ? '\n   - ' + notes.join('\n   - ') : ''}`); }

class Session { constructor(page) { this.page = page; this.n = 0; }
  async click(loc) { this.n++; await loc.click(); }
  async press(key) { this.n++; await this.page.keyboard.press(key); }
  async type(text) { this.n++; await this.page.keyboard.type(text); } }
const NB = /[  ]/g;
const body = (page) => page.evaluate(() => document.body.innerText.replace(/[  ]/g, ' '));
const active = (page) => page.evaluate(() => { const a = document.activeElement; return { tag: a?.tagName, type: a?.type, role: a?.getAttribute?.('role') || '', text: (a?.innerText || a?.getAttribute('aria-label') || a?.placeholder || a?.id || '').slice(0, 80), label: a?.labels?.[0]?.innerText ?? '' }; });

async function fresh(browser, { width = 1280, height = width < 600 ? 844 : 900, locale = 'de-DE', hash = '' } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, locale, permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/ERR_TUNNEL|ERR_NAME|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.goto(target + hash); await page.waitForTimeout(400);
  return { ctx, page, errors };
}
const profitInput = (page) => page.getByPlaceholder(/80\.000|80,000|80 000/).first();
const label = (page, re) => page.locator('label:visible', { hasText: re }).first();
const depth = (page, name) => page.locator('label:visible', { hasText: new RegExp(`^\\s*${name}\\s*$`) }).first();
const menuOrDirectCopy = async (page, s) => {
  // §9.9: "Teilen" menu -> "Zusammenfassung kopieren"; older builds had the button directly in the header.
  const share = page.getByRole('button', { name: /^(Teilen|Share|Поділитися)/ });
  if (await share.count()) { await s.click(share.first()); await page.waitForTimeout(150); }
  await s.click(page.getByRole(await page.getByRole('menuitem', { name: /Zusammenfassung kopieren/ }).count() ? 'menuitem' : 'button', { name: /Zusammenfassung kopieren/ }).first());
};

/** Scenario with an Einfach Tipp: only appears when the recommended form is the GmbH, i.e. practically Hebesatz 200 % (Mindesthebesatz) and profit >= 120.000 EUR. */
async function setTipScenario(page) {
  await profitInput(page).fill('150000'); await page.waitForTimeout(250);
  const cb = page.getByRole('combobox').first(); await cb.click(); await cb.fill(''); await page.keyboard.type('mindest'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await page.waitForTimeout(500);
}
const answerLine = (t) => (t.match(/[^\n]*(günstig|gleich teuer)[^\n]*/) ?? [''])[0];

const browser = await chromium.launch();

// ---- T1: freelancer, 70 000 EUR -> answer to "Einzelunternehmen oder GmbH?" in <= 3 interactions
{ const { ctx, page, errors } = await fresh(browser); const s = new Session(page); const notes = [];
  try {
    s.n++; await profitInput(page).click(); await profitInput(page).fill('70000');
    // Friction check: Tab from Gewinn lands on the Gemeinde combobox, whose list opens on focus and covers the Tätigkeit control
    await page.keyboard.press('Tab'); const covered = (await page.getByRole('option').count()) > 0; await page.keyboard.press('Escape');
    if (covered) notes.push('friction: tabbing out of Gewinn opens the Gemeinde list on focus (covers Tätigkeit/Gründer:innen until closed)');
    await s.click(label(page, /^\s*Freiberuflich\s*$/)); await page.waitForTimeout(400);
    const t = await body(page);
    const m = t.match(/[^\n]*(günstig|gleich teuer)[^\n]*/); if (m) notes.push(`answer: "${m[0].slice(0, 150)}"`);
    const ok = !!m && /Einzel(unternehmen|praxis)|GmbH/.test(m[0]);
    if (errors.length) notes.push('console errors: ' + errors.slice(0, 2).join(' | '));
    record('T1 answer for 70.000 EUR freelancer', ok && (await profitInput(page).inputValue()).includes('70') && s.n <= 3, s.n, 3, notes);
  } catch (e) { record('T1', false, s.n, 3, [String(e).slice(0, 200)]); } await ctx.close(); }

// ---- T2: apply the single Tipp (Einfach) in <= 2 clicks; "Zurücksetzen" appears in Einfach and restores the answer. The Tipp only exists when a permanent, low/medium-risk lever applies to the recommended form.
{ const { ctx, page } = await fresh(browser); const s = new Session(page); const notes = [];
  try {
    let scenario = 'default (80.000 EUR, Karlsruhe 450 %)';
    if (!(await page.getByRole('button', { name: /Anwenden/ }).count())) {
      notes.push('PRODUCT FINDING: the default scenario shows no Tipp; in the UI grid (Gewerblich/Freiberuflich, 1-3 Gründer:innen, 10.000-200.000 EUR, Hebesatz 450) no Einfach Tipp appeared at all');
      await setTipScenario(page); scenario = '150.000 EUR, Mindesthebesatz 200 %';
    }
    const before = await body(page); const a1 = answerLine(before);
    const apply = page.getByRole('button', { name: /Anwenden/ }); const count = await apply.count();
    notes.push(`scenario ${scenario}: "Anwenden" buttons: ${count} (SPEC §9.9: at most one)`);
    const tip = (before.match(/Tipp[^\n]*/) ?? [''])[0]; if (tip) notes.push(tip.slice(0, 120));
    let ok = count === 1;
    if (count === 0) {
      notes.push('fallback: apply the top measure via Detail');
      await s.click(depth(page, 'Detail')); await page.waitForTimeout(400);
      ok = (await page.getByRole('button', { name: /Anwenden/ }).count()) > 0; if (ok) await s.click(page.getByRole('button', { name: /Anwenden/ }).first());
    } else await s.click(apply.first());
    await page.waitForTimeout(500);
    const after = await body(page); const a2 = answerLine(after);
    notes.push(`applied: content changed ${before !== after}; answer "${a1.slice(0, 60)}" -> "${a2.slice(0, 60)}"`);
    const resetBtn = page.getByRole('button', { name: /Zurücksetzen/ }).or(page.getByRole('link', { name: /Zurücksetzen/ })).first();
    const hasReset = (await resetBtn.count()) > 0; notes.push(`"Zurücksetzen" visible after applying: ${hasReset}`);
    ok &&= hasReset && before !== after;
    if (hasReset) { await s.click(resetBtn); await page.waitForTimeout(500); const a3 = answerLine(await body(page)); const restored = a3 === a1; notes.push(`after Zurücksetzen answer restored: ${restored}${restored ? '' : ` ("${a3.slice(0, 60)}")`}`); ok &&= restored; }
    record('T2 apply the Tipp, Zurücksetzen restores', ok && s.n <= 3, s.n, 3, notes);
  } catch (e) { record('T2', false, s.n, 3, [String(e).slice(0, 200)]); } await ctx.close(); }

// ---- T3: Langfristig, Barwert per form (in Einfach the horizon tabs do not exist -> one extra click to Detail is allowed)
{ const { ctx, page } = await fresh(browser); const s = new Session(page); const notes = [];
  try {
    let lang = label(page, /Langfristig/);
    if (!(await lang.count())) { await s.click(depth(page, 'Detail')); await page.waitForTimeout(400); notes.push('horizon tabs only in Detail (extra click)'); lang = label(page, /Langfristig/); }
    await s.click(lang); await page.waitForTimeout(500);
    const t = await body(page);
    const rows = [...t.matchAll(/Barwert[^\n]*\n?[^\n]*/g)].slice(0, 2).map((m) => m[0].replace(/\n/g, ' ').slice(0, 100)); notes.push(...rows.map((r) => `Barwert text: ${r}`));
    record('T3 Langfristig Barwert per form', /Barwert/.test(t) && /Einzel/.test(t) && /GmbH/.test(t) && s.n <= 3, s.n, 3, notes);
  } catch (e) { record('T3', false, s.n, 3, [String(e).slice(0, 200)]); } await ctx.close(); }

// ---- T4: copy summary via the "Teilen" menu (2 interactions: open menu, choose item)
{ const { ctx, page } = await fresh(browser); const s = new Session(page); const notes = [];
  try {
    await menuOrDirectCopy(page, s); await page.waitForTimeout(400);
    const clip = await page.evaluate(() => navigator.clipboard.readText()).catch((e) => 'ERR ' + e);
    const checks = { disclaimer: /Keine Steuerberatung/.test(clip), profit: /80\.000/.test(clip), result: /Einzelunternehmen/.test(clip), assumptions: /Annahme|Vereinfachung/i.test(clip) };
    notes.push(`clipboard ${clip.length} chars; checks ${JSON.stringify(checks)}`);
    const fb = /kopiert/i.test(await body(page)); notes.push(`visible confirmation: ${fb}`);
    record('T4 copy summary (Teilen menu)', Object.values(checks).every(Boolean) && fb && s.n <= 2, s.n, 2, notes);
  } catch (e) { record('T4', false, s.n, 2, [String(e).slice(0, 200)]); } await ctx.close(); }

// ---- T5: 390 px, keyboard only: T1, T2, T3, T4 equivalents
{ const { ctx, page, errors } = await fresh(browser, { width: 390 }); const s = new Session(page); const notes = [];
  const tabTo = async (pred, what, max = 90) => { for (let i = 0; i < max; i++) { await s.press('Tab'); if (pred(await active(page))) return true; } notes.push(`could not reach "${what}" by Tab within ${max} presses`); return false; };
  try {
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); if (overflow > 1) notes.push(`horizontal overflow ${overflow}px`);
    let ok = true;
    ok &&= await tabTo((a) => a.tag === 'INPUT' && /80\.000|80,000/.test(a.text), 'Gewinn field');
    await s.type('70000'); await page.waitForTimeout(400);
    ok &&= await tabTo((a) => a.tag === 'INPUT' && a.type === 'radio' && /Gewerblich/.test(a.label || a.text), 'Tätigkeit radio');
    await s.press('ArrowRight'); await page.waitForTimeout(400);
    const t1 = await body(page); const t1ok = /(günstig|gleich teuer)/.test(t1); notes.push(`T1 keyboard: ${s.n} presses, answer shown: ${t1ok}`);
    if (!/Anwenden/.test(t1)) { notes.push('T2 context: no Tipp in this scenario -> re-run on 150.000 EUR / Mindesthebesatz (scenario typed, not counted)'); await page.reload(); await page.waitForTimeout(400); await setTipScenario(page); await page.focus('body'); }
    const b2 = s.n; ok &&= await tabTo((a) => /Anwenden|Apply|Застосувати/.test(a.text), 'Anwenden'); await s.press('Enter'); await page.waitForTimeout(400);
    notes.push(`T2 keyboard: ${s.n - b2} presses (Zurücksetzen: ${/Zurücksetzen/.test(await body(page))})`);
    // T3: switch to Detail by keyboard (depth radios), then Langfristig
    const b3 = s.n; await page.evaluate(() => window.scrollTo(0, 0)); await page.focus('body');
    const hasHorizon = async () => (await page.locator('label', { hasText: /Langfristig/ }).count()) > 0;
    if (!(await hasHorizon())) { ok &&= await tabTo((a) => a.type === 'radio' && /Einfach/.test(a.label || a.text), 'depth radio'); await s.press('ArrowRight'); await page.waitForTimeout(400); }
    ok &&= await tabTo((a) => a.type === 'radio' && /(Kurz|Mittel|Lang)fristig/.test(a.label || a.text), 'horizon radio');
    for (let i = 0; i < 3; i++) { const a = await active(page); if (/Langfristig/.test(a.label || a.text)) break; await s.press('ArrowRight'); } await page.waitForTimeout(400);
    const t3 = await body(page); notes.push(`T3 keyboard: ${s.n - b3} presses; Barwert visible: ${/Barwert/.test(t3)}`); ok &&= /Barwert/.test(t3);
    // T4: Teilen menu by keyboard
    const b4 = s.n; await page.evaluate(() => window.scrollTo(0, 0)); await page.focus('body');
    let reached = await tabTo((a) => /^(Teilen|Share|Поділитися)|Zusammenfassung kopieren/.test(a.text), 'Teilen / copy');
    if (reached) {
      const a = await active(page);
      if (!/Zusammenfassung kopieren/.test(a.text)) {
        await s.press('Enter'); await page.waitForTimeout(200);
        let cur = await active(page); notes.push(`after opening Teilen, focus is on: "${cur.text}"`);
        if (!/Zusammenfassung kopieren/.test(cur.text)) { await s.press('ArrowDown'); cur = await active(page); }
        if (!/Zusammenfassung kopieren/.test(cur.text)) reached = await tabTo((x) => /Zusammenfassung kopieren/.test(x.text), 'menu item copy', 6);
      }
      if (reached) await s.press('Enter');
    }
    await page.waitForTimeout(400);
    const clip = await page.evaluate(() => navigator.clipboard.readText()).catch(() => ''); notes.push(`T4 keyboard: ${s.n - b4} presses; clipboard filled: ${clip.length > 50}`); ok &&= reached && clip.length > 50;
    if (errors.length) notes.push('console errors: ' + errors.slice(0, 2).join(' | '));
    record('T5 390 px keyboard only (T1-T4)', ok && t1ok && overflow <= 1, s.n, null, notes);
  } catch (e) { record('T5', false, s.n, null, [...notes, String(e).slice(0, 200)]); } await ctx.close(); }

// ---- T6: answer visible without scrolling at 390 px; Lernmodus has no KaTeX errors
{ const { ctx, page } = await fresh(browser, { width: 390 }); const notes = []; let ok = true;
  try {
    const ans = page.getByText(/günstig|gleich teuer/).first(); const y = (await ans.boundingBox())?.y ?? 99999; notes.push(`answer y=${Math.round(y)}px of 844`); if (y > 844) ok = false;
    await depth(page, 'Lernmodus').click(); await page.waitForTimeout(800);
    const err = await page.locator('.katex-error').count(); notes.push(`KaTeX errors: ${err}, rendered: ${await page.locator('.katex').count()}`); if (err) ok = false;
  } catch (e) { ok = false; notes.push(String(e).slice(0, 200)); }
  record('T6 answer-first at 390 px; Lernmodus KaTeX', ok, 1, null, notes); await ctx.close(); }

// ---- T7: §9.9 hard limits in Einfach at 1366x768, for de / en / uk
for (const [locale, hash] of [['de-DE', '#lang=de'], ['en-US', '#lang=en'], ['uk-UA', '#lang=uk']]) {
  const { ctx, page } = await fresh(browser, { width: 1366, height: 768, locale, hash }); const notes = []; let ok = true;
  try {
    const m = await page.evaluate(() => {
      // "main content" = the whole page minus header, footer, skip link and the closed Teilen menu
      const root = document.querySelector('#root') ?? document.body;
      const excluded = (el) => !!el.closest('header, footer, [role=menu], .skip, a[href^="#"]') || (el.matches?.('a[href^="#"]'));
      const vis = (el) => { const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
      const clone = root.cloneNode(true);
      clone.querySelectorAll('header, footer, [role=menu], .skip, a[href^="#"]').forEach((n) => n.remove());
      const words = (clone.innerText ?? clone.textContent ?? '').split(/\s+/).filter((w) => /\p{L}/u.test(w) && !/\d/.test(w)).length;
      const tips = [...document.querySelectorAll('.tip > button, .info-icon, .tip-trigger')].filter((e) => vis(e) && !excluded(e)).length;
      const badges = [...document.querySelectorAll('.prov')].filter(vis).length;
      const details = document.querySelectorAll('details').length;
      const buttons = [...root.querySelectorAll('button')].filter((e) => vis(e) && !excluded(e)).length;
      const els = [...root.querySelectorAll('button, input, h2, h3, p, li, div, span')].filter((e) => !excluded(e) && e.children.length === 0 && vis(e) && (e.innerText || e.value || '').trim().length > 0 && !e.closest('.sr-only'));
      const lowest = Math.max(0, ...els.map((e) => e.getBoundingClientRect().bottom));
      return { words, tips, badges, details, buttons, lowest: Math.round(lowest), lang: document.documentElement.lang };
    });
    notes.push(`${locale} (html lang=${m.lang}): tooltips ${m.tips} (<=1), badges ${m.badges} (0), details ${m.details} (0), buttons in main ${m.buttons} (<=6), words ${m.words} (<=120), lowest content y=${m.lowest}px (<=768)`);
    ok = m.tips <= 1 && m.badges === 0 && m.details === 0 && m.buttons <= 6 && m.words <= 120 && m.lowest <= 768;
  } catch (e) { ok = false; notes.push(String(e).slice(0, 200)); }
  record(`T7 Calm-UI limits in Einfach (${locale})`, ok, 0, null, notes); await ctx.close();
}

// ---- T8: brand link returns to Einfach from Detail and keeps the inputs
{ const { ctx, page } = await fresh(browser); const s = new Session(page); const notes = []; let ok = true;
  try {
    s.n++; await profitInput(page).click(); await profitInput(page).fill('123000'); await page.keyboard.press('Tab');
    await s.click(depth(page, 'Detail')); await page.waitForTimeout(300);
    const detailShown = (await page.locator('label', { hasText: /Langfristig/ }).count()) > 0; notes.push(`Detail visible (horizon tabs): ${detailShown}`);
    await s.click(page.locator('a', { hasText: /RechtsformCheck/ }).first()); await page.waitForTimeout(400);
    const einfach = await depth(page, 'Einfach').locator('input').isChecked(); const v = await profitInput(page).inputValue().catch(() => '');
    const stillDetail = (await page.locator('label', { hasText: /Langfristig/ }).count()) > 0;
    notes.push(`after brand click: Einfach checked ${einfach}, horizon tabs gone ${!stillDetail}, profit field "${v}"`);
    ok = detailShown && einfach && !stillDetail && /123/.test(v);
  } catch (e) { ok = false; notes.push(String(e).slice(0, 200)); }
  record('T8 brand link -> Einfach, inputs kept', ok, s.n, null, notes); await ctx.close(); }

// ---- T9: combobox keyboard
{ const { ctx, page } = await fresh(browser); const notes = []; let ok = true;
  try {
    const cb = page.getByRole('combobox').first();
    await cb.click(); await cb.fill(''); await page.keyboard.type('schoen'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
    const t = await body(page); const val = await cb.inputValue();
    const is360 = /360\s*%/.test(t) || /360/.test(val) || /Schönborn/.test(val); notes.push(`after "schoen"+Down+Enter: input "${val}", 360 % shown: ${is360}`); ok &&= is360;
    await cb.fill(''); await page.keyboard.type('b'); await page.waitForTimeout(250);
    const opts = (await page.getByRole('option').allInnerTexts()).map((x) => x.replace(NB, ' ')); notes.push(`options for "b": ${opts.join(' | ').slice(0, 160)}`);
    const noMin = !opts.some((x) => /Mindesthebesatz|Minimum|Мінімальн/i.test(x)); ok &&= noMin && opts.length > 0; notes.push(`"b" excludes Mindesthebesatz: ${noMin}`);
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    const open = await page.getByRole('option').count(); notes.push(`options after Esc: ${open}`); ok &&= open === 0;
    await page.keyboard.press('ArrowDown'); await page.waitForTimeout(150); const reopen = await page.getByRole('option').count(); await page.keyboard.press('Escape'); await page.waitForTimeout(150);
    notes.push(`ArrowDown reopens list (${reopen}), Esc closes again (${await page.getByRole('option').count()})`);
  } catch (e) { ok = false; notes.push(String(e).slice(0, 200)); }
  record('T9 combobox keyboard', ok, 0, null, notes); await ctx.close(); }

await browser.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} usability tasks passed`);
process.exit(failed ? 1 : 0);
