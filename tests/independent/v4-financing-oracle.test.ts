import { test } from 'node:test';
import assert from 'node:assert/strict';
import { oracleGmbhGroup, defaultV2, type OInputsV2 } from '../oracle/oracle-v2.ts';
import { rate34a, gmbhWithShareholderLoan, gmbhEquityCase, bankLoanGmbh, gmbhMarginalCompanyRate, schuettAusHolZurueck, par34a, par34aBreakEvenMarginalRate } from '../oracle/oracle-v4.ts';

const V = (o: Partial<OInputsV2> = {}): OInputsV2 => ({ ...defaultV2, ...o });

test('capitalNeed 0 (loan 0 or rate 0): all financing results equal the base case', () => {
  for (const n of [1, 2, 4]) for (const p of [40000, 150000, 400000]) for (const pay of [0, 0.5, 1]) {
    const i = V({ profit: p, founders: n, payoutRatio: pay });
    const base = oracleGmbhGroup(i).totalTax;
    assert.ok(Math.abs(gmbhWithShareholderLoan(i, 0, 0.05).totalTax - base) < 1e-6);
    assert.ok(Math.abs(gmbhWithShareholderLoan(i, 500000, 0).totalTax - base) < 1e-6);
    assert.ok(Math.abs(gmbhEquityCase(i).totalTax - base) < 1e-6);
    assert.equal(bankLoanGmbh(i, 0, 0.05).companyTaxSaving, 0);
  }
});

test('loan interest <= 200 000 adds no GewSt Hinzurechnung; above, 25 % of the excess', () => {
  const i = V({ profit: 900000 });
  assert.equal(gmbhWithShareholderLoan(i, 2000000, 0.1).hinzurechnung, 0);       // interest 200 000
  assert.equal(gmbhWithShareholderLoan(i, 3000000, 0.1).hinzurechnung, 25000);   // interest 300 000 -> 0.25 x 100 000
  assert.equal(gmbhWithShareholderLoan(i, 100000, 0.05).hinzurechnung, 0);
});

test('bank loan: after-tax cost r(1-s); below Freibetrag s equals KSt+Soli+GewSt marginal rate', () => {
  for (const h of [200, 360, 450, 580]) {
    const b = bankLoanGmbh(V({ profit: 300000, hebesatz: h }), 500000, 0.06); // interest 30 000
    assert.ok(Math.abs(b.marginalCompanyRate - gmbhMarginalCompanyRate(h)) < 1e-9, `H=${h}`);
    assert.ok(Math.abs(b.afterTaxCostRate - 0.06 * (1 - gmbhMarginalCompanyRate(h))) < 1e-9);
  }
  // above the Freibetrag the effective saving shrinks (Hinzurechnung)
  const lo = bankLoanGmbh(V({ profit: 2000000 }), 2000000, 0.1), hi = bankLoanGmbh(V({ profit: 2000000 }), 4000000, 0.1);
  assert.ok(hi.marginalCompanyRate < lo.marginalCompanyRate);
});

test('Gesellschafterdarlehen vs Eigenkapital: interest lowers company tax, adds personal tariff tax; total change is bounded by the rates', () => {
  const i = V({ profit: 150000, payoutRatio: 1 });
  const loan = gmbhWithShareholderLoan(i, 300000, 0.05); // interest 15 000
  const eq = gmbhEquityCase(i);
  assert.ok(loan.companyTax < eq.companyTax);
  assert.ok(Math.abs(loan.interestPaid - 15000) < 1e-9);
  // owner without other income: 15 000 interest falls into the low tariff zone (< 26.4 % on dividends) -> loan is cheaper in total
  assert.ok(loan.totalTax < eq.totalTax);
  // owner at the top rate (other income 400 000): interest taxed at ~47.5 % > 26.4 % on dividends -> loan advantage disappears (about neutral)
  const top = V({ profit: 150000, payoutRatio: 1, otherIncome: 400000 });
  const dTop = gmbhWithShareholderLoan(top, 300000, 0.05).totalTax - gmbhEquityCase(top).totalTax;
  assert.ok(dTop > loan.totalTax - eq.totalTax, `loan advantage must shrink at top rate (${dTop} vs ${loan.totalTax - eq.totalTax})`);
});

test('Schütt-aus-Hol-zurück never cheaper than retention (extra tax >= 0), all payout taxation', () => {
  for (const n of [1, 2]) for (const p of [20000, 80000, 150000, 400000]) for (const m of ['abgeltung', 'teileinkuenfte', 'auto'] as const) for (const a of ['single', 'joint'] as const) {
    const r = schuettAusHolZurueck(V({ profit: p, founders: n, dividendMethod: m, assessment: a }), oracleGmbhGroup);
    assert.ok(r.extraTax >= -1e-9, `${n}/${p}/${m}/${a}: ${r.extraTax}`);
  }
});

test('§34a: Nachversteuerung makes the total >= normal top-rate tax (45 % x 1.055); now-tax rate 29.8 %', () => {
  for (const T of [10000, 100000, 500000]) {
    const r = par34a(T);
    assert.ok(Math.abs(r.nowTax / T - par34aBreakEvenMarginalRate()) < 1e-12);
    assert.ok(r.effectiveTotalRate > 0.45 * 1.055, `effective ${r.effectiveTotalRate}`);
    assert.ok(Math.abs(r.effectiveTotalRate - (0.2825 * 1.055 + 0.25 * 1.055 * (1 - 0.2825 * 1.055))) < 1e-12);
  }
});

test('§34a rate table by year (law) and total rate with Nachversteuerung per year', () => {
  const exp: Record<number, number> = { 2026: .2825, 2027: .2825, 2028: .27, 2029: .27, 2030: .26, 2031: .26, 2032: .25, 2035: .25 };
  for (const [y, r] of Object.entries(exp)) assert.equal(rate34a(+y), r);
  for (const y of [2026, 2028, 2030, 2032]) {
    const r = par34a(100000, y), rt = rate34a(y);
    assert.ok(Math.abs(r.effectiveTotalRate - (rt * 1.055 + 0.25 * 1.055 * (1 - rt * 1.055))) < 1e-12);
    assert.ok(Math.abs(r.nowTax / 100000 - par34aBreakEvenMarginalRate(y)) < 1e-12);
  }
  // later years: total rate falls (25 %: 26.4 % + 19.4 % = 45.8 % < 47.5 % -> from 2032 Nachversteuerung total is below top-rate tax)
  assert.ok(par34a(1e5, 2032).effectiveTotalRate < 0.45 * 1.055);
});
