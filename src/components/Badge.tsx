import type { Provenance } from '../engine';
import { PROV_LABEL, PROV_MEANING } from '../labels';

export function Badge({ p }: { p: Provenance }) {
  return <span className={`prov prov--${p}`} title={PROV_MEANING[p]}>{PROV_LABEL[p]}<span className="sr-only"> ({PROV_MEANING[p]})</span></span>;
}
