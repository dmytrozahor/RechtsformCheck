import type { LegalForm, Result, TaxKey } from '../engine';
import { formatEur, formatEur2, formatPercent } from '../engine';
import { FORM_LABEL, TAX_ROWS } from '../labels';
import { Badge } from './Badge';
import { StepInfo } from './StepInfo';
import { Tooltip } from './Tooltip';

interface Props { results: Record<LegalForm, Result>; forms: LegalForm[]; cheapest: LegalForm; compact?: boolean }

export function ResultTable({ results, forms, cheapest, compact = false }: Props) {
  const rows = compact ? [] : TAX_ROWS.filter((r) => forms.some((f) => results[f].taxes[r.key] > 0));
  const cls = (f: LegalForm) => `num${f === cheapest ? ' best' : ''}`;
  const multi = forms.some((f) => results[f].founders > 1);
  const taxCell = (f: LegalForm, key: TaxKey) => {
    const r = results[f];
    const v = r.taxes[key];
    return (
      <td key={f} className={cls(f)}>
        <span className="cell">{v > 0 ? formatEur2(v) : '–'}<Tooltip label={`Rechenweg ${FORM_LABEL[f]}`}><StepInfo step={r.steps.find((s) => s.key === key)} note={r.rowNotes[key]} /></Tooltip></span>
      </td>
    );
  };
  const fCell = (f: LegalForm, text: string, formula: string, label: string) => (
    <td key={f} className={cls(f)}><span className="cell">{text}<Tooltip label={label}><span className="tooltip__formula">{formula}</span></Tooltip></span></td>
  );
  return (
    <div className="table-scroll">
      <table className="results">
        <caption className="sr-only">Steuerbelastung nach Rechtsform</caption>
        <thead>
          <tr>
            <th scope="col" className="rowhead"><span className="sr-only">Steuerart</span></th>
            {forms.map((f) => (
              <th key={f} scope="col" className={f === cheapest ? 'best' : ''}>
                <span className="form-name">{FORM_LABEL[f]}{results[f].founders > 1 && f !== 'GMBH' ? '' : ''}</span>
                {f === cheapest && <span className="badge badge--positive">Günstigste</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <th scope="row" className="rowhead">
                <span className="cell cell--left"><i className="swatch" style={{ background: row.color }} aria-hidden />{row.label}
                  <Tooltip label={`Warum ${row.label}?`}>
                    {forms.map((f) => results[f].rowNotes[row.key] && <span key={f} className="tt-line"><strong>{FORM_LABEL[f]}:</strong> {results[f].rowNotes[row.key]}</span>)}
                  </Tooltip>
                </span>
              </th>
              {forms.map((f) => taxCell(f, row.key))}
            </tr>
          ))}
          {forms.some((f) => results[f].taxes.par35Credit > 0) && !compact && (
            <tr className="memo">
              <th scope="row" className="rowhead">darin angerechnet: §35 EStG</th>
              {forms.map((f) => (
                <td key={f} className={cls(f)}><span className="cell">{results[f].taxes.par35Credit > 0 ? formatEur2(results[f].taxes.par35Credit) : '–'}
                  {results[f].taxes.par35Credit > 0 && <Tooltip label="Rechenweg §35"><StepInfo step={results[f].steps.find((s) => s.key === 'par35Credit')} /></Tooltip>}</span></td>
              ))}
            </tr>
          )}
        </tbody>
        <tfoot>
          <tr className="total">
            <th scope="row" className="rowhead">Steuern gesamt <Badge p="calculated" /></th>
            {forms.map((f) => <td key={f} className={cls(f)}><span className="cell">{formatEur(results[f].totalTax)}<Tooltip label={`Summe ${FORM_LABEL[f]}`}><StepInfo step={results[f].steps.find((s) => s.key === 'total')} /></Tooltip></span></td>)}
          </tr>
          {multi && <tr>
            <th scope="row" className="rowhead">pro Gründer:in</th>
            {forms.map((f) => fCell(f, formatEur(results[f].perFounder.totalTax), `Steuern gesamt ${formatEur2(results[f].totalTax)} ÷ ${results[f].founders} Gründer:innen = ${formatEur2(results[f].perFounder.totalTax)}`, 'Steuern pro Gründer:in'))}
          </tr>}
          <tr>
            <th scope="row" className="rowhead">Anteil am Gewinn</th>
            {forms.map((f) => fCell(f, formatPercent(results[f].effectiveRate), results[f].formulas.effectiveRate, 'Steuerquote'))}
          </tr>
          <tr>
            <th scope="row" className="rowhead">Netto{multi ? ' gesamt' : ' beim Inhaber'}</th>
            {forms.map((f) => fCell(f, formatEur(results[f].netToOwner), results[f].formulas.netToOwner, 'Netto'))}
          </tr>
          {multi && <tr>
            <th scope="row" className="rowhead">Netto pro Gründer:in</th>
            {forms.map((f) => fCell(f, formatEur(results[f].perFounder.netToOwner), `Netto gesamt ${formatEur2(results[f].netToOwner)} ÷ ${results[f].founders} = ${formatEur2(results[f].perFounder.netToOwner)}`, 'Netto pro Gründer:in'))}
          </tr>}
          {!compact && forms.includes('GMBH') && <tr>
            <th scope="row" className="rowhead">Einbehalten in der GmbH</th>
            {forms.map((f) => fCell(f, f === 'GMBH' ? formatEur(results[f].retainedInCompany) : '–', results[f].formulas.retainedInCompany, 'Einbehaltener Gewinn'))}
          </tr>}
        </tfoot>
      </table>
    </div>
  );
}
