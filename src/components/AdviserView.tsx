import type { Comparison, Inputs, MeasureResult } from '../engine';
import { adviserQuestions, answerSentence, formatEur, formatPercent } from '../engine';
import { FORM_LABEL } from '../labels';
import { Disclaimer } from './Disclaimer';

/** Printable one-page summary for the tax adviser (print CSS hides everything else). */
export function AdviserView({ inputs, comparison, measures, onBack }: { inputs: Inputs; comparison: Comparison; measures: MeasureResult[]; onBack: () => void }) {
  const questions = adviserQuestions(inputs, measures);
  const top = measures.filter((m) => m.effect > 0.5).slice(0, 5);
  return (
    <article className="adviser" aria-labelledby="adv-h">
      <div className="no-print adviser__bar">
        <button type="button" className="btn btn--ghost" onClick={onBack}>Zurück zum Rechner</button>
        <button type="button" className="btn" onClick={() => window.print()}>Drucken oder als PDF speichern</button>
      </div>
      <h2 id="adv-h">Für Steuerberater:in – Zusammenfassung</h2>
      <p className="hint">RechtsformCheck, Steuerrecht 2026, vereinfachte Simulation. Erstellt am {new Date().toLocaleDateString('de-DE')}.</p>
      <p className="adviser__answer">{answerSentence(inputs, comparison)}</p>

      <h3>Angaben</h3>
      <table className="results"><tbody>
        <tr><th scope="row" className="rowhead">Gewinn vor Steuern</th><td className="num">{formatEur(inputs.profit)}</td></tr>
        <tr><th scope="row" className="rowhead">Tätigkeit / Gründer:innen</th><td className="num">{inputs.activity} / {inputs.founders}</td></tr>
        <tr><th scope="row" className="rowhead">Hebesatz</th><td className="num">{inputs.hebesatz} %</td></tr>
        <tr><th scope="row" className="rowhead">Veranlagung</th><td className="num">{inputs.assessment === 'joint' ? 'Zusammen (Splitting)' : 'Einzeln'}</td></tr>
        <tr><th scope="row" className="rowhead">Weitere Einkünfte / Abzüge je Person</th><td className="num">{formatEur(inputs.otherIncome)} / {formatEur(inputs.deductions)}</td></tr>
        <tr><th scope="row" className="rowhead">GmbH: Gehalt je Person / Ausschüttung</th><td className="num">{formatEur(inputs.gfSalary)} / {Math.round(inputs.payoutRatio * 100)} %</td></tr>
      </tbody></table>

      <h3>Ergebnis (Jahr 2026)</h3>
      <table className="results">
        <thead><tr><th className="rowhead"><span className="sr-only">Form</span></th><th scope="col">Steuern gesamt</th><th scope="col">Anteil am Gewinn</th><th scope="col">Netto</th></tr></thead>
        <tbody>{comparison.eligible.map((f) => (
          <tr key={f}><th scope="row" className="rowhead">{FORM_LABEL[f]}</th><td className="num">{formatEur(comparison.results[f].totalTax)}</td><td className="num">{formatPercent(comparison.results[f].effectiveRate)}</td><td className="num">{formatEur(comparison.results[f].netToOwner)}</td></tr>
        ))}</tbody>
      </table>

      {top.length > 0 && <>
        <h3>Geprüfte Sparhebel</h3>
        <ul>{top.map((m) => <li key={m.id}><strong>{m.title}</strong> ({m.type}): {formatEur(m.effect)} dieses Jahr, gilt für {FORM_LABEL[m.form]}. {m.legalBasis}.</li>)}</ul>
      </>}

      <h3>Fragen zur Klärung</h3>
      <ol>{questions.map((q, i) => <li key={i}>{q}</li>)}</ol>

      <h3>Annahmen</h3>
      <p className="hint">Keine Kirchensteuer; keine gewerbesteuerlichen Hinzurechnungen; keine Sozialversicherung für Gesellschafter-Geschäftsführer:innen; Gewinn gleichmäßig auf die Gründer:innen verteilt; Soli auf Abgeltungsteuer ohne Freigrenze.</p>
      <Disclaimer variant="inline" />
    </article>
  );
}
