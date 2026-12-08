import { useMemo, useState } from 'react';
import type { Inputs } from '../engine';
import { adviserQuestions, analyze, answerSentence, formatEur, formatPercent, runOptimizer } from '../engine';
import { labelsFor } from '../labels';
import { LOCALES, msgFor, withLang } from '../i18n';
import type { Lang } from '../i18n';
import { LangScope, useLang } from '../i18n/react';
import { Disclaimer } from './Disclaimer';

/**
 * Printable one-page summary for the tax adviser (print CSS hides everything else).
 * Follows the UI language; "Deutsch drucken" switches this view (and the printout) to German.
 */
export function AdviserView({ inputs, onBack }: { inputs: Inputs; onBack: () => void }) {
  const { lang } = useLang();
  const [german, setGerman] = useState(false);
  const view: Lang = german ? 'de' : lang;
  return (
    <LangScope lang={view}>
      <Body inputs={inputs} onBack={onBack} view={view} canSwitch={lang !== 'de'} german={german} onGerman={setGerman} />
    </LangScope>
  );
}

function Body({ inputs, onBack, view, canSwitch, german, onGerman }: { inputs: Inputs; onBack: () => void; view: Lang; canSwitch: boolean; german: boolean; onGerman: (v: boolean) => void }) {
  const t = msgFor(view);
  const L = labelsFor(t);
  const data = useMemo(() => {
    const ctx = { msg: msgFor(view) };
    const comparison = analyze(inputs, undefined, ctx);
    const measures = runOptimizer(inputs, undefined, ctx);
    return { comparison, measures };
  }, [inputs, view]);
  const { comparison, measures } = data;
  return withLang(view, () => {
    const questions = adviserQuestions(inputs, measures, undefined, t);
    const top = measures.filter((m) => m.effect > 0.5).slice(0, 5);
    return (
      <article className="adviser" aria-labelledby="adv-h" lang={view}>
        <div className="no-print adviser__bar">
          <button type="button" className="btn btn--ghost" onClick={onBack}>{t('adv.back')}</button>
          {canSwitch && <button type="button" className="btn btn--ghost" aria-pressed={german} title={t('adv.print_de_hint')} onClick={() => onGerman(!german)}>{t('adv.print_de')}</button>}
          <button type="button" className="btn" onClick={() => window.print()}>{t('adv.print')}</button>
        </div>
        <h2 id="adv-h">{t('adv.title')}</h2>
        <p className="hint">{t('adv.created', { date: new Date().toLocaleDateString(LOCALES[view]) })}</p>
        <p className="adviser__answer">{answerSentence(inputs, comparison, undefined, t)}</p>

        <h3>{t('adv.inputs')}</h3>
        <table className="results"><tbody>
          <tr><th scope="row" className="rowhead">{t('adv.profit')}</th><td className="num">{formatEur(inputs.profit)}</td></tr>
          <tr><th scope="row" className="rowhead">{t('adv.activity_founders')}</th><td className="num">{t(inputs.activity === 'gewerblich' ? 'adv.act.gewerblich' : 'adv.act.freiberuflich')} / {inputs.founders}</td></tr>
          <tr><th scope="row" className="rowhead">{t('adv.hebesatz')}</th><td className="num">{inputs.hebesatz} %</td></tr>
          <tr><th scope="row" className="rowhead">{t('adv.assessment')}</th><td className="num">{inputs.assessment === 'joint' ? t('adv.joint') : t('adv.single')}</td></tr>
          <tr><th scope="row" className="rowhead">{t('adv.other_ded')}</th><td className="num">{formatEur(inputs.otherIncome)} / {formatEur(inputs.deductions)}</td></tr>
          <tr><th scope="row" className="rowhead">{t('adv.gmbh_row')}</th><td className="num">{formatEur(inputs.gfSalary)} / {Math.round(inputs.payoutRatio * 100)} %</td></tr>
        </tbody></table>

        <h3>{t('adv.result')}</h3>
        <table className="results">
          <thead><tr><th className="rowhead"><span className="sr-only">{t('adv.form')}</span></th><th scope="col">{t('rt.total')}</th><th scope="col">{t('rt.share')}</th><th scope="col">{t('rt.net_l')}</th></tr></thead>
          <tbody>{comparison.eligible.map((f) => (
            <tr key={f}><th scope="row" className="rowhead">{L.form[f]}</th><td className="num">{formatEur(comparison.results[f].totalTax)}</td><td className="num">{formatPercent(comparison.results[f].effectiveRate)}</td><td className="num">{formatEur(comparison.results[f].netToOwner)}</td></tr>
          ))}</tbody>
        </table>

        {top.length > 0 && <>
          <h3>{t('adv.measures')}</h3>
          <ul>{top.map((m) => <li key={m.id}>{t('adv.measure_line', { title: m.title, type: L.type[m.type], effect: formatEur(m.effect), form: L.form[m.form], basis: m.legalBasis })}</li>)}</ul>
        </>}

        <h3>{t('adv.questions')}</h3>
        <ol>{questions.map((q, i) => <li key={i}>{q}</li>)}</ol>

        <h3>{t('adv.assumptions')}</h3>
        <p className="hint">{t('adv.assumptions_text')}</p>
        <Disclaimer variant="inline" />
      </article>
    );
  });
}
