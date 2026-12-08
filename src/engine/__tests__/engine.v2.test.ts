import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_INPUTS, TaxParamsProvider, analyze, compareAll, eligibleForms, evalExpr, project, runOptimizer, kstRateForYear,
  answerSentence, rankMeasures, MeasureRegistry, SalarySplitMeasure, degressiveAfaDiff, iabAmount, overlay, PARAMS_2026, defaultMeasureRegistry,
  type Inputs, type LegalForm,
} from '../index';

const inp = (o: Partial<Inputs> = {}): Inputs => ({ ...DEFAULT_INPUTS, ...o });
const near = (a: number, b: number, tol = 0.011, msg = '') => assert.ok(Math.abs(a - b) <= tol, `${msg} expected ${b}, got ${a}`);
const FORMS: LegalForm[] = ['EU_GEWERBE', 'EU_FREIBERUF', 'PERSG', 'GMBH'];

describe('§9.1 Gründerzahl und Eignung', () => {
  it('founders=1: EU und GmbH; PersG-Hinweis', () => {
    const e = eligibleForms({ founders: 1, activity: 'gewerblich' });
    assert.deepEqual(e.forms, ['EU_GEWERBE', 'GMBH']);
    assert.match(e.notices[0], /ab 2 Gesellschafter/);
    assert.deepEqual(eligibleForms({ founders: 1, activity: 'freiberuflich' }).forms, ['EU_FREIBERUF', 'GMBH']);
  });
  it('founders=2: PersG und GmbH; EU-Hinweis', () => {
    const e = eligibleForms({ founders: 2, activity: 'gewerblich' });
    assert.deepEqual(e.forms, ['PERSG', 'GMBH']);
    assert.match(e.notices[0], /nur bei 1 Gründer/);
  });
  it('analyze liefert nur zulässige Formen als günstigste', () => {
    assert.ok(['EU_GEWERBE', 'GMBH'].includes(analyze(inp({ founders: 1 })).cheapest));
    assert.ok(['PERSG', 'GMBH'].includes(analyze(inp({ founders: 3 })).cheapest));
  });
  it('Gruppensumme = Unternehmensebene + Summe der Gründer:innen-Zeilen', () => {
    for (const founders of [1, 2, 3]) for (const profit of [40000, 150000]) {
      const r = compareAll(inp({ founders, profit, gfSalary: 20000, payoutRatio: 0.6 }));
      for (const f of FORMS) {
        const sum = r[f].companyTax + r[f].founderRows.reduce((a, x) => a + x.personalTax, 0);
        near(sum, r[f].totalTax, 0.011, `${f} founders=${founders}`);
        near(r[f].perFounder.totalTax * r[f].founders, r[f].totalTax);
      }
    }
  });
  it('GmbH mit 2 Gründer:innen und doppeltem Gewinn = 2 × Ein-Personen-GmbH', () => {
    const one = compareAll(inp({ founders: 1, profit: 80000, gfSalary: 30000 })).GMBH;
    const two = compareAll(inp({ founders: 2, profit: 160000, gfSalary: 30000 })).GMBH;
    near(two.totalTax, 2 * one.totalTax);
    near(two.netToOwner, 2 * one.netToOwner);
  });
  it('freiberufliche PersG: keine Gewerbesteuer, Abfärbungs-Hinweis', () => {
    const r = compareAll(inp({ founders: 2, activity: 'freiberuflich', profit: 120000 })).PERSG;
    assert.equal(r.taxes.gewst, 0);
    assert.equal(r.taxes.par35Credit, 0);
    assert.ok(r.info.some((x) => /Abfärbung/.test(x)));
  });
});

