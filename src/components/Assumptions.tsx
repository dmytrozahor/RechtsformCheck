import { Badge } from './Badge';
import { useT } from '../i18n/react';

const COUNT = 15;

export function Assumptions() {
  const t = useT();
  const items = Array.from({ length: COUNT }, (_, i) => t(`as.${i + 1}` as 'as.1'));
  return (
    <section className="card" aria-labelledby="assump-h">
      <h2 id="assump-h">{t('as.title')}</h2>
      <ul className="assump">{items.map((x) => <li key={x}><Badge p="assumption" /> <span>{x}</span></li>)}</ul>
    </section>
  );
}
