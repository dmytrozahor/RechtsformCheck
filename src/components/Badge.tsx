import type { Provenance } from '../engine';
import { useLabels } from '../labels';

export function Badge({ p }: { p: Provenance }) {
  const L = useLabels();
  return <span className={`prov prov--${p}`} title={L.provMeaning[p]}>{L.provLabel[p]}<span className="sr-only"> ({L.provMeaning[p]})</span></span>;
}
