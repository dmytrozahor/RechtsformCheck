import type { LegalForm, Projection } from '../engine';
import { formatEur } from '../engine';
import { FORM_LABEL } from '../labels';
import { pctLabel } from './util';
import { Tooltip } from './Tooltip';

/** Mittel-/langfristig: years as rows, totals "kumuliert" and "Barwert". */
export function HorizonTable({ p, forms, cheapest, compact, discountRate }: { p: Projection; forms: LegalForm[]; cheapest: LegalForm; compact: boolean; discountRate: number }) {
  const last = p.years.length - 1;
  const cls = (f: LegalForm) => `num${f === cheapest ? ' best' : ''}`;
  return (
    <div className="table-scroll">
      <table className="results">
        <caption className="sr-only">Steuern nach Rechtsform über {p.years.length} Jahre</caption>
        <thead><tr>
          <th scope="col" className="rowhead"><span className="sr-only">Jahr</span></th>
          {forms.map((f) => <th key={f} scope="col" className={f === cheapest ? 'best' : ''}>{FORM_LABEL[f]}</th>)}
        </tr></thead>
        <tbody>
          {!compact && p.years.map((y, k) => (
            <tr key={y}>
              <th scope="row" className="rowhead">{y} <span className="hint-inline">KSt {pctLabel(p.byForm.GMBH.yearly[k].kstRate)}</span></th>
              {forms.map((f) => <td key={f} className={cls(f)}>{formatEur(p.byForm[f].yearly[k].totalTax)}</td>)}
            </tr>
          ))}
          {forms.includes('GMBH') && p.byForm.GMBH.finalDistributionTax > 0 && (
            <tr className="memo"><th scope="row" className="rowhead">Schlussausschüttung {p.years[last]} (GmbH)</th>
              {forms.map((f) => <td key={f} className={cls(f)}>{f === 'GMBH' ? formatEur(p.byForm.GMBH.finalDistributionTax) : '–'}</td>)}</tr>
          )}
        </tbody>
        <tfoot>
          <tr className="total"><th scope="row" className="rowhead">kumuliert {p.years[0]}–{p.years[last]}</th>
            {forms.map((f) => <td key={f} className={cls(f)}>{formatEur(p.byForm[f].total)}</td>)}</tr>
          <tr><th scope="row" className="rowhead"><span className="cell cell--left">Barwert (Zins {pctLabel(discountRate)})
            <Tooltip label="Barwert erklärt"><span>Barwert = Σ Steuer im Jahr t ÷ (1 + Zins)^(t − 2026). Spätere Zahlungen zählen weniger, weil Geld heute mehr wert ist.</span></Tooltip></span></th>
            {forms.map((f) => <td key={f} className={cls(f)}>{formatEur(p.byForm[f].npv)}</td>)}</tr>
          {p.breakEvenYear && <tr className="memo"><th scope="row" className="rowhead">GmbH kumuliert günstiger ab</th><td colSpan={forms.length} className="num">{p.breakEvenYear}</td></tr>}
        </tfoot>
      </table>
    </div>
  );
}
