import { useT } from '../i18n/react';

export function Sources() {
  const t = useT();
  return (
    <section id="quellen" className="card sources" aria-labelledby="src-h">
      <h2 id="src-h">{t('src.summary')}</h2>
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
    </section>
  );
}
