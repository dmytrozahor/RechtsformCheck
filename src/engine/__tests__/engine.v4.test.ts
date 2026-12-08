import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_INPUTS, TaxParamsProvider, PARAMS_2026, compareAll, project, runOptimizer, rankMeasures, analyze, runFinancing, gmbhWealth, privateReturnOf, GewinnverwendungMeasure, rate34aForYear,
  ShareholderLoanMeasure, BankLoanMeasure, Par34aMeasure, SchuettAusHolZurueckMeasure, FINANCING_IDS,
  type Inputs,
} from '../index';
import { defaultV2, type OInputsV2 } from '../../../tests/oracle/oracle-v2';
import { gmbhWithShareholderLoan, gmbhEquityCase, bankLoanGmbh, gmbhMarginalCompanyRate, schuettAusHolZurueck, par34a, rate34a } from '../../../tests/oracle/oracle-v4';
import { oracleGmbhGroup } from '../../../tests/oracle/oracle-v2';
import { oracleEndWealth, oracleSahzWealth } from '../../../tests/oracle/oracle-v4';

const inp = (o: Partial<Inputs> = {}): Inputs => ({ ...DEFAULT_INPUTS, ...o });
const near = (a: number, b: number, tol = 0.011, msg = '') => assert.ok(Math.abs(a - b) <= tol, `${msg} expected ${b}, got ${a}`);
const toEngine = (o: OInputsV2, extra: Partial<Inputs> = {}): Inputs => ({ ...DEFAULT_INPUTS, ...(o as unknown as Partial<Inputs>), ...extra });
const mc = (i: Inputs, focus: 'GMBH' | 'EU_GEWERBE' | 'EU_FREIBERUF' | 'PERSG' = 'GMBH') => ({ params: PARAMS_2026, provider: TaxParamsProvider, focus });

describe('§9.6 Finanzierung: §34a steps in params', () => {
  it('rate table by year (law)', () => {
    const exp: Record<number, number> = { 2026: .2825, 2027: .2825, 2028: .27, 2029: .27, 2030: .26, 2031: .26, 2032: .25, 2040: .25 };
    for (const [y, r] of Object.entries(exp)) {
      assert.equal(rate34aForYear(+y), r);
      assert.equal(TaxParamsProvider.forYear(+y).par34a.rate, r);
      assert.equal(rate34a(+y), r);
    }
    assert.equal(PARAMS_2026.par34a.nachsteuer, 0.25);
    assert.equal(PARAMS_2026.gewst.hinzurechnung.freibetrag, 200000);
  });
});

