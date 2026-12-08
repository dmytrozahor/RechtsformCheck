import { useT } from '../i18n/react';

export function Sources() {
  const t = useT();
  return (
    <details id="quellen" className="card sources">
      <summary>{t('src.summary')}</summary>
      <ul>
        <li>{t('src.1')}</li>
        <li>{t('src.2')}</li>
        <li>{t('src.3')}</li>
        <li>{t('src.4')}</li>
        <li>{t('src.5')}</li>
        <li>{t('src.6')}</li>
        <li>{t('src.7')}</li>
      </ul>
      <p className="hint">{t('src.hint')}</p>
    </details>
  );
}
