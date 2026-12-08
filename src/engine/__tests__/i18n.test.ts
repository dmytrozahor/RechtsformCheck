import { test } from 'node:test';
import assert from 'node:assert/strict';
import { de } from '../../i18n/de';
import { en } from '../../i18n/en';
import { uk } from '../../i18n/uk';
import { detectLang, LANGS, msgFor, plural, withLang } from '../../i18n';
import type { Lang } from '../../i18n';
import { DEFAULT_INPUTS } from '../types';
import type { Inputs } from '../types';
import { analyze, answerSentence, adviserQuestions, buildSummary, formatEur, formatEur2, formatPercent, runFinancing, runOptimizer, project } from '../index';
import { texNum, n0, pc } from '../text';

const dicts: Record<Lang, Record<string, string>> = { de, en, uk };
const params = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');

test('i18n: every language has exactly the German keys, none empty', () => {
  const keys = Object.keys(de).sort();
  assert.ok(keys.length > 600, 'dictionary should hold the engine and UI texts');
  for (const l of ['en', 'uk'] as const) {
    assert.deepEqual(Object.keys(dicts[l]).sort(), keys, `${l}: key set differs from de`);
    for (const k of keys) assert.ok(dicts[l][k].trim().length > 0, `${l}: empty ${k}`);
  }
});

test('i18n: {param} placeholders and edge whitespace are identical across languages', () => {
  for (const l of ['en', 'uk'] as const) {
    for (const k of Object.keys(de)) {
      const source = (de as Record<string, string>)[k];
      const t = dicts[l][k];
      assert.equal(params(t), params(source), `${l}: placeholders of ${k}`);
      assert.equal(/^\s/.test(t), /^\s/.test(source), `${l}: leading whitespace of ${k}`);
      assert.equal(/\s$/.test(t), /\s$/.test(source), `${l}: trailing whitespace of ${k}`);
    }
  }
});

test('i18n: long texts are really translated (not left German)', () => {
  for (const l of ['en', 'uk'] as const) {
    for (const k of Object.keys(de)) {
      const source = (de as Record<string, string>)[k];
      if (source.length > 28) assert.notEqual(dicts[l][k], source, `${l}: ${k} is still German`);
    }
  }
  assert.match(en['ui.disclaimer'], /Based on German tax law 2026\. Not tax advice\./);
  assert.match(uk['ui.disclaimer'], /Німеччини 2026/);
});

test('i18n: ukrainian output uses Cyrillic and keeps German statute names', () => {
  assert.match(uk['lbl.form.gmbh'], /GmbH/);
  assert.match(uk['lbl.form.eu_gewerbe'], /Einzelunternehmen/);
  assert.match(uk['ans.angaben'], /[А-Яа-яІіЇїЄєҐґ]/);
  for (const k of Object.keys(uk).filter((x) => x.startsWith('gl.'))) assert.match(uk[k], /[А-Яа-яІіЇїЄєҐґ]/, k);
});

test('plural helper follows the language rules (uk: one / few / many)', () => {
  const f = { one: 'рік', few: 'роки', many: 'років', other: 'року' } as const;
  assert.equal(plural('uk', 1, f), 'рік');
  assert.equal(plural('uk', 3, f), 'роки');
  assert.equal(plural('uk', 5, f), 'років');
  assert.equal(plural('en', 1, { one: 'year', other: 'years' }), 'year');
  assert.equal(plural('de', 2, { one: 'Jahr', other: 'Jahre' }), 'Jahre');
});

test('language detection: hash > stored > navigator > de', () => {
  assert.equal(detectLang('#en', 'uk', 'de-DE'), 'en');
  assert.equal(detectLang('#uk', null, 'en-GB'), 'uk');
  assert.equal(detectLang('', 'uk', 'en-GB'), 'uk');
  assert.equal(detectLang('', 'xx', 'uk-UA'), 'uk');
  assert.equal(detectLang('', null, 'en-US'), 'en');
  assert.equal(detectLang('#foo', null, 'fr-FR'), 'de');
  assert.equal(detectLang('', null, undefined), 'de');
});

test('number formats per language: de-DE, en-GB, uk-UA, always EUR', () => {
  const sample = 12345.6;
  const de_ = withLang('de', () => [formatEur(sample), formatEur2(sample), formatPercent(0.1234)]);
  const en_ = withLang('en', () => [formatEur(sample), formatEur2(sample), formatPercent(0.1234)]);
  const uk_ = withLang('uk', () => [formatEur(sample), formatEur2(sample), formatPercent(0.1234)]);
  assert.match(de_[0], /^12\.346\s€$/); assert.match(de_[1], /^12\.345,60\s€$/);
  assert.equal(en_[0], '€12,346'); assert.equal(en_[1], '€12,345.60'); assert.equal(en_[2], '12.3%');
  assert.match(uk_[1], /^12\s345,60\s€$/);
  assert.match(uk_[0], /€$/);
});

test('KaTeX numbers use the locale decimal separator', () => {
  assert.equal(withLang('de', () => texNum('1.942,50 €')), '1\\,942{,}50\\,\\text{EUR}');
  assert.equal(withLang('en', () => texNum('€1,942.50')), '1\\,942{.}50\\,\\text{EUR}');
  assert.match(withLang('uk', () => texNum(formatEur2(1942.5))), /^1\\,942\{,\}50\\,\\text\{EUR\}$/);
  assert.equal(withLang('en', () => texNum(pc(0.125))), '12{.}5\\,\\%');
  assert.equal(withLang('de', () => n0(1234)), '1.234');
});

