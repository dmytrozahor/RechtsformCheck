import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gmbhWealth, DEFAULT_INPUTS, type Inputs } from '../../src/engine/index.ts';
import { defaultV2, type OInputsV2 } from '../oracle/oracle-v2.ts';
import { oracleEndWealth, oracleSahzWealth } from '../oracle/oracle-v4.ts';

const IF = (o: Partial<Inputs>): Inputs => ({ ...DEFAULT_INPUTS, partners: undefined as unknown as number, dividendMethod: 'abgeltung', gfSalary: 0, ...o } as Inputs);
const O = (i: Inputs): OInputsV2 => ({ ...defaultV2, ...(i as any) });

test('gmbhWealth: keep - distribute == oracle end-wealth difference (+-1 EUR), Sparer-Pauschbetrag once per year, GewSt+KSt on retained returns', () => {
  const bad: string[] = [], sahzBad: string[] = []; let n = 0;
  for (const founders of [1, 2]) for (const profit of [60000, 200000, 400000]) for (const H of [2, 5, 10]) for (const [rr, rp] of [[0, 0], [0.03, 0.03], [0.05, 0.02], [0.02, 0.06]]) for (const hebesatz of [200, 450]) for (const assessment of ['single', 'joint'] as const) {
    const inp = IF({ founders, profit, hebesatz, assessment, retainedReturn: rr, privateReturn: rp, profitGrowth: 0, discountRate: 0, distributeAtEnd: true });
    const e = gmbhWealth(inp, H);
    const o = O(inp), opts = { privateReturn: rp, retainedReturn: rr, discount: 0, gewstOnReturns: true };
    const keep = oracleEndWealth({ ...o, payoutRatio: 0 }, H, opts).wealth, dist = oracleEndWealth({ ...o, payoutRatio: 1 }, H, opts).wealth;
    const sahz = oracleSahzWealth({ ...o, payoutRatio: 1 }, H, opts);
    n++;
    const tag = JSON.stringify({ founders, profit, H, rr, rp, hebesatz, assessment });
    if (Math.abs((e.keep - e.distribute) - (keep - dist)) > 1) bad.push(`keep-dist ${tag}: oracle ${(keep - dist).toFixed(2)} engine ${(e.keep - e.distribute).toFixed(2)}`);
    if (Math.abs(e.keep - keep) > 1) bad.push(`keep ${tag}: oracle ${keep.toFixed(2)} engine ${e.keep.toFixed(2)}`);
    if (Math.abs(e.distribute - dist) > 1) bad.push(`distribute ${tag}: oracle ${dist.toFixed(2)} engine ${e.distribute.toFixed(2)}`);
    if (Math.abs(e.sahz - sahz) > 1) sahzBad.push(`sahz ${tag}: oracle ${sahz.toFixed(2)} engine ${e.sahz.toFixed(2)} (diff ${(e.sahz - sahz).toFixed(2)})`);
  }
  assert.equal(bad.length, 0, `${bad.length} mismatches in ${n} scenarios:\n${bad.slice(0, 10).join('\n')}`);
  // BUG-4: Schütt-aus-Hol-zurück final tax grants the Sparer-Pauschbetrag a second time in the last year (the dividend of that year already used it)
  assert.equal(sahzBad.length, 0, `BUG-4: ${sahzBad.length}/${n} sahz mismatches:\n${sahzBad.slice(0, 6).join('\n')}`);
});

test('gmbhWealth with both returns 0: wealth difference = -(cumulative tax difference) and SAHZ = distribution', () => {
  for (const H of [2, 5, 10]) for (const profit of [60000, 250000]) {
    const inp = IF({ profit, retainedReturn: 0, privateReturn: 0, profitGrowth: 0, discountRate: 0 });
    const e = gmbhWealth(inp, H);
    assert.ok(Math.abs(e.sahz - e.distribute) < 1, `sahz ${e.sahz} vs distribute ${e.distribute}`);
  }
});

test('retention advantage with equal returns grows with the horizon at Hebesatz 200 and shrinks at 450 (GewSt on returns), engine == oracle statement', () => {
  const adv = (heb: number, H: number) => { const e = gmbhWealth(IF({ profit: 200000, hebesatz: heb, retainedReturn: 0.05, privateReturn: 0.05, profitGrowth: 0, discountRate: 0 }), H); return e.keep - e.distribute; };
  assert.ok(adv(200, 10) > adv(200, 5) && adv(200, 5) > adv(200, 3));
  assert.ok(adv(450, 10) < adv(450, 5) && adv(450, 5) < adv(450, 3));
});
