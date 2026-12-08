import { GLOSSARY } from '../engine';

export function Glossary() {
  return (
    <section className="card" aria-labelledby="gloss-h">
      <h2 id="gloss-h">Glossar</h2>
      <dl className="glossary">
        {GLOSSARY.map((g) => (
          <div key={g.term} className="gloss-item">
            <dt>{g.term}{g.lawRef && <span className="lawref">{g.lawRef}</span>}</dt>
            <dd>{g.definition}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