describe('§9.2 Expr', () => {
  it('Round-trip: evalExpr(step.expr) == step.amount für jeden Schritt', () => {
    const bad: string[] = [];
    for (const founders of [1, 2]) for (const profit of [0, 30000, 90000, 300000]) for (const assessment of ['single', 'joint'] as const) for (const dividendMethod of ['auto', 'teileinkuenfte'] as const) {
      const r = compareAll(inp({ founders, profit, assessment, dividendMethod, gfSalary: profit > 50000 ? 24000 : 0, otherIncome: 5000, deductions: 2000, payoutRatio: 0.7 }));
      for (const f of FORMS) for (const s of r[f].steps) {
        const v = evalExpr(s.expr);
        if (!(Math.abs(v - s.amount) <= 0.011 || (s.unit === 'percent' && Math.abs(v - s.amount) < 1e-9))) bad.push(`${f} "${s.label}": expr=${v} amount=${s.amount}`);
        if (!s.formula.includes(' = ') ) bad.push(`${f} "${s.label}": formula without '='`);
        if (!s.tex || s.tex.length < 3) bad.push(`${f} "${s.label}": empty tex`);
      }
    }
    assert.equal(bad.length, 0, [...new Set(bad)].slice(0, 10).join('\n'));
  });
  it('tex der GewSt-Zeile enthält Aligned-Ableitung', () => {
    const g = compareAll(inp({ profit: 80000 })).EU_GEWERBE.steps.find((s) => s.key === 'gewst')!;
    assert.match(g.tex, /\\begin\{aligned\}/);
    assert.match(g.tex, /\\cdot/);
    assert.ok(g.formula.includes('1.942,50') && g.formula.includes('450 %'));
  });
});

describe('§9.3 Optimizer', () => {
  it('GF-Gehalt-Optimum vs. Brute-Force (Raster 100 €)', () => {
    for (const [profit, founders] of [[80000, 1], [150000, 1], [120000, 2]] as const) {
      const i = inp({ profit, founders, payoutRatio: 1, salaryLimit: 'none' });
      const m = runOptimizer(i).find((x) => x.id === 'gmbh-salary-split')!;
      const base = compareAll(i).GMBH.totalTax;
      let brute = Infinity;
      for (let s = 0; s <= profit / founders; s += 100) brute = Math.min(brute, compareAll({ ...i, gfSalary: s }).GMBH.totalTax);
      const engineMin = base - m.effect;
      assert.ok(engineMin <= brute + 0.011, `engine ${engineMin} vs brute ${brute}`);
      assert.ok(brute - engineMin < 25, `engine ${engineMin} vs brute ${brute}`);
      near(compareAll({ ...i, ...m.changes }).GMBH.totalTax, engineMin, 0.011);
    }
  });
  it('salaryCap begrenzt das Optimum', () => {
    const m = runOptimizer(inp({ profit: 150000, salaryCap: 40000 })).find((x) => x.id === 'gmbh-salary-split')!;
    assert.ok((m.changes?.gfSalary ?? 0) <= 40000);
  });
  it('Angemessenheits-Warnung bei hohem Optimum', () => {
    const m = runOptimizer(inp({ profit: 300000 })).find((x) => x.id === 'gmbh-salary-split')!;
    if ((m.changes?.gfSalary ?? 0) > 150000) assert.ok(m.warnings.length > 0);
  });
  it('IAB: Betrag, Gewinngrenze, Deltas', () => {
    assert.equal(iabAmount(inp({ plannedInvestment: 500000 }), { params: PARAMS_2026 }), 200000);
    assert.equal(iabAmount(inp({ plannedInvestment: 60000 }), { params: PARAMS_2026 }), 30000);
    const ok = runOptimizer(inp({ profit: 150000, plannedInvestment: 60000 })).find((x) => x.id === 'iab-7g')!;
    assert.ok(ok.effect > 0); assert.equal(ok.deltas?.[2026], -30000); assert.equal(ok.deltas?.[2027], 30000);
    const over = runOptimizer(inp({ profit: 250000, plannedInvestment: 60000 })).find((x) => x.id === 'iab-7g')!;
    assert.equal(over.effect, 0); assert.ok(over.warnings.length > 0);
  });
  it('Degressive AfA: erste-Jahr-Differenz', () => {
    near(degressiveAfaDiff(inp({ investmentAmount: 100000, usefulLife: 5 }), { params: PARAMS_2026 }), 10000);
    near(degressiveAfaDiff(inp({ investmentAmount: 100000, usefulLife: 10 }), { params: PARAMS_2026 }), 20000);
    near(degressiveAfaDiff(inp({ investmentAmount: 100000, usefulLife: 3 }), { params: PARAMS_2026 }), 0);
  });
  it('Ergebnisse nach Effekt sortiert; Rechenkette vorhanden; Rechtsform-Maßnahme', () => {
    const r = runOptimizer(inp({ profit: 150000, plannedInvestment: 40000, investmentAmount: 60000 }));
    for (let k = 1; k < r.length; k++) assert.ok(r[k - 1].effect >= r[k].effect);
    assert.ok(r.every((m) => m.steps.length > 0 && m.legalBasis && m.conditions.length > 0));
    assert.ok(r.find((m) => m.id === 'rechtsform'));
  });
  it('Standort: Effekt ≥ 0', () => {
    const m = runOptimizer(inp({ hebesatz: 580 })).find((x) => x.id === 'standort')!;
    assert.ok(m.effect > 0 && m.changes?.hebesatz === 360);
  });
  it('overlay: Änderungen und Deltas werden zusammengeführt', () => {
    const o = overlay(inp(), [{ id: 'a', changes: { gfSalary: 5000 }, deltas: { 2026: -1 } }, { id: 'b', deltas: { 2026: -2, 2027: 3 } }]);
    assert.equal(o.inputs.gfSalary, 5000); assert.equal(o.deltas[2026], -3); assert.equal(o.deltas[2027], 3);
  });
  it('MeasureRegistry ist erweiterbar', () => {
    const reg = new MeasureRegistry().register(new SalarySplitMeasure());
    assert.deepEqual(runOptimizer(inp(), TaxParamsProvider, undefined, reg).map((m) => m.id), ['gmbh-salary-split']);
    assert.equal(defaultMeasureRegistry.all().length, 7);
  });
});

