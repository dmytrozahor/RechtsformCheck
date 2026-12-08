import { e2, n0, nx, pc, texNum, texText } from './text';
import type { Expr, ExprOp, Fmt, Operand, Provenance } from './types';
import { tr } from '../i18n';

export const num = (value: number, label: string | undefined, provenance: Provenance = 'calculated', o: { lawRef?: string; fmt?: Fmt } = {}): Expr =>
  ({ t: 'num', value, label, provenance, lawRef: o.lawRef, fmt: o.fmt ?? 'eur' });
const mk = (op: ExprOp) => (...args: Expr[]): Expr => ({ t: 'op', op, args });
export const add = mk('+');
export const sub = mk('−');
export const mul = mk('×');
export const div = mk('÷');
export const min = mk('min');
export const max = mk('max');
export const floor100 = (a: Expr): Expr => ({ t: 'op', op: 'floor100', args: [a] });
export const floor1 = (a: Expr): Expr => ({ t: 'op', op: 'floor1', args: [a] });
export const fn = (name: string, value: number, ...args: Expr[]): Expr => ({ t: 'fn', name, value, args });
export const zero = (): Expr => num(0, undefined, 'calculated');

export function evalExpr(e: Expr): number {
  if (e.t === 'num') return e.value;
  if (e.t === 'fn') return e.value;
  const a = e.args.map(evalExpr);
  switch (e.op) {
    case '+': return a.reduce((x, y) => x + y, 0);
    case '−': return a.slice(1).reduce((x, y) => x - y, a[0]);
    case '×': return a.reduce((x, y) => x * y, 1);
    case '÷': return a.slice(1).reduce((x, y) => (y === 0 ? 0 : x / y), a[0]);
    case 'min': return Math.min(...a);
    case 'max': return Math.max(...a);
    case 'floor100': return Math.floor(a[0] / 100) * 100;
    case 'floor1': return Math.floor(a[0]);
  }
}

export function fmtValue(v: number, fmt: Fmt): string {
  switch (fmt) {
    case 'eur': return e2(v);
    case 'pct': return pc(v);
    case 'int': return n0(v);
    default: return nx(v);
  }
}

const PREC: Record<string, number> = { '+': 1, '−': 1, '×': 2, '÷': 2 };

/** Plain-text rendering with labels and values ("Messbetrag 1.942,50 € × Hebesatz 450 %"). */
export function toText(e: Expr, parent = 0): string {
  if (e.t === 'num') return `${e.label ? `${e.label} ` : ''}${fmtValue(e.value, e.fmt)}`;
  if (e.t === 'fn') return `${e.name}(${e.args.map((a) => toText(a)).join('; ')})`;
  const args = e.args.map((a) => toText(a, PREC[e.op] ?? 0));
  switch (e.op) {
    case 'min': case 'max': return `${e.op}(${e.args.map((a) => toText(a)).join('; ')})`;
    case 'floor100': return tr('expr.abgerundet_auf_100', { args: toText(e.args[0]) });
    case 'floor1': return tr('expr.abgerundet', { args: toText(e.args[0]) });
    default: {
      const s = args.join(` ${e.op} `);
      return (PREC[e.op] ?? 0) < parent ? `(${s})` : s;
    }
  }
}

/** Symbolic (labels) or substituted (numbers) KaTeX. */
export function toTex(e: Expr, mode: 'sym' | 'val', parent = 0): string {
  if (e.t === 'num') {
    if (mode === 'sym' && e.label) return texText(e.label);
    return texNum(fmtValue(e.value, e.fmt));
  }
  if (e.t === 'fn') return `\\mathrm{${e.name.replace(/[^A-Za-z0-9§ ]/g, '').replace(/ /g, '\\,')}}\\left(${e.args.map((a) => toTex(a, mode)).join('; ')}\\right)`;
  switch (e.op) {
    case 'min': case 'max': return `\\${e.op}\\left(${e.args.map((a) => toTex(a, mode)).join('; ')}\\right)`;
    case 'floor100': return `\\left\\lfloor ${toTex(e.args[0], mode)} \\right\\rfloor_{100}`;
    case 'floor1': return `\\left\\lfloor ${toTex(e.args[0], mode)} \\right\\rfloor`;
    default: {
      const sym = e.op === '×' ? '\\cdot' : e.op === '÷' ? '\\div' : e.op === '−' ? '-' : '+';
      const s = e.args.map((a) => toTex(a, mode, PREC[e.op] ?? 0)).join(` ${sym} `);
      return (PREC[e.op] ?? 0) < parent ? `\\left(${s}\\right)` : s;
    }
  }
}

export function operandsOf(e: Expr): Operand[] {
  const out: Operand[] = [];
  const seen = new Set<string>();
  (function walk(x: Expr) {
    if (x.t === 'num') {
      if (!x.label) return;
      const value = fmtValue(x.value, x.fmt);
      const k = `${x.label}|${value}`;
      if (seen.has(k)) return;
      seen.add(k);
      out.push({ label: x.label, value, provenance: x.provenance, lawRef: x.lawRef });
    } else x.args.forEach(walk);
  })(e);
  return out;
}

export function texChain(label: string, e: Expr, result: string): string {
  if (e.t === 'num') return `${texText(label)} = ${texNum(result)}`;
  return `\\begin{aligned}${texText(label)} &= ${toTex(e, 'sym')} \\\\ &= ${toTex(e, 'val')} \\\\ &= ${texNum(result)}\\end{aligned}`;
}
