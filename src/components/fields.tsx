import { useEffect, useId, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { inputHelpFor } from '../engine';
import { LOCALES } from '../i18n';
import type { Lang } from '../i18n';
import { useLang } from '../i18n/react';
import type { Provenance } from '../engine';
import { Badge } from './Badge';
import { Tooltip } from './Tooltip';

export function Label({ htmlFor, k, text, prov }: { htmlFor?: string; k: string; text: string; prov?: Provenance }) {
  const { t, lang } = useLang();
  const h = useMemo(() => inputHelpFor(t)[k], [t, k, lang]);
  return (
    <div className="label-row">
      {htmlFor ? <label htmlFor={htmlFor}>{text}</label> : <span className="label-text">{text}</span>}
      {h && (
        <Tooltip label={t('fld.info', { title: h.title })}>
          <strong>{h.title}</strong><span>{h.text}</span>{h.lawRef && <span className="tooltip__ref">{h.lawRef}</span>}
        </Tooltip>
      )}
      {prov && <Badge p={prov} />}
    </div>
  );
}

interface NumFmt { group: string; decimal: string; nf: Intl.NumberFormat }
const numFmts: Partial<Record<Lang, NumFmt>> = {};
/** Group and decimal separator of the language (de: 1.234,5 · en: 1,234.5 · uk: 1 234,5). */
function numFmt(lang: Lang): NumFmt {
  let f = numFmts[lang];
  if (!f) {
    const nf = new Intl.NumberFormat(LOCALES[lang], { maximumFractionDigits: 2, useGrouping: true });
    const parts = nf.formatToParts(1234567.5);
    f = { nf, group: lang === 'uk' ? '\u00a0' : parts.find((x) => x.type === 'group')?.value ?? ',', decimal: parts.find((x) => x.type === 'decimal')?.value ?? '.' };
    numFmts[lang] = f;
  }
  return f;
}
export const formatDE = (v: number, lang: Lang = 'de') => numFmt(lang).nf.format(v);

/** "1234,5" while typing -> "1.234,5" (language specific separators); value parsed alongside. Negative values are not accepted. */
export function typing(raw: string, lang: Lang = 'de'): { text: string; value: number } {
  const { group, decimal } = numFmt(lang);
  // German: only "," is decimal ("." is the group separator). English: "." is decimal. Ukrainian: "," and "." both mean decimal.
  const isDec = (c: string) => (lang === 'de' ? c === ',' : lang === 'en' ? c === '.' : c === ',' || c === '.');
  let int = '', dec = '', seenDec = false;
  for (const c of raw) {
    if (/\d/.test(c)) { if (seenDec) dec += c; else int += c; }
    else if (!seenDec && isDec(c)) seenDec = true;
  }
  dec = dec.slice(0, 2);
  int = int.replace(/^0+(?=\d)/, '');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, group);
  const text = grouped + (seenDec ? `${decimal}${dec}` : '');
  return { text, value: Number(`${int || '0'}${dec ? `.${dec}` : ''}`) };
}

interface NumProps {
  k: string; label: string; value: number; onChange: (v: number) => void; suffix: string;
  prov?: Provenance; error?: string; placeholder?: string; scale?: number;
}

/** Amount / percentage field with thousands separators while typing (de-DE). `scale` 100 shows fractions as percent. */
export function AmountField({ k, label, value, onChange, suffix, prov, error, placeholder, scale = 1 }: NumProps) {
  const id = useId();
  const { lang } = useLang();
  const shown = (v: number) => (v === 0 ? '' : formatDE(Math.round(v * scale * 100) / 100, lang));
  const [text, setText] = useState(shown(value));
  useEffect(() => { if (typing(text, lang).value !== Math.round(value * scale * 100) / 100) setText(shown(value)); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [value]);
  useEffect(() => { setText(shown(value)); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [lang]);
  return (
    <div className="field">
      <Label htmlFor={id} k={k} text={label} prov={prov} />
      <div className={`input-wrap${error ? ' input-wrap--error' : ''}`}>
        <input id={id} type="text" inputMode="decimal" autoComplete="off" value={text} placeholder={placeholder}
          aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-e` : undefined}
          onChange={(e) => { const r = typing(e.target.value, lang); setText(r.text); onChange(r.value / scale); }}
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
