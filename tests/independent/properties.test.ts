import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estGrund, estSplitting, oracleCompareAll, oracleEuGewerbe, oracleFreiberufler, oracleGmbh, oraclePersG, defaultInputs, type OInputs } from '../oracle/oracle.ts';

const I = (o: Partial<OInputs> = {}): OInputs => ({ ...defaultInputs, ...o });

test('ESt monotone non-decreasing (every euro 0..600 000), Grundtarif and Splitting', () => {
  let pg = 0, ps = 0;
  for (let x = 0; x <= 600000; x++) {
    const g = estGrund(x), s = estSplitting(x);
    assert.ok(g >= pg, `grund not monotone at ${x}`); assert.ok(s >= ps, `splitting not monotone at ${x}`);
    pg = g; ps = s;
  }
});

test('ESt continuity at zone boundaries (jump <= 1 EUR)', () => {
  for (const [a, b] of [[12348, 12349], [17799, 17800], [69878, 69879], [277825, 277826]]) {
    assert.ok(Math.abs(estGrund(b) - estGrund(a)) <= 1, `jump at ${a}/${b}: ${estGrund(a)} -> ${estGrund(b)}`);
  }
});

test('marginal rate within [0, 0.45] (1000-euro windows, floor tolerance)', () => {
  for (let x = 0; x <= 600000; x += 250) {
    const r = (estGrund(x + 1000) - estGrund(x)) / 1000;
    assert.ok(r >= 0 && r <= 0.45 + 0.001, `rate ${r} at ${x}`);
  }
});

test('Splitting == 2*ESt(z/2) and never exceeds Grundtarif at same zvE', () => {
  for (let z = 0; z <= 600000; z += 137) {
    assert.equal(estSplitting(z), 2 * estGrund(Math.floor(z / 2)));
    assert.ok(estSplitting(z) <= estGrund(z), `splitting > grund at ${z}`);
  }
});

const hebs = [200, 360, 400, 435, 450, 580];
const profits: number[] = []; for (let p = 0; p <= 500000; p += 2500) profits.push(p);

test('totals >= 0 and components >= 0 for all forms', () => {
  for (const h of hebs) for (const p of profits) for (const a of ['single', 'joint'] as const) for (const pay of [0, 0.5, 1]) {
    const all = oracleCompareAll(I({ profit: p, hebesatz: h, assessment: a, payoutRatio: pay, gfSalary: p > 60000 ? 60000 : 0 }));
    for (const r of Object.values(all)) {
      assert.ok(r.totalTax >= -1e-9, `${r.form} total<0 @${p}/${h}`);
      for (const k of ['gewst', 'est', 'soliEst', 'kst', 'soliKst', 'abgeltung', 'soliAbgeltung', 'par35Credit'] as const) assert.ok(r[k] >= -1e-9, `${r.form}.${k}<0`);
    }
  }
});

test('GewSt = 0 for EU_GEWERBE and PERSG below Freibetrag 24 500', () => {
  for (let p = 0; p < 24500; p += 100) for (const h of hebs) {
    assert.equal(oracleEuGewerbe(I({ profit: p, hebesatz: h })).gewst, 0);
    assert.equal(oraclePersG(I({ profit: p, hebesatz: h })).gewst, 0);
  }
});

test('§35 credit <= GewSt and <= 4 x Messbetrag (EU and PersG)', () => {
  for (const h of hebs) for (const p of profits) for (const a of ['single', 'joint'] as const) for (const oi of [0, 30000]) {
    for (const r of [oracleEuGewerbe(I({ profit: p, hebesatz: h, assessment: a, otherIncome: oi })), oraclePersG(I({ profit: p, hebesatz: h, assessment: a, otherIncome: oi }))]) {
      assert.ok(r.par35Credit <= r.gewst + 1e-9, `${r.form} credit>gewst`);
      assert.ok(r.par35Credit <= 4 * r.messbetrag + 1e-9, `${r.form} credit>4*mb`);
    }
  }
});

test('Freiberufler total <= EU_GEWERBE total for Hebesatz >= 448 (strict)', () => {
  // Credit = 4*Messbetrag at most; GewSt - credit >= (H/100-4)*Mb. Soli saving from the credit is <= 0.119*credit
  // (Milderungszone) => break-even Hebesatz is 4/(1-0.119)... i.e. H/100 - 4 >= 0.476 => H >= 447.6.
  for (const h of [448, 450, 500, 580]) for (const p of profits) for (const a of ['single', 'joint'] as const) for (const oi of [0, 40000]) {
    const g = oracleEuGewerbe(I({ profit: p, hebesatz: h, assessment: a, otherIncome: oi })).totalTax;
    const f = oracleFreiberufler(I({ profit: p, hebesatz: h, assessment: a, otherIncome: oi })).totalTax;
    assert.ok(f <= g + 1e-6, `Freiberufler ${f} > Gewerbe ${g} @${p}/${h}/${a}/${oi}`);
  }
});

