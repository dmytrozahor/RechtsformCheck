import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estGrund, estSplitting, soliOnEst, oracleEuGewerbe, oracleFreiberufler, oracleGmbh, defaultInputs } from '../oracle/oracle.ts';

const near = (a: number, b: number, m = '') => assert.ok(Math.abs(a - b) <= 0.01, `${m} expected ${b}, got ${a}`);

test('SPEC §5 ESt Grundtarif + Soli (oracle vs. spec table)', () => {
  const rows: [number, number, number][] = [
    [12348, 0, 0], [15000, 435, 0], [30000, 4217, 0], [69878, 18213, 0],
    [80000, 22464, 251.57], [150000, 51864, 2852.52], [300000, 115529, 6354.10],
  ];
  for (const [z, e, s] of rows) {
    assert.equal(estGrund(z), e, `ESt(${z})`);
    near(soliOnEst(e, 'single'), s, `Soli(${z})`);
  }
});

test('SPEC §5 Splitting 60 000 = 2 x ESt(30 000) = 8 434', () => {
  assert.equal(estSplitting(60000), 8434);
  assert.equal(estSplitting(60000), 2 * estGrund(30000));
});

test('SPEC §5 EU_GEWERBE 80 000 and 150 000 @450', () => {
  const a = oracleEuGewerbe({ ...defaultInputs, profit: 80000 });
  near(a.messbetrag, 1942.5); near(a.gewst, 8741.25); assert.equal(a.estBeforeCredit, 22464);
  near(a.par35Credit, 7770); near(a.est, 14694); near(a.soliEst, 0); near(a.totalTax, 23435.25);
  const b = oracleEuGewerbe({ ...defaultInputs, profit: 150000 });
  near(b.messbetrag, 4392.5); near(b.gewst, 19766.25); assert.equal(b.estBeforeCredit, 51864);
  near(b.par35Credit, 17570); near(b.est, 34294); near(b.soliEst, 1659.34); near(b.totalTax, 55719.59);
});

test('SPEC §5 GMBH 150 000 abgeltung', () => {
  const g = oracleGmbh({ ...defaultInputs, profit: 150000, dividendMethod: 'abgeltung' });
  near(g.gewst, 23625); near(g.kst, 22500); near(g.soliKst, 1237.5); near(g.dividend, 102637.5);
  near(g.abgeltung, 25409.38); near(g.soliAbgeltung, 1397.52);
  // spec states "Total ≈ 74 169,39"
  near(g.totalTax, 74169.39);
});

test('SPEC §5 EU_FREIBERUF 80 000', () => {
  const f = oracleFreiberufler({ ...defaultInputs, profit: 80000 });
  near(f.gewst, 0); near(f.est, 22464); near(f.soliEst, 251.57); near(f.totalTax, 22715.57);
});
