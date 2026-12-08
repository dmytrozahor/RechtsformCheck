import type { ViewHorizon } from '../engine';
import type { Depth } from '../state/inputsReducer';
import { useT } from '../i18n/react';
import { Segmented } from './fields';

export function DepthControl({ value, onChange }: { value: Depth; onChange: (d: Depth) => void }) {
  const t = useT();
  return <Segmented name="depth" label={t('ctl.depth')} value={value} onChange={onChange}
    options={[{ value: 'einfach', label: t('ctl.depth.einfach') }, { value: 'detail', label: t('ctl.depth.detail') }, { value: 'lern', label: t('ctl.depth.lern') }]} />;
}

export function HorizonControl({ value, onChange }: { value: ViewHorizon; onChange: (h: ViewHorizon) => void }) {
  const t = useT();
  return <Segmented name="horizon" label={t('ctl.horizon')} value={value} onChange={onChange}
    options={[{ value: 'short', label: t('ctl.horizon.short') }, { value: 'medium', label: t('ctl.horizon.medium') }, { value: 'long', label: t('ctl.horizon.long') }]} />;
}
