import { useMemo, useState } from 'react';
import { analyze, formatEur, project } from '../engine';
import type { Inputs } from '../engine';
import { FORM_LABEL } from '../labels';
import { MAX_SCENARIOS, useScenarios } from '../hooks/useScenarios';

export function Scenarios({ inputs, onLoad }: { inputs: Inputs; onLoad: (i: Inputs) => void }) {
  const { list, save, remove, full } = useScenarios();
  const [name, setName] = useState('');
  const rows = useMemo(() => list.map((s) => {
    const c = analyze(s.inputs);
    const p = project(s.inputs, 10, undefined, { lean: true });
    return { s, c, npv: p.byForm[c.cheapest].npv };
  }), [list]);
  return (
    <section className="card" aria-labelledby="scn-h">
      <h2 id="scn-h">Szenarien vergleichen</h2>
      <form className="scn-form" onSubmit={(e) => { e.preventDefault(); if (!full) { save(name, inputs); setName(''); } }}>
        <label className="sr-only" htmlFor="scn-name">Name des Szenarios</label>
        <input id="scn-name" type="text" value={name} placeholder="Name, z. B. „mit Investition“" onChange={(e) => setName(e.target.value)} disabled={full} />
        <button type="submit" className="btn" disabled={full}>Aktuelle Eingaben speichern</button>
      </form>
      <p className="hint">{full ? `Maximal ${MAX_SCENARIOS} Szenarien. Eines löschen, um Platz zu schaffen.` : `Bis zu ${MAX_SCENARIOS} Szenarien werden nur in diesem Browser gespeichert.`}</p>
      {rows.length > 0 && (
        <div className="table-scroll">
          <table className="results">
            <thead><tr><th className="rowhead"><span className="sr-only">Kennzahl</span></th>{rows.map((r) => <th key={r.s.id} scope="col">{r.s.name}</th>)}</tr></thead>
            <tbody>
              <tr><th scope="row" className="rowhead">Gewinn</th>{rows.map((r) => <td key={r.s.id} className="num">{formatEur(r.s.inputs.profit)}</td>)}</tr>
              <tr><th scope="row" className="rowhead">Günstigste Form</th>{rows.map((r) => <td key={r.s.id} className="num">{FORM_LABEL[r.c.cheapest]}</td>)}</tr>
              <tr><th scope="row" className="rowhead">Steuern (Jahr)</th>{rows.map((r) => <td key={r.s.id} className="num">{formatEur(r.c.results[r.c.cheapest].totalTax)}</td>)}</tr>
              <tr className="total"><th scope="row" className="rowhead">Barwert 10 Jahre</th>{rows.map((r) => <td key={r.s.id} className="num">{formatEur(r.npv)}</td>)}</tr>
              <tr><th scope="row" className="rowhead"><span className="sr-only">Aktionen</span></th>{rows.map((r) => (
                <td key={r.s.id} className="num"><button type="button" className="btn btn--link" onClick={() => onLoad(r.s.inputs)}>Laden</button> <button type="button" className="btn btn--link" onClick={() => remove(r.s.id)} aria-label={`${r.s.name} löschen`}>Löschen</button></td>
              ))}</tr>
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