describe('§9.6 Gesellschafterdarlehen vs. oracle', () => {
  it('GmbH total with loan interest equals the oracle (N = 1, 2, 3)', () => {
    for (const founders of [1, 2, 3]) for (const profit of [60000, 150000, 400000]) for (const payoutRatio of [0.5, 1]) for (const [loan, rate] of [[100000, 0.05], [300000, 0.06]]) {
      const o: OInputsV2 = { ...defaultV2, profit, founders, payoutRatio };
      const e = toEngine(o, { shareholderLoanInterest: loan * rate });
      near(compareAll(e).GMBH.totalTax, gmbhWithShareholderLoan(o, loan, rate).totalTax, 0.02, `${founders}/${profit}/${payoutRatio}/${loan}`);
    }
  });
  it('no financing: identical to base case and equity case', () => {
    for (const founders of [1, 2]) for (const profit of [40000, 150000]) {
      const o: OInputsV2 = { ...defaultV2, profit, founders };
      near(compareAll(toEngine(o)).GMBH.totalTax, oracleGmbhGroup(o).totalTax, 0.02);
      near(compareAll(toEngine(o)).GMBH.totalTax, gmbhEquityCase(o).totalTax, 0.02);
    }
  });
  it('capitalNeed 0: financing measures do not apply and the comparison is unchanged', () => {
    const base = inp({ profit: 100000 });
    const ids = runFinancing(base).map((m) => m.id);
    assert.ok(!ids.includes('gesellschafterdarlehen') && !ids.includes('bankdarlehen'));
    near(compareAll(inp({ profit: 100000, capitalNeed: 0, loanShare: 1 })).GMBH.totalTax, compareAll(base).GMBH.totalTax, 1e-9);
  });
  it('Hinzurechnung: none up to 200 000 interest, 25 % of the excess above', () => {
    const run = (loan: number, rate: number) => {
      const i = inp({ profit: 900000, capitalNeed: loan, loanShare: 1, loanInterestRate: rate });
      return new ShareholderLoanMeasure().evaluate(i, mc(i)).facts!.hinzurechnung;
    };
    assert.equal(run(2000000, 0.1), 0);
    near(run(3000000, 0.1), 25000, 1e-6);
    assert.equal(run(100000, 0.05), 0);
  });
  it('measure effect = equity total − loan total and Anwenden sets the interest', () => {
    const i = inp({ profit: 150000, capitalNeed: 300000, loanShare: 1, loanInterestRate: 0.05 });
    const m = new ShareholderLoanMeasure().evaluate(i, mc(i));
    near(m.effect, m.facts!.totalEquity - m.facts!.totalLoan, 0.011);
    near(m.changes!.shareholderLoanInterest as number, 15000, 1e-9);
    assert.ok(m.warnings.some((w) => /Fremdvergleich|fremdüblich/.test(w)));
    near(compareAll({ ...i, ...m.changes }).GMBH.totalTax, m.facts!.totalLoan, 0.011);
  });
});

describe('§9.6 Bankdarlehen', () => {
  it('GmbH: marginal company rate and after-tax cost r(1-s) match the oracle', () => {
    for (const hebesatz of [200, 360, 450, 580]) {
      const i = inp({ profit: 300000, hebesatz, capitalNeed: 500000, bankShare: 1, loanShare: 0, bankInterestRate: 0.06 });
      const m = new BankLoanMeasure().evaluate(i, mc(i, 'GMBH'));
      const o = bankLoanGmbh({ ...defaultV2, profit: 300000, hebesatz }, 500000, 0.06);
      near(m.facts!.marginalRate, o.marginalCompanyRate, 1e-9);
      near(m.facts!.marginalRate, gmbhMarginalCompanyRate(hebesatz), 1e-9);
      near(m.facts!.afterTaxCostRate, o.afterTaxCostRate, 1e-9);
    }
  });
  it('above the Freibetrag the saving shrinks (Hinzurechnung)', () => {
    const f = (loan: number) => {
      const i = inp({ profit: 2000000, capitalNeed: loan, bankShare: 1, loanShare: 0, bankInterestRate: 0.1 });
      return new BankLoanMeasure().evaluate(i, mc(i, 'GMBH')).facts!.marginalRate;
    };
    assert.ok(f(4000000) < f(2000000));
  });
  it('is informational (not a Sparhebel)', () => {
    const i = inp({ profit: 150000, capitalNeed: 300000, bankShare: 1, loanShare: 0 });
    assert.equal(new BankLoanMeasure().evaluate(i, mc(i, 'EU_GEWERBE')).informational, true);
  });
});

describe('§9.6 Schütt-aus-Hol-zurück', () => {
  it('never cheaper than retention in the current year; matches the oracle extra tax', () => {
    for (const founders of [1, 2]) for (const profit of [20000, 80000, 150000, 400000]) for (const dividendMethod of ['abgeltung', 'teileinkuenfte', 'auto'] as const) {
      const i = inp({ profit, founders, dividendMethod });
      const m = new SchuettAusHolZurueckMeasure().evaluate(i, mc(i));
      assert.ok(m.facts!.extraTax >= -1e-9, `${founders}/${profit}/${dividendMethod}`);
      const o = schuettAusHolZurueck({ ...defaultV2, profit, founders, dividendMethod } as OInputsV2, oracleGmbhGroup);
      near(m.facts!.extraTax, o.extraTax, 0.02);
    }
  });
});

