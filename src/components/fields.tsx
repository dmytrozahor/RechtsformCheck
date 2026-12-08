import { useEffect, useId, useState } from 'react';
import type { ReactNode } from 'react';
import { INPUT_HELP } from '../engine';
import type { Provenance } from '../engine';
import { Badge } from './Badge';
import { Tooltip } from './Tooltip';

export function Label({ htmlFor, k, text, prov }: { htmlFor?: string; k: string; text: string; prov?: Provenance }) {
  const h = INPUT_HELP[k];
  return (
    <div className="label-row">
      {htmlFor ? <label htmlFor={htmlFor}>{text}</label> : <span className="label-text">{text}</span>}
      {h && (
        <Tooltip label={`Info: ${h.title}`}>
          <strong>{h.title}</strong><span>{h.text}</span>{h.lawRef && <span className="tooltip__ref">{h.lawRef}</span>}
        </Tooltip>
      )}
      {prov && <Badge p={prov} />}
    </div>
  );
}

const nf = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 });
export const formatDE = (v: number) => nf.format(v);

/** "1234,5" while typing -> "1.234,5"; value parsed alongside. Negative values are not accepted. */
export function typing(raw: string): { text: string; value: number } {
  const clean = raw.replace(/[^\d,]/g, '');
  const [intRaw, ...rest] = clean.split(',');
  const int = intRaw.replace(/^0+(?=\d)/, '');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const dec = rest.join('').slice(0, 2);
  const text = grouped + (rest.length ? `,${dec}` : '');
  return { text, value: Number(`${int || '0'}${dec ? `.${dec}` : ''}`) };
}

interface NumProps {
  k: string; label: string; value: number; onChange: (v: number) => void; suffix: string;
  prov?: Provenance; error?: string; placeholder?: string; scale?: number;
}

/** Amount / percentage field with thousands separators while typing (de-DE). `scale` 100 shows fractions as percent. */
export function AmountField({ k, label, value, onChange, suffix, prov, error, placeholder, scale = 1 }: NumProps) {
  const id = useId();
  const shown = (v: number) => (v === 0 ? '' : formatDE(Math.round(v * scale * 100) / 100));
  const [text, setText] = useState(shown(value));
  useEffect(() => { if (typing(text).value !== Math.round(value * scale * 100) / 100) setText(shown(value)); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [value]);
  return (
    <div className="field">
      <Label htmlFor={id} k={k} text={label} prov={prov} />
      <div className={`input-wrap${error ? ' input-wrap--error' : ''}`}>
        <input id={id} type="text" inputMode="decimal" autoComplete="off" value={text} placeholder={placeholder}
          aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-e` : undefined}
          onChange={(e) => { const t = typing(e.target.value); setText(t.text); onChange(t.value / scale); }}
          onBlur={() => setText(shown(value))} />
        <span className="suffix">{suffix}</span>
      </div>
      {error && <p id={`${id}-e`} className="hint hint--error">{error}</p>}
    </div>
  );
}

export function Segmented<T extends string>({ label, value, options, onChange, name }: {
  label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; name: string;
}) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <label key={o.value} className={value === o.value ? 'seg-on' : ''}>
          <input type="radio" name={name} checked={value === o.value} onChange={() => onChange(o.value)} />
          {o.label}
        </label>
      ))}
    </div>
  );
}

export function Block({ title, children, defaultOpen = false }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  return (
    <details className="block fold" open={defaultOpen}>
      <summary>{title}</summary>
      <div className="fold-body">{children}</div>
    </details>
  );
}
