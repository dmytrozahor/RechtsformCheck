import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PARAMS_2026 as P } from '../params/2026';
import { estGrund, estSplitting } from '../est';
import { soliOnEst } from '../soli';
import { calcEinzelunternehmen, calcFreiberufler, calcGmbH, calcPersG, compareAll } from '../rechtsform';
import { breakEven } from '../breakEven';
import { DEFAULT_INPUTS, type Inputs } from '../types';

const near = (a: number, b: number, msg?: string) =>
  assert.ok(Math.abs(a - b) <= 0.01, `${msg ?? ''} expected ${b}, got ${a}`);
const inp = (o: Partial<Inputs> = {}): Inputs => ({ ...DEFAULT_INPUTS, ...o });

describe('ESt 2026 Grundtarif', () => {
  const rows: [number, number, number][] = [
    [12348, 0, 0], [15000, 435, 0], [30000, 4217, 0], [69878, 18213, 0],
    [80000, 22464, 251.57], [150000, 51864, 2852.52], [300000, 115529, 6354.1],
  ];
  for (const [zve, est, soli] of rows) {
    it(`zvE ${zve}`, () => {
      assert.equal(estGrund(zve, P), est);
      near(soliOnEst(est, false, P), soli, 'soli');
    });
  }
  it('Splitting 60 000', () => assert.equal(estSplitting(60000, P), 8434));
});

describe('EU_GEWERBE', () => {
  it('80 000', () => {
    const r = calcEinzelunternehmen(inp({ profit: 80000 }));
    near(r.taxes.gewst, 8741.25); near(r.taxes.par35Credit, 7770);
    near(r.taxes.est, 14694); near(r.taxes.soliEst, 0); near(r.totalTax, 23435.25);
  });
  it('150 000', () => {
    const r = calcEinzelunternehmen(inp({ profit: 150000 }));
    near(r.taxes.gewst, 19766.25); near(r.taxes.par35Credit, 17570);
    near(r.taxes.est, 34294); near(r.taxes.soliEst, 1659.34); near(r.totalTax, 55719.59);
    const mess = r.steps.find((s) => s.label.startsWith('Steuermessbetrag'))!;
    near(mess.amount, 4392.5);
  });
});

describe('GMBH', () => {
  it('150 000, Abgeltungsteuer', () => {
    const r = calcGmbH(inp({ profit: 150000, gfSalary: 0, payoutRatio: 1, dividendMethod: 'abgeltung' }));
    near(r.taxes.gewst, 23625); near(r.taxes.kst, 22500); near(r.taxes.soliKst, 1237.5);
    near(r.taxes.abgeltung, 25409.38); near(r.taxes.soliAbgeltung, 1397.52);
    near(r.totalTax, 74169.39);
    const div = r.steps.find((s) => s.label.startsWith('Ausschüttung'))!;
    near(div.amount, 102637.5);
  });
  it('Auto wählt günstigere Methode', () => {
    const a = calcGmbH(inp({ profit: 150000, dividendMethod: 'abgeltung' }));
    const t = calcGmbH(inp({ profit: 150000, dividendMethod: 'teileinkuenfte' }));
    const auto = calcGmbH(inp({ profit: 150000, dividendMethod: 'auto' }));
    near(auto.totalTax, Math.min(a.totalTax, t.totalTax));
  });
  it('Thesaurierung senkt die Belastung', () => {
    const full = calcGmbH(inp({ profit: 150000 }));
    const none = calcGmbH(inp({ profit: 150000, payoutRatio: 0 }));
    assert.ok(none.totalTax < full.totalTax);
    near(none.retainedInCompany, 150000 - 23625 - 22500 - 1237.5);
  });
  it('Gehalt > Gewinn warnt', () => {
    assert.ok(calcGmbH(inp({ profit: 50000, gfSalary: 60000 })).warnings.length > 0);
  });
});

describe('EU_FREIBERUF', () => {
  it('80 000', () => {
    const r = calcFreiberufler(inp({ profit: 80000 }));
    near(r.taxes.gewst, 0); near(r.taxes.est, 22464); near(r.taxes.soliEst, 251.57); near(r.totalTax, 22715.57);
  });
});

describe('PERSG', () => {
  it('1 Gesellschafter entspricht EU_GEWERBE', () => {
    near(calcPersG(inp({ founders: 1, profit: 150000 })).totalTax, calcEinzelunternehmen(inp({ profit: 150000 })).totalTax);
  });
  it('Splitting der Progression spart Steuer', () => {
    assert.ok(calcPersG(inp({ founders: 2, profit: 150000 })).totalTax < calcEinzelunternehmen(inp({ profit: 150000 })).totalTax);
  });
});

describe('Hebesatz-Validierung & Break-even', () => {
  it('Hebesatz < 200 wird auf 200 gesetzt', () => {
    const r = calcEinzelunternehmen(inp({ hebesatz: 100 }));
    assert.ok(r.warnings.length > 0);
    near(r.taxes.gewst, calcEinzelunternehmen(inp({ hebesatz: 200 })).taxes.gewst);
  });
  it('Break-even bei vollständiger Thesaurierung existiert', () => {
    const be = breakEven(inp({ payoutRatio: 0 }));
    assert.notEqual(be.status, 'none');
  });
  it('compareAll liefert alle Formen', () => {
    assert.equal(Object.keys(compareAll(inp())).length, 4);
  });
});

describe('Architektur & Erklärbarkeit', () => {
  it('Registry: neue Strategie ohne Änderung an compareAll', async () => {
    const { CalculatorRegistry, compareAll: cmp, GmbHCalculator } = await import('../index');
    const reg = new CalculatorRegistry().register(new GmbHCalculator());
    assert.deepEqual(Object.keys(cmp(inp(), undefined, undefined, reg)), ['GMBH']);
  });
  it('TaxParamsProvider liefert 2026', async () => {
    const { TaxParamsProvider } = await import('../index');
    assert.equal(TaxParamsProvider.forYear(2026).year, 2026);
    assert.throws(() => TaxParamsProvider.forYear(1999));
  });
  it('Jeder Schritt hat Formel und Herkunft; GewSt-Formel enthält Zahlen', () => {
    const all = compareAll(inp({ profit: 80000 }));
    for (const r of Object.values(all)) {
      for (const s of r.steps) { assert.ok(s.formula.length > 0); assert.ok(s.provenance); }
    }
    const g = all.EU_GEWERBE.steps.find((s) => s.key === 'gewst')!;
    assert.ok(g.formula.includes('1.942,50') && g.formula.includes('450 %') && g.formula.includes('8.741,25'), g.formula);
    assert.ok(g.operands.some((o) => o.provenance === 'calculated') && g.operands.some((o) => o.label === 'Hebesatz'));
  });
  it('Provenance-Kontext wird in Operanden übernommen', () => {
    const r = compareAll(inp(), undefined, { provenance: { hebesatz: 'preset' } });
    const g = r.EU_GEWERBE.steps.find((s) => s.key === 'gewst')!;
    assert.equal(g.operands.find((o) => o.label === 'Hebesatz')!.provenance, 'preset');
  });
  it('rowNotes und formulas vorhanden', () => {
    const r = compareAll(inp());
    assert.ok(r.GMBH.rowNotes.est && r.GMBH.formulas.effectiveRate);
  });
});
