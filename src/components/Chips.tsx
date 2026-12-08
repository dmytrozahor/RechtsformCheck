import type { Expr } from '../engine';
import { fmtValue } from '../engine';
import { Badge } from './Badge';

/** Formula as chips colored by provenance: [Messbetrag 1.942,50 €] × [Hebesatz 450 %]. */
export function ExprChips({ e, top = true }: { e: Expr; top?: boolean }) {
  if (e.t === 'num') {
    return (
      <span className={`chip chip--${e.provenance}`} title={e.lawRef}>
        {e.label ? <span className="chip__label">{e.label}</span> : null}
        <span className="chip__value">{fmtValue(e.value, e.fmt)}</span>
      </span>
    );
  }
  if (e.t === 'fn') {
    return <span className="chip-group"><span className="chip-op">{e.name}(</span>{e.args.map((a, i) => <span key={i}>{i > 0 && <span className="chip-op">;</span>}<ExprChips e={a} top={false} /></span>)}<span className="chip-op">)</span></span>;
  }
  const wrap = !top && (e.op === '+' || e.op === '−');
  const inner = (() => {
    switch (e.op) {
      case 'min': case 'max': return <><span className="chip-op">{e.op}(</span>{e.args.map((a, i) => <span key={i}>{i > 0 && <span className="chip-op">;</span>}<ExprChips e={a} top={false} /></span>)}<span className="chip-op">)</span></>;
      case 'floor100': return <><span className="chip-op">⌊</span><ExprChips e={e.args[0]} top={false} /><span className="chip-op">⌋₁₀₀</span></>;
      case 'floor1': return <><span className="chip-op">⌊</span><ExprChips e={e.args[0]} top={false} /><span className="chip-op">⌋</span></>;
      default: return <>{e.args.map((a, i) => <span key={i}>{i > 0 && <span className="chip-op">{e.op}</span>}<ExprChips e={a} top={false} /></span>)}</>;
    }
  })();
  return <span className="chip-group">{wrap && <span className="chip-op">(</span>}{inner}{wrap && <span className="chip-op">)</span>}</span>;
}

export function ResultChip({ text }: { text: string }) {
  return <span className="chip chip--result"><span className="chip__value">{text}</span></span>;
}

export { Badge };
