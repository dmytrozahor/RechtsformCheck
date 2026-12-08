import { useMemo, useState } from 'react';
import { analyze, formatEur, project } from '../engine';
import type { Inputs } from '../engine';
import { useLabels } from '../labels';
import { useLang } from '../i18n/react';
import { MAX_SCENARIOS, useScenarios } from '../hooks/useScenarios';

export function Scenarios({ inputs, onLoad }: { inputs: Inputs; onLoad: (i: Inputs) => void }) {
  const { list, save, remove, full } = useScenarios();
  const FL = useLabels().form;
  const { t, lang } = useLang();
  const [name, setName] = useState('');
  const rows = useMemo(() => list.map((s) => {
    const c = analyze(s.inputs);
    const p = project(s.inputs, 10, undefined, { lean: true });
    return { s, c, npv: p.byForm[c.cheapest].npv };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [list, lang]);
  return (
    <section className="card" aria-labelledby="scn-h">
      <h2 id="scn-h">{t('sc.title')}</h2>
      <form className="scn-form" onSubmit={(e) => { e.preventDefault(); if (!full) { save(name, inputs); setName(''); } }}>
        <label className="sr-only" htmlFor="scn-name">{t('sc.name_label')}</label>
        <input id="scn-name" type="text" value={name} placeholder={t('sc.name_ph')} onChange={(e) => setName(e.target.value)} disabled={full} />
        <button type="submit" className="btn" disabled={full}>{t('sc.save')}</button>
      </form>
      <p className="hint">{full ? t('sc.full', { max: MAX_SCENARIOS }) : t('sc.info', { max: MAX_SCENARIOS })}</p>
      {rows.length > 0 && (
        <div className="table-scroll">
          <table className="results">
            <thead><tr><th className="rowhead"><span className="sr-only">{t('sc.metric')}</span></th>{rows.map((r) => <th key={r.s.id} scope="col">{r.s.name}</th>)}</tr></thead>
            <tbody>
              <tr><th scope="row" className="rowhead">{t('sc.profit')}</th>{rows.map((r) => <td key={r.s.id} className="num">{formatEur(r.s.inputs.profit)}</td>)}</tr>
              <tr><th scope="row" className="rowhead">{t('sc.cheapest')}</th>{rows.map((r) => <td key={r.s.id} className="num">{FL[r.c.cheapest]}</td>)}</tr>
              <tr><th scope="row" className="rowhead">{t('sc.tax_year')}</th>{rows.map((r) => <td key={r.s.id} className="num">{formatEur(r.c.results[r.c.cheapest].totalTax)}</td>)}</tr>
              <tr className="total"><th scope="row" className="rowhead">{t('sc.npv10')}</th>{rows.map((r) => <td key={r.s.id} className="num">{formatEur(r.npv)}</td>)}</tr>
              <tr><th scope="row" className="rowhead"><span className="sr-only">{t('sc.actions')}</span></th>{rows.map((r) => (
                <td key={r.s.id} className="num"><button type="button" className="btn btn--link" onClick={() => onLoad(r.s.inputs)}>{t('sc.load')}</button> <button type="button" className="btn btn--link" onClick={() => remove(r.s.id)} aria-label={t('sc.delete_named', { name: r.s.name })}>{t('sc.delete')}</button></td>
              ))}</tr>
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
