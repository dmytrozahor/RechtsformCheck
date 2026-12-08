import type { ViewHorizon } from '../engine';
import type { Depth } from '../state/inputsReducer';
import { Segmented } from './fields';

export function DepthControl({ value, onChange }: { value: Depth; onChange: (d: Depth) => void }) {
  return <Segmented name="depth" label="Detailgrad" value={value} onChange={onChange}
    options={[{ value: 'einfach', label: 'Einfach' }, { value: 'detail', label: 'Detail' }, { value: 'lern', label: 'Lernmodus' }]} />;
}

export function HorizonControl({ value, onChange }: { value: ViewHorizon; onChange: (h: ViewHorizon) => void }) {
  return <Segmented name="horizon" label="Zeithorizont" value={value} onChange={onChange}
    options={[{ value: 'short', label: 'Kurzfristig' }, { value: 'medium', label: 'Mittelfristig' }, { value: 'long', label: 'Langfristig' }]} />;
}
