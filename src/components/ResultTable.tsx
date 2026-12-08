import type { LegalForm, Result, TaxKey } from '../engine';
import { formatEur, formatEur2, formatPercent } from '../engine';
import { useLabels } from '../labels';
import { useT } from '../i18n/react';
import { useDepth } from '../state/depth';
import { Badge } from './Badge';
import { StepInfo } from './StepInfo';
import { Tooltip } from './Tooltip';

interface Props { results: Record<LegalForm, Result>; forms: LegalForm[]; cheapest: LegalForm; compact?: boolean }

export function ResultTable({ results, forms, cheapest, compact = false }: Props) {
  const L = useLabels();
  const t = useT();
  const lern = useDepth() === 'lern';
  const rows = compact ? [] : L.taxRows.filter((r) => forms.some((f) => results[f].taxes[r.key] > 0));
  const cls = (f: LegalForm) => `num${f === cheapest ? ' best' : ''}`;
  const multi = forms.some((f) => results[f].founders > 1);
  const taxCell = (f: LegalForm, key: TaxKey) => {
    const r = results[f];
    const v = r.taxes[key];
    return (
      <td key={f} className={cls(f)}>
        <span className="cell">{v > 0 ? formatEur2(v) : '–'}<Tooltip label={t('rt.way', { form: L.form[f] })}><StepInfo step={r.steps.find((s) => s.key === key)} note={r.rowNotes[key]} /></Tooltip></span>
      </td>
    );
  };
  const fCell = (f: LegalForm, text: string, formula: string, label: string) => (
    <td key={f} className={cls(f)}><span className="cell">{text}<Tooltip label={label}><span className="tooltip__formula">{formula}</span></Tooltip></span></td>
  );
  return (
    <div className="table-scroll">
      <table className="results">
        <caption className="sr-only">{t('rt.caption')}</caption>
        <thead>
          <tr>
            <th scope="col" className="rowhead"><span className="sr-only">{t('rt.taxtype')}</span></th>
            {forms.map((f) => (
              <th key={f} scope="col" className={f === cheapest ? 'best' : ''}>
                <span className="form-name">{L.form[f]}</span>
                {f === cheapest && <span className={lern ? 'badge badge--positive' : 'tag tag--positive'}>{t('rt.cheapest')}</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <th scope="row" className="rowhead">
                <span className="cell cell--left"><i className="swatch" style={{ background: row.color }} aria-hidden />{row.label}
                  {lern && <Tooltip label={t('rt.why', { tax: row.label })}>
                    {forms.map((f) => results[f].rowNotes[row.key] && <span key={f} className="tt-line"><strong>{L.form[f]}:</strong> {results[f].rowNotes[row.key]}</span>)}
                  </Tooltip>}
                </span>
              </th>
              {forms.map((f) => taxCell(f, row.key))}
            </tr>
          ))}
          {forms.some((f) => results[f].taxes.par35Credit > 0) && !compact && (
            <tr className="memo">
              <th scope="row" className="rowhead">{t('rt.par35')}</th>
              {forms.map((f) => (
                <td key={f} className={cls(f)}><span className="cell">{results[f].taxes.par35Credit > 0 ? formatEur2(results[f].taxes.par35Credit) : '–'}
                  {results[f].taxes.par35Credit > 0 && <Tooltip label={t('rt.par35_way')}><StepInfo step={results[f].steps.find((s) => s.key === 'par35Credit')} /></Tooltip>}</span></td>
              ))}
            </tr>
          )}
        </tbody>
        <tfoot>
          <tr className="total">
            <th scope="row" className="rowhead">{t('rt.total')} {lern && <Badge p="calculated" />}</th>
            {forms.map((f) => <td key={f} className={cls(f)}><span className="cell">{formatEur(results[f].totalTax)}<Tooltip label={t('rt.sum', { form: L.form[f] })}><StepInfo step={results[f].steps.find((s) => s.key === 'total')} /></Tooltip></span></td>)}
          </tr>
          {multi && <tr>
            <th scope="row" className="rowhead">{t('rt.per_founder')}</th>
            {forms.map((f) => fCell(f, formatEur(results[f].perFounder.totalTax), t('rt.per_founder_f', { total: formatEur2(results[f].totalTax), n: results[f].founders, each: formatEur2(results[f].perFounder.totalTax) }), t('rt.per_founder_l')))}
          </tr>}
          <tr>
            <th scope="row" className="rowhead">{t('rt.share')}</th>
            {forms.map((f) => fCell(f, formatPercent(results[f].effectiveRate), results[f].formulas.effectiveRate, t('rt.share_l')))}
          </tr>
          <tr>
            <th scope="row" className="rowhead">{multi ? t('rt.net_all') : t('rt.net_owner')}</th>
            {forms.map((f) => fCell(f, formatEur(results[f].netToOwner), results[f].formulas.netToOwner, t('rt.net_l')))}
          </tr>
          {multi && <tr>
            <th scope="row" className="rowhead">{t('rt.net_pf')}</th>
            {forms.map((f) => fCell(f, formatEur(results[f].perFounder.netToOwner), t('rt.net_pf_f', { total: formatEur2(results[f].netToOwner), n: results[f].founders, each: formatEur2(results[f].perFounder.netToOwner) }), t('rt.net_pf')))}
          </tr>}
          {!compact && forms.includes('GMBH') && <tr>
            <th scope="row" className="rowhead">{t('rt.retained')}</th>
            {forms.map((f) => fCell(f, f === 'GMBH' ? formatEur(results[f].retainedInCompany) : '–', results[f].formulas.retainedInCompany, t('rt.retained_l')))}
          </tr>}
        </tfoot>
      </table>
    </div>
  );
}