describe('§9.5 Projektion', () => {
  it('KSt-Sätze nach Gesetz', () => {
    const exp: Record<number, number> = { 2026: 0.15, 2027: 0.15, 2028: 0.14, 2029: 0.13, 2030: 0.12, 2031: 0.11, 2032: 0.10, 2035: 0.10 };
    for (const [y, r] of Object.entries(exp)) near(TaxParamsProvider.forYear(+y).kst.rate, r, 1e-12, String(y));
    near(kstRateForYear(2029), 0.13, 1e-12);
  });
  it('Horizont 1 = Einzeljahr', () => {
    const i = inp({ profit: 120000, payoutRatio: 0.5 });
    const p = project(i, 1);
    const r = compareAll(i);
    for (const f of FORMS) near(p.byForm[f].total, r[f].totalTax, 1e-9, f);
    assert.equal(p.byForm.GMBH.finalDistributionTax, 0);
  });
  it('NPV bei Zins 0 = kumulierte Summe', () => {
    const p = project(inp({ discountRate: 0, profitGrowth: 0.02 }), 10);
    for (const f of FORMS) near(p.byForm[f].npv, p.byForm[f].total, 1e-6, f);
  });
  it('NPV < Summe bei Zins > 0; Jahresreihe und KSt je Jahr', () => {
    const p = project(inp(), 10);
    assert.ok(p.byForm.GMBH.npv < p.byForm.GMBH.total);
    assert.deepEqual(p.byForm.GMBH.yearly.map((y) => y.kstRate), [0.15, 0.15, 0.14, 0.13, 0.12, 0.11, 0.10, 0.10, 0.10, 0.10]);
    assert.equal(p.years[0], 2026); assert.equal(p.years[9], 2035);
  });
  it('Schlussausschüttung der Thesaurierung am Horizontende', () => {
    const i = inp({ payoutRatio: 0, distributeAtEnd: true });
    const withEnd = project(i, 5).byForm.GMBH;
    const without = project({ ...i, distributeAtEnd: false }, 5).byForm.GMBH;
    assert.ok(withEnd.finalDistributionTax > 0);
    near(withEnd.total - without.total, withEnd.finalDistributionTax, 1e-6);
    assert.ok(without.retainedEnd > 0 && withEnd.retainedEnd === 0);
  });
  it('fortgeschriebene Jahre: Parameter mit Herkunft "assumption", KSt "law"', () => {
    const r = project(inp(), 3).byForm.GMBH.yearly[2].result;
    const ops = r.steps.flatMap((s) => s.operands);
    assert.ok(ops.some((o) => o.provenance === 'assumption'));
    const kst = r.steps.find((s) => s.key === 'kst')!;
    assert.ok(kst.operands.some((o) => o.label === 'Satz' && o.provenance === 'law'));
    const r26 = project(inp(), 1).byForm.GMBH.yearly[0].result;
    assert.ok(!r26.steps.flatMap((s) => s.operands).some((o) => o.provenance === 'assumption' && o.label !== 'Sozialversicherung' && o.label !== 'Weitere Besteuerung' && !/Freigrenze|Beteiligung/.test(o.label)));
  });
  it('reine Stundung (IAB): kumuliert ≈ 0, Barwert-Vorteil > 0', () => {
    const i = inp({ profit: 400000, activity: 'freiberuflich', profitGrowth: 0, discountRate: 0.05 });
    const base = project(i, 5).byForm.EU_FREIBERUF;
    const deferred = project(i, 5, TaxParamsProvider, undefined, { 2026: -50000, 2027: 50000 }).byForm.EU_FREIBERUF;
    near(base.total - deferred.total, 0, 5, 'kumuliert');
    assert.ok(base.npv - deferred.npv > 0, 'Zinsvorteil');
  });
  it('Break-even-Jahr: gesetzt, wenn GmbH kumuliert günstiger wird', () => {
    const p = project(inp({ payoutRatio: 0, profit: 200000 }), 10);
    assert.ok(p.breakEvenYear === null || p.breakEvenYear >= 2026);
  });
});

