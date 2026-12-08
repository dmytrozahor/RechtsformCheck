import type { LegalForm, Projection } from '../engine';
import { formatEur } from '../engine';
import { useLabels } from '../labels';
import { useT } from '../i18n/react';
import { pctLabel } from './util';
import { Tooltip } from './Tooltip';

/** Mittel-/langfristig: years as rows, totals "kumuliert" and "Barwert". */
export function HorizonTable({ p, forms, cheapest, compact, discountRate }: { p: Projection; forms: LegalForm[]; cheapest: LegalForm; compact: boolean; discountRate: number }) {
  const L = useLabels();
  const t = useT();
  const last = p.years.length - 1;
  const cls = (f: LegalForm) => `num${f === cheapest ? ' best' : ''}`;
  return (
    <div className="table-scroll">
      <table className="results">
        <caption className="sr-only">{t('hz.caption', { n: p.years.length })}</caption>
        <thead><tr>
          <th scope="col" className="rowhead"><span className="sr-only">{t('hz.year')}</span></th>
          {forms.map((f) => <th key={f} scope="col" className={f === cheapest ? 'best' : ''}>{L.form[f]}</th>)}
        </tr></thead>
        <tbody>
          {!compact && p.years.map((y, k) => (
            <tr key={y}>
              <th scope="row" className="rowhead">{y} <span className="hint-inline">{t('hz.kst', { rate: pctLabel(p.byForm.GMBH.yearly[k].kstRate) })}</span></th>
              {forms.map((f) => <td key={f} className={cls(f)}>{formatEur(p.byForm[f].yearly[k].totalTax)}</td>)}
            </tr>
          ))}
          {forms.includes('GMBH') && p.byForm.GMBH.finalDistributionTax > 0 && (
            <tr className="memo"><th scope="row" className="rowhead">{t('hz.final', { year: p.years[last] })}</th>
              {forms.map((f) => <td key={f} className={cls(f)}>{f === 'GMBH' ? formatEur(p.byForm.GMBH.finalDistributionTax) : '–'}</td>)}</tr>
          )}
        </tbody>
        <tfoot>
          <tr className="total"><th scope="row" className="rowhead">{t('hz.cumulative', { from: p.years[0], to: p.years[last] })}</th>
            {forms.map((f) => <td key={f} className={cls(f)}>{formatEur(p.byForm[f].total)}</td>)}</tr>
          <tr><th scope="row" className="rowhead"><span className="cell cell--left">{t('hz.npv', { rate: pctLabel(discountRate) })}
            <Tooltip label={t('hz.npv_tip_label')}><span>{t('hz.npv_tip')}</span></Tooltip></span></th>
            {forms.map((f) => <td key={f} className={cls(f)}>{formatEur(p.byForm[f].npv)}</td>)}</tr>
          {p.breakEvenYear && <tr className="memo"><th scope="row" className="rowhead">{t('hz.breakeven')}</th><td colSpan={forms.length} className="num">{p.breakEvenYear}</td></tr>}
        </tfoot>
      </table>
    </div>
  );
}