test('Freiberufler vs Gewerbe for 400 <= Hebesatz < 448: excess bounded by Soli-Milderung effect', () => {
  // Documented finding: at H in [400,448) the Soli reduction (up to 11.9 % of the credit) can exceed the
  // residual GewSt (H/100-4)*Mb, so Gewerbe can be marginally CHEAPER than Freiberufler. Bound it.
  let violations = 0;
  for (const h of [400, 420, 435]) for (const p of profits) for (const a of ['single', 'joint'] as const) {
    const g = oracleEuGewerbe(I({ profit: p, hebesatz: h, assessment: a }));
    const f = oracleFreiberufler(I({ profit: p, hebesatz: h, assessment: a }));
    if (f.totalTax > g.totalTax + 1e-6) violations++;
    assert.ok(f.totalTax - g.totalTax <= 0.119 * 4 * g.messbetrag + 1e-6, `unexpected excess @${p}/${h}`);
  }
  console.log(`  info: ${violations} grid points with 400<=H<448 where Gewerbe < Freiberufler (Soli effect)`);
});

test('higher Hebesatz never lowers total (H >= 400, all forms)', () => {
  const hs = [400, 435, 450, 500, 580, 900];
  for (const p of profits) for (const a of ['single', 'joint'] as const) for (const pay of [0, 1]) {
    let prev: Record<string, number> | null = null;
    for (const h of hs) {
      const all = oracleCompareAll(I({ profit: p, hebesatz: h, assessment: a, payoutRatio: pay, otherIncome: 20000 }));
      const cur = Object.fromEntries(Object.values(all).map((r) => [r.form, r.totalTax]));
      if (prev) for (const k of Object.keys(cur)) assert.ok(cur[k] >= prev[k] - 1e-6, `${k} dropped ${prev[k]} -> ${cur[k]} @${p}, H=${h}`);
      prev = cur;
    }
  }
});

test('higher Hebesatz < 400: GmbH/Freiberufler never drop; Gewerbe/PersG drop at most 11.9 % of added GewSt (Soli on ESt after credit)', () => {
  const hs = [200, 250, 300, 360, 399];
  for (const p of profits) for (const a of ['single', 'joint'] as const) {
    for (let k = 1; k < hs.length; k++) {
      const lo = oracleCompareAll(I({ profit: p, hebesatz: hs[k - 1], assessment: a }));
      const hi = oracleCompareAll(I({ profit: p, hebesatz: hs[k], assessment: a }));
      assert.ok(hi.GMBH.totalTax >= lo.GMBH.totalTax - 1e-6);
      assert.ok(hi.EU_FREIBERUF.totalTax >= lo.EU_FREIBERUF.totalTax - 1e-6);
      for (const f of ['EU_GEWERBE', 'PERSG'] as const) {
        const dG = hi[f].gewst - lo[f].gewst;
        assert.ok(hi[f].totalTax - lo[f].totalTax >= -0.119 * dG - 1e-6, `${f} @${p} ${hs[k - 1]}->${hs[k]}`);
      }
    }
  }
});

test('GmbH payoutRatio 0 => zero personal capital-income tax (all methods)', () => {
  for (const m of ['auto', 'abgeltung', 'teileinkuenfte'] as const) for (const p of profits) for (const a of ['single', 'joint'] as const) {
    const r = oracleGmbh(I({ profit: p, payoutRatio: 0, dividendMethod: m, assessment: a, gfSalary: 0 }));
    assert.equal(r.abgeltung, 0); assert.equal(r.soliAbgeltung, 0); assert.equal(r.est, 0); assert.equal(r.soliEst, 0);
    assert.ok(Math.abs(r.retainedInCompany - (r.dividend + r.retainedInCompany)) < 1e-9);
  }
});

test('GmbH auto method <= both explicit methods', () => {
  for (const h of hebs) for (const p of profits) for (const a of ['single', 'joint'] as const) for (const pay of [0.5, 1]) for (const s of [0, 60000]) {
    if (s > p) continue;
    const base = I({ profit: p, hebesatz: h, assessment: a, payoutRatio: pay, gfSalary: s });
    const au = oracleGmbh({ ...base, dividendMethod: 'auto' }).totalTax;
    const ab = oracleGmbh({ ...base, dividendMethod: 'abgeltung' }).totalTax;
    const te = oracleGmbh({ ...base, dividendMethod: 'teileinkuenfte' }).totalTax;
    assert.ok(au <= ab + 1e-9 && au <= te + 1e-9, `auto ${au} > min(${ab},${te}) @${p}`);
  }
});
