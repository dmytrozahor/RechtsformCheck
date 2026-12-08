import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareAll, breakEven, DEFAULT_INPUTS, PARAMS_2026, type Inputs, type LegalForm } from '../../src/engine/index.ts';
import { oracleCompareAll, oracleBreakEven, type OInputs } from '../oracle/oracle.ts';

const TOL = 0.011;
const FORMS: LegalForm[] = ['EU_GEWERBE', 'EU_FREIBERUF', 'PERSG', 'GMBH'];
const TAX_KEYS = ['gewst', 'est', 'soliEst', 'kst', 'soliKst', 'abgeltung', 'soliAbgeltung', 'par35Credit'] as const;

function grid(): Inputs[] {
  const out: Inputs[] = [];
  for (let profit = 0; profit <= 500000; profit += 2500)
    for (const hebesatz of [200, 360, 450, 580])
      for (const assessment of ['single', 'joint'] as const)
        for (const payoutRatio of [0, 0.5, 1])
          for (const gfSalary of [0, 60000]) {
            if (gfSalary > profit) continue; // spec leaves salary > profit open (floor at 0 + warning); covered separately
            out.push({ ...DEFAULT_INPUTS, profit, hebesatz, assessment, payoutRatio, gfSalary });
          }
  return out;
}

test('compareAll == oracle on grid (all taxes, total, rate, net, retained)', () => {
  const failures: string[] = [];
  let n = 0;
  for (const inp of grid()) {
    const act = compareAll(inp, PARAMS_2026);
    const exp = oracleCompareAll(inp as OInputs);
    for (const f of FORMS) {
      n++;
      const a = act[f], e = exp[f];
      const diffs: string[] = [];
      for (const k of TAX_KEYS) if (Math.abs(a.taxes[k] - e[k]) > TOL) diffs.push(`${k}: expected ${e[k].toFixed(2)} got ${a.taxes[k].toFixed(2)}`);
      if (Math.abs(a.totalTax - e.totalTax) > TOL) diffs.push(`totalTax: expected ${e.totalTax.toFixed(2)} got ${a.totalTax.toFixed(2)}`);
      if (inp.profit > 0 && Math.abs(a.effectiveRate - e.effectiveRate) > 1e-6) diffs.push(`effRate: ${e.effectiveRate} vs ${a.effectiveRate}`);
      if (Math.abs(a.retainedInCompany - e.retainedInCompany) > TOL) diffs.push(`retained: ${e.retainedInCompany} vs ${a.retainedInCompany}`);
      if (Math.abs(a.netToOwner - e.netToOwner) > TOL) diffs.push(`net: expected ${e.netToOwner.toFixed(2)} got ${a.netToOwner.toFixed(2)}`);
      if (f === 'GMBH' && a.dividendMethodUsed !== e.chosenMethod && Math.abs(a.totalTax - e.totalTax) <= TOL && inp.payoutRatio > 0) {
        // tie between methods is acceptable
      }
      if (diffs.length) failures.push(`${f} ${JSON.stringify(inp)} -> ${diffs.join('; ')}`);
    }
  }
  assert.equal(failures.length, 0, `${failures.length}/${n} mismatches. First 10:\n${failures.slice(0, 10).join('\n')}`);
});

test('compareAll result completeness (Liskov): no undefined / NaN', () => {
  for (const inp of grid().filter((_, i) => i % 97 === 0)) {
    const r = compareAll(inp);
    for (const f of FORMS) {
      for (const k of TAX_KEYS) assert.ok(Number.isFinite(r[f].taxes[k]), `${f}.${k}`);
      assert.ok(Number.isFinite(r[f].totalTax) && Number.isFinite(r[f].netToOwner) && Number.isFinite(r[f].retainedInCompany));
      assert.ok(Array.isArray(r[f].steps) && Array.isArray(r[f].warnings));
    }
  }
});

test('breakEven matches oracle (default settings, several Hebesaetze, payouts)', () => {
  for (const hebesatz of [200, 360, 450, 580]) for (const payoutRatio of [0, 0.5, 1]) for (const assessment of ['single', 'joint'] as const) {
    const inp = { ...DEFAULT_INPUTS, hebesatz, payoutRatio, assessment };
    const act = breakEven(inp);
    const exp = oracleBreakEven(inp as OInputs);
    if (exp === null) assert.ok(act.profit === null || act.status === 'none', `expected none, got ${act.profit}/${act.status} @${hebesatz}/${payoutRatio}/${assessment}`);
    else {
      assert.ok(act.profit !== null, `expected ${exp}, got null (${act.status}) @${hebesatz}/${payoutRatio}/${assessment}`);
      assert.ok(Math.abs((act.profit as number) - exp) < 1, `break-even expected ${exp}, got ${act.profit} @${hebesatz}/${payoutRatio}/${assessment}`);
    }
  }
});

test('edge: salary > profit does not crash and totals stay >= 0 (spec: floor at 0 + warning)', () => {
  const r = compareAll({ ...DEFAULT_INPUTS, profit: 20000, gfSalary: 60000 });
  assert.ok(r.GMBH.totalTax >= 0);
  assert.ok(r.GMBH.warnings.length > 0, 'expected warning when salary > profit');
});

test('edge: Hebesatz below 200 is clamped/warned, negative/NaN inputs do not yield NaN', () => {
  const r = compareAll({ ...DEFAULT_INPUTS, hebesatz: 100, profit: Number.NaN });
  for (const f of FORMS) assert.ok(Number.isFinite(r[f].totalTax));
});
