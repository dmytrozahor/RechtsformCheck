import { useT } from '../i18n/react';

export function Disclaimer({ variant }: { variant: 'inline' | 'footer' }) {
  const t = useT();
  return <p className={`disclaimer disclaimer--${variant}`} role="note">{t('ui.disclaimer')}</p>;
}
