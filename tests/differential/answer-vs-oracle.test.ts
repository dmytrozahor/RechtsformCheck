import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze, answerSentence, DEFAULT_INPUTS, type Inputs } from '../../src/engine/index.ts';
import { oracleEuGewerbe, oracleFreiberufler, oraclePersG } from '../oracle/oracle.ts';
import { defaultV2, bruteForceSalary, oracleGmbhGroup, type OInputsV2 } from '../oracle/oracle-v2.ts';

const IF = (o: Partial<Inputs>): Inputs => ({ ...DEFAULT_INPUTS, partners: undefined as unknown as number, ...o });
const O = (i: Inputs): OInputsV2 => ({ ...defaultV2, ...(i as any), partners: i.founders } as OInputsV2);
const NAME: Record<string, RegExp> = { EU_GEWERBE: /Einzelunternehmen/, EU_FREIBERUF: /Einzelpraxis/, PERSG: /Personengesellschaft/, GMBH: /GmbH/ };

/** Cheapest eligible form by the oracle, with the GmbH at its salary-optimized total (brute force, 100 EUR grid). */
function oracleCheapest(i: Inputs) {
  const o = O(i);
  const gm = bruteForceSalary(o, { maxShare: 0.5 }); // default optimizer mode: Faustregel, total GF pay <= 50 % of profit
  const gmbhOpt = Math.min(oracleGmbhGroup(o).totalTax, gm.best1); // user's own salary or the constrained optimum
  const other = i.founders === 1
    ? (i.activity === 'freiberuflich' ? { f: 'EU_FREIBERUF', t: oracleFreiberufler(o).totalTax } : { f: 'EU_GEWERBE', t: oracleEuGewerbe(o).totalTax })
    : { f: 'PERSG', t: i.activity === 'freiberuflich' ? oracleFreiberufler({ ...o, profit: o.profit / i.founders }).totalTax * i.founders : oraclePersG({ ...o, partners: i.founders }).totalTax };
  return { other, gmbhOpt, best: gmbhOpt < other.t ? 'GMBH' : other.f, margin: Math.abs(gmbhOpt - other.t) };
}

test('answer sentence recommends the oracle-cheapest form including the salary-optimized GmbH (conservative mode)', () => {
  const bad: string[] = []; let n = 0;
  for (const founders of [1, 2, 3]) for (const profit of [30000, 70000, 120000, 200000, 350000]) for (const activity of ['gewerblich', 'freiberuflich'] as const) for (const payoutRatio of [0.5, 1]) for (const hebesatz of [360, 450]) {
    const inp = IF({ founders, profit, activity, payoutRatio, hebesatz });
    const s = answerSentence(inp, analyze(inp));
    const o = oracleCheapest(inp);
    n++;
    if (o.margin < 1) continue; // tie
    // first form named after "ist"/"sind" is the recommendation
    const head = s.split(/günstiger|gleich teuer/)[0];
    const named = Object.entries(NAME).filter(([, re]) => re.test(head)).map(([k]) => k);
    if (!named.includes(o.best)) bad.push(`${JSON.stringify({ founders, profit, activity, payoutRatio, hebesatz })}: oracle best ${o.best} (other ${o.other.t.toFixed(0)} vs GmbH optimized ${o.gmbhOpt.toFixed(0)}), sentence "${s.slice(0, 110)}"`);
  }
  assert.equal(bad.length, 0, `${bad.length}/${n} contradict the oracle (answer must consider the salary-optimized GmbH):\n${bad.slice(0, 8).join('\n')}`);
});