const SCENARIOS: Partial<Inputs>[] = [
  {},
  { profit: 120000, hebesatz: 410, gfSalary: 48000, payoutRatio: 0.5 },
  { profit: 40000, activity: 'freiberuflich' },
  { profit: 160000, founders: 2, assessment: 'joint', otherIncome: 12000, deductions: 3000 },
  { profit: 90000, plannedInvestment: 60000, investmentAmount: 40000, usefulLife: 5, capitalNeed: 100000, loanShare: 0.5, bankShare: 0.2 },
];
const inp = (p: Partial<Inputs>): Inputs => ({ ...DEFAULT_INPUTS, ...p });

test('amounts and results are identical in de, en and uk (only texts differ)', () => {
  for (const sc of SCENARIOS) {
    const i = inp(sc);
    const base = analyze(i, undefined, { msg: msgFor('de') });
    for (const l of ['en', 'uk'] as const) {
      const c = analyze(i, undefined, { msg: msgFor(l) });
      assert.deepEqual(c.eligible, base.eligible);
      assert.equal(c.cheapest, base.cheapest);
      for (const f of base.eligible) {
        const a = base.results[f], b = c.results[f];
        assert.equal(b.totalTax, a.totalTax, `${l} totalTax ${f}`);
        assert.equal(b.netToOwner, a.netToOwner);
        assert.deepEqual(b.taxes, a.taxes);
        assert.equal(b.steps.length, a.steps.length, `${l} step count ${f}`);
        b.steps.forEach((s, k) => {
          assert.equal(s.amount, a.steps[k].amount, `${l} ${f} step ${k}`);
          assert.equal(s.key, a.steps[k].key);
          assert.equal(s.level, a.steps[k].level);
          assert.equal(s.provenance, a.steps[k].provenance);
        });
      }
    }
  }
});

test('measures and projections have identical numbers in every language', () => {
  const i = inp(SCENARIOS[4]);
  const ref = [...runOptimizer(i, undefined, { msg: msgFor('de') }), ...runFinancing(i, undefined, { msg: msgFor('de') })];
  const refP = project(i, 10, undefined, { msg: msgFor('de'), lean: true });
  for (const l of ['en', 'uk'] as const) {
    const ctx = { msg: msgFor(l) };
    const got = [...runOptimizer(i, undefined, ctx), ...runFinancing(i, undefined, ctx)];
    assert.deepEqual(got.map((m) => [m.id, m.effect, m.type, m.form]), ref.map((m) => [m.id, m.effect, m.type, m.form]));
    assert.deepEqual(got.map((m) => m.effects), ref.map((m) => m.effects));
    const p = project(i, 10, undefined, { ...ctx, lean: true });
    for (const f of Object.keys(refP.byForm) as (keyof typeof refP.byForm)[]) {
      assert.equal(p.byForm[f].total, refP.byForm[f].total);
      assert.equal(p.byForm[f].npv, refP.byForm[f].npv);
    }
    assert.ok(got.length > 0);
    assert.notEqual(got[0].title, ref[0].title, `${l}: measure title translated`);
  }
});

test('texts follow the language: labels, formulas, sentences, summary, adviser questions', () => {
  const i = inp(SCENARIOS[1]);
  const c = { de: analyze(i, undefined, { msg: msgFor('de') }), en: analyze(i, undefined, { msg: msgFor('en') }), uk: analyze(i, undefined, { msg: msgFor('uk') }) };
  const labels = (l: Lang) => c[l].results.GMBH.steps.map((s) => s.label).join('|');
  assert.notEqual(labels('en'), labels('de'));
  assert.notEqual(labels('uk'), labels('de'));
  assert.match(labels('en'), /Trade tax/);
  assert.match(labels('uk'), /[А-Яа-я]/);
  assert.match(c.en.results.EU_GEWERBE.formulas.netToOwner, /^Profit /);
  assert.match(c.uk.results.EU_GEWERBE.formulas.netToOwner, /^Прибуток /);
  // number format in formulas follows the language
  assert.match(c.en.results.GMBH.formulas.effectiveRate, /€[\d,]+\.\d\d/);
  assert.match(c.de.results.GMBH.formulas.effectiveRate, /[\d.]+,\d\d\s€/);
  const sentence = (l: Lang) => answerSentence(i, c[l], undefined, msgFor(l));
  assert.match(sentence('en'), /profit of/);
  assert.doesNotMatch(sentence('en'), /Gewinn|günstiger|Steuern/);
  assert.match(sentence('uk'), /[А-Яа-я]/);
  const m = runOptimizer(i, undefined, { msg: msgFor('en') });
  const sum = buildSummary(i, c.en, m, 'x', undefined, msgFor('en'));
  assert.match(sum, /summary/i);
  assert.doesNotMatch(sum, /Zusammenfassung|Angaben/);
  assert.match(adviserQuestions(i, m, undefined, msgFor('uk')).join(' '), /[А-Яа-я]/);
});

test('a calculation does not leak its language into later calls', () => {
  analyze(inp({}), undefined, { msg: msgFor('uk') });
  assert.match(formatEur(1234), /^1\.234\s€$/);
  assert.equal(LANGS.length, 3);
});