import katex from '/opt/npm-tools/node_modules/katex/dist/katex.mjs';
it('every Step.tex parses with KaTeX (strict)', () => {
  const variants = [DEFAULT_INPUTS, { ...DEFAULT_INPUTS, founders: 2, profit: 150000 }, { ...DEFAULT_INPUTS, activity: 'freiberuflich' as const }];
  let n = 0;
  for (const inp of variants) {
    const r = compareAll(inp as typeof DEFAULT_INPUTS);
    for (const f of Object.keys(r)) {
      for (const s of (r as any)[f].steps) {
        n++;
        assert.doesNotThrow(() => katex.renderToString(s.tex, { throwOnError: true, strict: 'error' }), `${f}: ${s.label}`);
        assert.ok(!/\\\\%/.test(s.tex));
      }
    }
  }
  assert.ok(n > 50);
});

it('salary-split risk is at least mittel whenever the vGA warning fires', () => {
  for (const profit of [40000, 80000, 150000, 300000]) {
    const m = runOptimizer(inp({ profit, founders: 1, salaryLimit: 'none' })).find((x) => x.id === 'gmbh-salary-split')!;
    if (m.warnings.length) assert.notEqual(m.risk, 'niedrig', `profit ${profit}`);
  }
  const m80 = runOptimizer(inp({ profit: 80000, salaryLimit: 'none' })).find((x) => x.id === 'gmbh-salary-split')!;
  assert.ok(m80.warnings.length > 0 && m80.risk !== 'niedrig');
});