describe('§9.6 §34a', () => {
  it('now-tax and Nachversteuerung match the oracle', () => {
    const i = inp({ profit: 200000, retention34a: 0.5 });
    const m = new Par34aMeasure().evaluate(i, mc(i, 'EU_GEWERBE'));
    const o = par34a(m.facts!.retained);
    near(m.facts!.nowTax, o.nowTax, 0.01);
    near(m.facts!.nachversteuerung, o.nachversteuerung, 0.01);
    near(m.facts!.breakEvenRate, 0.2825 * 1.055, 1e-12);
  });
  it('is applicable for EU and PersG, informational, and warns below the break-even marginal rate', () => {
    const low = inp({ profit: 40000, retention34a: 0.5 });
    const m = new Par34aMeasure().evaluate(low, mc(low, 'EU_GEWERBE'));
    assert.equal(m.informational, true);
    assert.ok(m.warnings.length > 0);
    const two = inp({ profit: 200000, founders: 2 });
    assert.equal(new Par34aMeasure().evaluate(two, mc(two, 'PERSG')).form, 'PERSG');
  });
  it('multi-year view uses the year-specific rate (long horizon differs from 10 x the first year)', () => {
    const i = inp({ profit: 200000, profitGrowth: 0, discountRate: 0 });
    const m = new Par34aMeasure().evaluate(i, mc(i, 'EU_GEWERBE'));
    const f = m.facts!;
    const first = f.normalTax - f.nowTax;
    assert.ok(Math.abs(m.effects.long.cumulative - (10 * first - f.nachversteuerung * 10)) > 1, 'later, lower §34a rates must change the result');
  });
});

describe('§9.6 retainedReturn in the projection', () => {
  it('0 % is the base case; > 0 adds company tax on the return and grows the retained amount', () => {
    const i = inp({ profit: 150000, payoutRatio: 0, distributeAtEnd: false });
    const a = project(i, 5).byForm.GMBH, b = project({ ...i, retainedReturn: 0.04 }, 5).byForm.GMBH;
    assert.ok(b.total > a.total);
    assert.ok(b.retainedSum > a.retainedSum);
    near(project({ ...i, retainedReturn: 0 }, 5).byForm.GMBH.total, a.total, 1e-9);
    assert.equal(project({ ...i, retainedReturn: 0.04 }, 1).byForm.GMBH.total, project(i, 1).byForm.GMBH.total);
  });
});

describe('§9.6 registry and ranking', () => {
  it('financing measures are registered and never ranked as Sparhebel', () => {
    const i = inp({ profit: 150000, capitalNeed: 300000, loanShare: 0.5, bankShare: 0.3 });
    const ms = [...runOptimizer(i), ...runFinancing(i)];
    for (const id of FINANCING_IDS) assert.ok(ms.some((m) => m.id === id), id);
    const c = analyze(i);
    const r = rankMeasures(ms, Object.fromEntries(c.eligible.map((f) => [f, c.results[f].totalTax])), c.eligible, c.cheapest);
    for (const t of [...r.top, ...r.others]) assert.ok(!t.m.informational, t.m.id);
  });
});

