import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { InputHTMLAttributes, KeyboardEvent, ReactNode } from 'react';
import { createPortal } from 'react-dom';

/** One selectable entry. `value` is shown right-aligned (tabular), `meta` as small muted line, `hint` as title. */
export interface ComboOption { id: string; label: string; value?: string; meta?: string; hint?: string; /** muted special row, listed after the matches */ muted?: boolean }

export interface ComboboxProps {
  /** text of the input (controlled) */
  text: string;
  onText: (text: string) => void;
  options: ComboOption[];
  onSelect: (o: ComboOption) => void;
  /** last row, always shown (e.g. "Eigener Hebesatz eingeben…") */
  customRow?: { label: string; onSelect: () => void };
  /** accessible name of the popup list */
  listLabel: string;
  /** shown when nothing matches and there is no customRow */
  emptyText?: string;
  /** text that never opens the list (e.g. a typed number) */
  suppressList?: (text: string) => boolean;
  inputId?: string;
  inputClassName?: string;
  inputProps?: Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'id' | 'className' | 'role' | 'type'>;
  children?: ReactNode;
}

/* ---------- matching: case, diacritics and umlaut transliteration insensitive ---------- */

const TRANSLIT: Record<string, string> = { ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss', Ä: 'ae', Ö: 'oe', Ü: 'ue' };
/** Normalized string plus a map from each normalized char back to the original index. `translit` writes ö as "oe", otherwise as "o". */
function normalize(s: string, translit: boolean): { text: string; map: number[] } {
  let text = '';
  const map: number[] = [];
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    let piece = translit && TRANSLIT[c] ? TRANSLIT[c] : c.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    if (!translit && c === 'ß') piece = 'ss';
    for (const ch of piece) { text += ch; map.push(i); }
  }
  return { text, map };
}
const VARIANTS = [true, false] as const;

interface Match { rank: number; start: number; end: number }
/** rank 0 = prefix, 1 = word start, 2 = contains; null = no match. Range refers to the original label. */
function matchLabel(label: string, query: string): Match | null {
  let best: Match | null = null;
  for (const hv of VARIANTS) {
    const h = normalize(label, hv);
    for (const qv of VARIANTS) {
      const q = normalize(query.trim(), qv).text;
      if (!q) continue;
      for (let k = h.text.indexOf(q); k >= 0; k = h.text.indexOf(q, k + 1)) {
        const rank = k === 0 ? 0 : /[\p{L}\p{N}]/u.test(h.text[k - 1]) ? 2 : 1;
        best = pick(best, { rank, start: h.map[k], end: h.map[k + q.length - 1] + 1 });
      }
    }
  }
  return best;
}
const pick = (a: Match | null, b: Match): Match => (a && a.rank <= b.rank ? a : b);

/** Filter and order: matches by rank (stable within a rank), then muted rows that match (or all muted rows for an empty query). */
export function filterOptions(options: ComboOption[], query: string): { option: ComboOption; match: Match | null }[] {
  const q = query.trim();
  if (!q) return [...options.filter((o) => !o.muted), ...options.filter((o) => o.muted)].map((option) => ({ option, match: null }));
  const scored = options.map((option, i) => ({ option, i, match: matchLabel(option.label, q) })).filter((x) => x.match);
  const rankOf = (x: { match: Match | null }) => x.match!.rank;
  const normal = scored.filter((x) => !x.option.muted).sort((a, b) => rankOf(a) - rankOf(b) || a.i - b.i);
  // muted special rows only match by prefix or word start, so a single letter does not surface them
  const muted = scored.filter((x) => x.option.muted && x.match!.rank <= 1).sort((a, b) => a.i - b.i);
  return [...normal, ...muted].map(({ option, match }) => ({ option, match }));
}

function Highlighted({ text, match }: { text: string; match: Match | null }) {
  if (!match || match.end <= match.start) return <>{text}</>;
  return <>{text.slice(0, match.start)}<b className="combo__match">{text.slice(match.start, match.end)}</b>{text.slice(match.end)}</>;
}

