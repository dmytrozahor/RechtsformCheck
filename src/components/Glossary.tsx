import { useMemo } from 'react';
import { glossaryFor } from '../engine';
import { useT } from '../i18n/react';

export function Glossary() {
  const t = useT();
  const entries = useMemo(() => glossaryFor(t), [t]);
  return (
    <section className="card" aria-labelledby="gloss-h">
      <h2 id="gloss-h">{t('gloss.title')}</h2>
      <dl className="glossary">
        {entries.map((g) => (
          <div key={g.term} className="gloss-item">
            <dt>{g.term}{g.lawRef && <span className="lawref">{g.lawRef}</span>}</dt>
            <dd>{g.definition}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
