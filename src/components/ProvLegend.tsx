import type { Provenance } from '../engine';
import { Badge } from './Badge';
import { useLabels } from '../labels';
import { useT } from '../i18n/react';

const ORDER: Provenance[] = ['user', 'default', 'preset', 'law', 'assumption', 'calculated'];

export function ProvLegend() {
  const L = useLabels();
  const t = useT();
  return (
    <section className="card" aria-labelledby="legend-h">
      <h2 id="legend-h">{t('leg.title')}</h2>
      <ul className="legend">
        {ORDER.map((p) => <li key={p}><Badge p={p} /> <span>{L.provMeaning[p]}</span></li>)}
      </ul>
    </section>
  );
}