describe('§9.6 Vermögensvorteil (Barwert des Endvermögens)', () => {
  const m = (i: Inputs) => ({ params: PARAMS_2026, provider: TaxParamsProvider, focus: 'GMBH' as const, i });
  it('with all returns = 0 the wealth difference equals the cumulative tax difference (all three measures)', () => {
    for (const distributeAtEnd of [true, false]) for (const profit of [60000, 150000]) for (const founders of [1, 2]) {
      const i = inp({ profit, founders, distributeAtEnd, retainedReturn: 0, privateReturn: 0, discountRate: 0, retention34a: 0.5 });
      for (const id of ['gewinnverwendung', 'schuett-aus-hol-zurueck', '34a']) {
        const r = runFinancing(i).find((x) => x.id === id)!;
        assert.ok(r.wealth, id);
        near(r.wealth!.medium.advantage, r.effects.medium.cumulative, 0.05, `${id} 5y ${profit}/${founders}/${distributeAtEnd}`);
        near(r.wealth!.long.advantage, r.effects.long.cumulative, 0.05, `${id} 10y ${profit}/${founders}/${distributeAtEnd}`);
      }
    }
  });
  it('hand-checked 2-year example (profit 100 000, Hebesatz 400, Abgeltung, 4 % returns)', () => {
    // company after tax A = 100 000 - GewSt 14 000 - KSt 15 000 - Soli 825 = 70 175; dividend tax = 25 % x (A - 1 000) x 1.055 = 18 244,91
    // Ausschüttung: Q1 = N + 4 % x N x (1 - 26,375 %) + N with N = 51 930,09  -> 105 389,53
    // Thesaurierung: pool = A + 4 % x A x (1 - 29,825 %) + A = 142 319,81; final tax 25 % x (pool - 1 000) x 1.055 = 37 273,10 -> 105 046,71
    const i = inp({ profit: 100000, hebesatz: 400, founders: 1, gfSalary: 0, dividendMethod: 'abgeltung', retainedReturn: 0.04, privateReturn: 0.04, profitGrowth: 0, discountRate: 0, distributeAtEnd: true });
    const w = gmbhWealth(i, 2);
    near(w.distribute, 105389.53, 0.02, 'distribute');
    near(w.keep, 105046.71, 0.02, 'keep');
  });
  it('privateReturn defaults to retainedReturn and can be set independently', () => {
    assert.equal(privateReturnOf(inp({ retainedReturn: 0.03 })), 0.03);
    assert.equal(privateReturnOf(inp({ retainedReturn: 0.03, privateReturn: 0 })), 0);
    const a = new GewinnverwendungMeasure().evaluate(inp({ profit: 150000, retainedReturn: 0.03, privateReturn: 0 }), m(inp()));
    const b = new GewinnverwendungMeasure().evaluate(inp({ profit: 150000, retainedReturn: 0.03 }), m(inp()));
    assert.ok(a.wealth!.long.advantage > b.wealth!.long.advantage, 'lower private return favours retention');
  });
  it('higher retention return favours Thesaurierung monotonically', () => {
    const v = (r: number) => new GewinnverwendungMeasure().evaluate(inp({ profit: 150000, retainedReturn: r, privateReturn: 0.03 }), m(inp())).wealth!.long.advantage;
    assert.ok(v(0.06) > v(0.03) && v(0.03) > v(0));
  });
});

describe('§9.6 end wealth vs. independent oracle (Abgeltung, GewSt on returns)', () => {
  it('Thesaurierung - Ausschüttung and Schütt-aus-Hol-zurück - Thesaurierung match', () => {
    for (const [profit, rr, pr] of [[150000, 0.03, 0.03], [200000, 0.05, 0.05], [80000, 0.04, 0.02]] as const) for (const H of [2, 5, 10]) {
      const o = { ...defaultV2, profit, dividendMethod: 'abgeltung' } as OInputsV2;
      const op = { privateReturn: pr, retainedReturn: rr, discount: 0, gewstOnReturns: true };
      const keep = oracleEndWealth({ ...o, payoutRatio: 0 }, H, op).wealth, pay = oracleEndWealth({ ...o, payoutRatio: 1 }, H, op).wealth;
      const w = gmbhWealth(inp({ profit, dividendMethod: 'abgeltung', retainedReturn: rr, privateReturn: pr, profitGrowth: 0, discountRate: 0 }), H);
      near(w.keep - w.distribute, keep - pay, 0.05, `keep-pay ${profit}/${H}`);
      near(w.sahz - w.keep, oracleSahzWealth(o, H, op) - keep, 0.05, `sahz-keep ${profit}/${H}`);
    }
  });
});
