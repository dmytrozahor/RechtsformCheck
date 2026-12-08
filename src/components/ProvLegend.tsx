import type { Provenance } from '../engine';
import { Badge } from './Badge';
import { PROV_MEANING } from '../labels';

const ORDER: Provenance[] = ['user', 'default', 'preset', 'law', 'assumption', 'calculated'];

export function ProvLegend() {
  return (
    <section className="card" aria-labelledby="legend-h">
      <h2 id="legend-h">Woher kommen die Werte?</h2>
      <ul className="legend">
        {ORDER.map((p) => <li key={p}><Badge p={p} /> <span>{PROV_MEANING[p]}</span></li>)}
      </ul>
    </section>
  );
}
