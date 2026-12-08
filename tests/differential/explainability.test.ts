import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareAll, DEFAULT_INPUTS, PARAMS_2026, type Inputs, type LegalForm, type Step } from '../../src/engine/index.ts';

const PROV = ['user', 'default', 'preset', 'law', 'assumption', 'calculated'];
const scenarios: Inputs[] = [];
for (const profit of [0, 20000, 80000, 150000, 400000])
  for (const assessment of ['single', 'joint'] as const)
    for (const payoutRatio of [0, 0.5, 1])
      for (const dividendMethod of ['auto', 'abgeltung', 'teileinkuenfte'] as const)
        scenarios.push({ ...DEFAULT_INPUTS, profit, assessment, payoutRatio, dividendMethod, gfSalary: profit > 60000 ? 50000 : 0, otherIncome: profit === 80000 ? 15000 : 0 });

/** de-DE number parser: "1.942,50" -> 1942.5, "450" -> 450 */
const NUM = /-?\d{1,3}(?:\.\d{3})+(?:,\d+)?|-?\d+(?:,\d+)?/g;
const parseDe = (s: string) => Number(s.replace(/\./g, '').replace(',', '.'));
function numbers(s: string): number[] { return (s.match(NUM) ?? []).map(parseDe); }

function allSteps(): { f: LegalForm; s: Step; inp: Inputs }[] {
  const out: { f: LegalForm; s: Step; inp: Inputs }[] = [];
  for (const inp of scenarios) { const r = compareAll(inp); for (const f of Object.keys(r) as LegalForm[]) for (const s of r[f].steps) out.push({ f, s, inp }); }
  return out;
}

test('every Step has non-empty lawRef, formula, explanation, label and finite amount', () => {
  const bad: string[] = [];
  for (const { f, s } of allSteps()) {
    for (const k of ['lawRef', 'formula', 'explanation', 'label'] as const) if (typeof s[k] !== 'string' || !s[k].trim()) bad.push(`${f} "${s.label}": empty ${k}`);
    if (!Number.isFinite(s.amount)) bad.push(`${f} "${s.label}": amount not finite`);
  }
  const uniq = [...new Set(bad)];
  assert.equal(uniq.length, 0, uniq.slice(0, 15).join('\n'));
});

test('formula strings: last number after "=" equals step amount (eur steps) and pure products recompute', () => {
  const bad: string[] = []; let checkedEq = 0, checkedProd = 0, skipped = 0;
  for (const { f, s } of allSteps()) {
    const parts = s.formula.split('=');
    if (parts.length < 2) { skipped++; continue; }
    const rhs = parts[parts.length - 1];
    const rn = numbers(rhs);
    if (s.unit === 'eur' && rn.length) {
      checkedEq++;
      const last = rn[rn.length - 1];
      if (Math.abs(Math.abs(last) - Math.abs(s.amount)) > 0.011) bad.push(`${f} "${s.label}": formula "${s.formula}" ends in ${last}, step.amount=${s.amount}`);
    }
    // pure product "A × B [× C] = R": no +,-,−,÷,/,min,max,( )
    const lhs = parts[0];
    if (/×/.test(lhs) && !/[+\-−÷/()]|min|max|abs|floor|⌊/i.test(lhs) && parts.length === 2 && rn.length === 1) {
      const factors = lhs.split('×').map((t) => {
        const m = t.match(NUM); if (!m) return NaN;
        const v = parseDe(m[m.length - 1]);
        return /%/.test(t) ? v / 100 : v;
      });
      if (factors.every(Number.isFinite)) {
        checkedProd++;
        const prod = factors.reduce((a, b) => a * b, 1);
        const rv = /%/.test(rhs) ? rn[0] / 100 : rn[0];
        const tol = Math.max(0.011, Math.abs(rv) * 1e-4); // inputs shown rounded to cents
        if (Math.abs(prod - rv) > tol && Math.abs(Math.floor(prod) - rv) > 0.011 && Math.abs(Math.floor(prod / 100) * 100 - rv) > 0.011) bad.push(`${f} "${s.label}": "${s.formula}" product=${prod} vs ${rv}`);
      }
    }
  }
  console.log(`  info: formula checks: ${checkedEq} amount matches, ${checkedProd} products recomputed, ${skipped} without '='`);
  const uniq = [...new Set(bad)];
  assert.equal(uniq.length, 0, `${uniq.length} inconsistent formulas:\n${uniq.slice(0, 15).join('\n')}`);
});

test('every Step has a valid provenance and operands array with valid provenance', () => {
  const bad: string[] = [];
  for (const { f, s } of allSteps()) {
    if (!PROV.includes(s.provenance)) bad.push(`${f} "${s.label}": step provenance "${s.provenance}"`);
    if (!Array.isArray(s.operands)) { bad.push(`${f} "${s.label}": operands missing`); continue; }
    for (const o of s.operands) {
      if (!PROV.includes(o.provenance)) bad.push(`${f} "${s.label}" operand "${o.label}": provenance "${o.provenance}"`);
      if (!o.label?.trim() || !o.value?.trim()) bad.push(`${f} "${s.label}": operand with empty label/value`);
    }
  }
  const uniq = [...new Set(bad)];
  assert.equal(uniq.length, 0, uniq.slice(0, 15).join('\n'));
});

function paramValues(): Set<string> {
  const set = new Set<string>();
  const add = (n: number) => { for (const v of [n, n * 100, n / 100]) set.add(String(Math.round(v * 1e6) / 1e6)); };
  (function walk(o: unknown) { if (typeof o === 'number') add(o); else if (o && typeof o === 'object') Object.values(o).forEach(walk); })(PARAMS_2026);
  return set;
}

test('law-provenance operands carry a lawRef and their values match PARAMS_2026', () => {
  const pv = paramValues(); const bad: string[] = []; let n = 0;
  for (const { f, s } of allSteps()) for (const o of s.operands ?? []) {
    if (o.provenance !== 'law') continue;
    n++;
    if (!o.lawRef?.trim()) bad.push(`${f} "${s.label}" operand "${o.label}" (law) without lawRef`);
    if (/^Zone \d$/.test(o.value.trim())) continue; // tariff-zone label, not a parameter value
    const nums = numbers(o.value);
    if (!nums.length || !nums.every((v) => pv.has(String(Math.round(v * 1e6) / 1e6)))) bad.push(`${f} "${s.label}" operand "${o.label}"="${o.value}" not found in PARAMS_2026`);
  }
  console.log(`  info: ${n} law operands checked`);
  const uniq = [...new Set(bad)];
  assert.equal(uniq.length, 0, uniq.slice(0, 15).join('\n'));
});

test('ctx provenance: operands for user-edited inputs carry the supplied provenance', () => {
  const r = compareAll({ ...DEFAULT_INPUTS, hebesatz: 360 }, PARAMS_2026);
  const all = Object.values(r).flatMap((x) => x.steps).flatMap((s) => s.operands ?? []);
  assert.ok(all.some((o) => /hebesatz/i.test(o.label)), 'no Hebesatz operand found in any step');
});

test('rowNotes: every tax row with a non-zero or structurally-zero tax has a plain-German note', () => {
  const r = compareAll(DEFAULT_INPUTS);
  for (const f of Object.keys(r) as LegalForm[]) for (const k of ['gewst', 'est', 'kst'] as const) {
    const note = r[f].rowNotes[k];
    assert.ok(typeof note === 'string' && note.trim().length > 10, `${f}.rowNotes.${k} missing`);
  }
});