/** Positions a fixed popup directly under (or, if there is no room, above) the nearest `[data-combo-anchor]` ancestor (else the anchor), full width. */
function usePopupPosition(open: boolean, anchor: React.RefObject<HTMLElement>, popup: React.RefObject<HTMLElement>, deps: unknown[]) {
  const [pos, setPos] = useState<{ left: number; top: number; width: number; maxHeight: number } | null>(null);
  const update = useCallback(() => {
    const a = anchor.current?.closest<HTMLElement>('[data-combo-anchor]') ?? anchor.current;
    if (!a) return;
    const r = a.getBoundingClientRect();
    const vh = document.documentElement.clientHeight;
    const gap = 4, m = 8;
    const below = vh - r.bottom - gap - m, above = r.top - gap - m;
    const h = popup.current?.scrollHeight ?? 0;
    const up = h > below && above > below;
    const maxHeight = Math.max(120, Math.min(280, up ? above : below));
    const top = up ? Math.max(m, r.top - gap - Math.min(h, maxHeight)) : r.bottom + gap;
    setPos({ left: r.left, top, width: r.width, maxHeight });
  }, [anchor, popup]);
  useLayoutEffect(() => { if (open) update(); else setPos(null); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [open, ...deps]);
  useEffect(() => {
    if (!open) return;
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => { window.removeEventListener('resize', update); window.removeEventListener('scroll', update, true); };
  }, [open, update]);
  return pos;
}

/** Accessible combobox (WAI-ARIA 1.2 list autocomplete): popup in a portal, tokens-styled, keyboard and pointer operable. */
export function Combobox({ text, onText, options, onSelect, customRow, listLabel, emptyText, suppressList, inputId, inputClassName, inputProps, children }: ComboboxProps) {
  const uid = useId();
  const listId = `${uid}-list`;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const wrap = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);

  // untouched input showing a chosen option: list everything (an empty query), filter as soon as the user types
  const [edited, setEdited] = useState(false);
  const showAll = !edited && options.some((o) => o.label.toLowerCase() === text.trim().toLowerCase());
  const rows = useMemo(() => filterOptions(options, showAll ? '' : text), [options, text, showAll]);
  // rows + customRow form the navigable items
  const count = rows.length + (customRow ? 1 : 0);
  const hidden = !!suppressList && suppressList(text);
  const show = open && !hidden && (count > 0 || !!emptyText);
  const pos = usePopupPosition(show, wrap, list, [rows.length, text]);

  useEffect(() => { setActive(-1); }, [text, options]);
  useEffect(() => {
    if (!show) return;
    const onDoc = (e: Event) => {
      const t = e.target as Node;
      if (wrap.current?.contains(t) || list.current?.contains(t)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('touchstart', onDoc);
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('touchstart', onDoc); };
  }, [show]);

  const optId = (i: number) => `${uid}-o${i}`;
  useEffect(() => {
    if (!show || active < 0) return;
    document.getElementById(optId(active))?.scrollIntoView({ block: 'nearest' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, show]);

  const choose = (i: number) => {
    setOpen(false);
    setEdited(false);
    if (i < rows.length) onSelect(rows[i].option);
    else if (customRow) customRow.onSelect();
    input.current?.focus();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        if (!show) { setOpen(true); setActive(0); } else setActive((a) => (a + 1) % Math.max(1, count));
        break;
      case 'ArrowUp':
        e.preventDefault();
        if (!show) { setOpen(true); setActive(count - 1); } else setActive((a) => (a <= 0 ? count - 1 : a - 1));
        break;
      case 'Home': if (show && active >= 0) { e.preventDefault(); setActive(0); } break;
      case 'End': if (show && active >= 0) { e.preventDefault(); setActive(count - 1); } break;
      case 'Enter': if (show && active >= 0) { e.preventDefault(); choose(active); } break;
      case 'Escape': if (show) { e.preventDefault(); e.stopPropagation(); setOpen(false); } break;
      case 'Tab': setOpen(false); break;
      default: break;
    }
  };

  const item = (i: number, content: ReactNode, cls: string, title?: string) => (
    <div key={i} id={optId(i)} role="option" aria-selected={active === i} className={`combo__opt${active === i ? ' is-active' : ''}${cls}`} title={title}
      onMouseEnter={() => setActive(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => choose(i)}>
      {content}
    </div>
  );

  return (
    <div className="combo" ref={wrap}>
      <div className="combo__anchor">
        {children}
        <input ref={input} id={inputId} type="text" className={inputClassName} role="combobox" aria-autocomplete="list" aria-haspopup="listbox"
          aria-expanded={show} aria-controls={listId} aria-activedescendant={show && active >= 0 ? optId(active) : undefined}
          autoComplete="off" value={text} {...inputProps}
          onChange={(e) => { setEdited(true); onText(e.target.value); setOpen(true); }}
          onFocus={() => { setEdited(false); setOpen(true); }} onClick={() => setOpen(true)} onKeyDown={onKeyDown} />
      </div>
      {show && createPortal(
        <div ref={list} id={listId} role="listbox" aria-label={listLabel} className="combo__list"
          style={{ left: pos?.left ?? 0, top: pos?.top ?? 0, width: pos?.width, maxHeight: pos?.maxHeight, visibility: pos ? 'visible' : 'hidden' }}>
          {rows.map((r, i) => item(i, (
            <>
              <span className="combo__name"><Highlighted text={r.option.label} match={r.match} /></span>
              {r.option.value && <span className="combo__val">{r.option.value}</span>}
              {r.option.meta && <span className="combo__meta">{r.option.meta}</span>}
            </>
          ), r.option.muted ? ' combo__opt--muted' : '', r.option.hint))}
          {customRow && item(rows.length, <span className="combo__name">{customRow.label}</span>, ' combo__opt--custom')}
          {count === 0 && emptyText && <div className="combo__empty">{emptyText}</div>}
        </div>,
        document.body,
      )}
    </div>
  );
}