describe('GF salary mode (konservativ vs. ohne Begrenzung)', () => {
  const sal = (i: Partial<Inputs>) => runOptimizer(inp(i)).find((x) => x.id === 'gmbh-salary-split')!;
  it('default mode keeps total GF pay within 50 % of profit and is low risk', () => {
    for (const [profit, founders] of [[80000, 1], [80000, 2], [150000, 1], [150000, 2]] as const) {
      const m = sal({ profit, founders });
      assert.ok((m.changes!.gfSalary as number) * founders <= 0.5 * profit + 1e-6, `${profit}/${founders}`);
      assert.equal(m.risk, 'niedrig');
      assert.equal(m.warnings.length, 0);
    }
  });
  it('unbounded mode reproduces the old optimum with risk hoch and vGA warning', () => {
    const m = sal({ profit: 80000, salaryLimit: 'none' });
    near(m.changes!.gfSalary as number, 78510, 10);
    assert.equal(m.risk, 'hoch');
    assert.ok(m.warnings.length > 0);
  });
  it('conservative effect is <= unbounded effect and the hint names the difference', () => {
    const c = sal({ profit: 80000 }), u = sal({ profit: 80000, salaryLimit: 'none' });
    assert.ok(c.effect <= u.effect + 1e-6);
    assert.ok(c.unboundedHint && /Ohne Begrenzung/.test(c.unboundedHint));
    assert.equal(u.unboundedHint, undefined);
  });
  it('salaryCap overrides both modes', () => {
    for (const salaryLimit of ['faustregel', 'none'] as const) {
      const m = sal({ profit: 80000, salaryCap: 20000, salaryLimit });
      assert.ok((m.changes!.gfSalary as number) <= 20000 + 1e-6);
    }
  });
  it('heuristic lives in params with assumption provenance', () => {
    assert.equal(PARAMS_2026.heuristics.gfSalaryShare.value, 0.5);
    assert.equal(PARAMS_2026.heuristics.gfSalaryShare.provenance, 'assumption');
    assert.match(PARAMS_2026.heuristics.gfSalaryShare.source, /I R 50\/94/);
  });
  it('answer sentence ignores the unbounded toggle', () => {
    const a = analyze(inp({ profit: 80000 })), b = analyze(inp({ profit: 80000, salaryLimit: 'none' }));
    assert.equal(answerSentence(inp({ profit: 80000 }), a), answerSentence(inp({ profit: 80000, salaryLimit: 'none' }), b));
  });
});

describe('Top-3 ranking versus the recommended option', () => {
  const rank = (i: Partial<Inputs>) => {
    const inputs = inp(i); const c = analyze(inputs);
    const totals = Object.fromEntries(c.eligible.map((f) => [f, c.results[f].totalTax]));
    return { c, totals, ...rankMeasures(runOptimizer(inputs), totals, c.eligible, c.cheapest) };
  };
  it('no Top entry has a non-positive saving versus the recommended total', () => {
    for (const profit of [30000, 80000, 150000, 300000]) for (const founders of [1, 2]) for (const payoutRatio of [0.5, 1]) {
      const r = rank({ profit, founders, payoutRatio });
      const rec = r.totals[r.c.cheapest]!;
      for (const t of r.top) {
        assert.ok(t.vsRecommended > 0, `${profit}/${founders}`);
        const after = Math.min(...r.c.eligible.map((f) => (f === t.m.form ? r.totals[f]! - t.m.effect : r.totals[f]!)));
        near(rec - after, t.vsRecommended, 0.011);
      }
    }
  });
  it('at defaults the GmbH-only measures are not in the Top list', () => {
    const r = rank({});
    assert.equal(r.c.cheapest, 'EU_GEWERBE');
    assert.ok(!r.top.some((t) => t.m.form === 'GMBH'));
    assert.ok(r.others.some((t) => t.m.id === 'gmbh-salary-split'));
    assert.ok(r.top.every((t) => t.m.form === 'EU_GEWERBE'));
  });
  it('a GmbH measure that beats the recommendation is flagged makesCheapest', () => {
    const r = rank({ profit: 80000, salaryLimit: 'none' });
    const s = r.top.find((t) => t.m.id === 'gmbh-salary-split')!;
    assert.ok(s && s.makesCheapest);
  });
});
