import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

/** Only one tooltip is open at a time: opening one closes the previous. */
let closeActive: (() => void) | null = null;

/**
 * Accessible tooltip. Opens on hover, focus and tap/Enter; closes on mouse leave, blur (Tab), Escape and outside tap.
 * Content is rendered in a portal with position: fixed and clamped to the viewport, so table/scroll containers never clip it.
 */
export function Tooltip({ label, children, trigger }: { label: string; children: ReactNode; below?: boolean; trigger?: ReactNode }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const pinnedRef = useRef(false);
  pinnedRef.current = pinned;
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const tip = useRef<HTMLSpanElement>(null);

  const timer = useRef<number | undefined>(undefined);
  const close = useCallback(() => { setOpen(false); setPinned(false); setPos(null); }, []);
  const leave = useCallback(() => { window.clearTimeout(timer.current); timer.current = window.setTimeout(() => { if (!pinnedRef.current) close(); }, 150); }, [close]);
  const show = useCallback(() => {
    window.clearTimeout(timer.current);
    if (closeActive && closeActive !== close) closeActive();
    closeActive = close;
    setOpen(true);
  }, [close]);

  useEffect(() => () => { if (closeActive === close) closeActive = null; }, [close]);

  useLayoutEffect(() => {
    if (!open || !btn.current || !tip.current) return;
    const r = btn.current.getBoundingClientRect();
    const w = tip.current.offsetWidth, h = tip.current.offsetHeight;
    const vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight;
    const gap = 8, m = 8;
    let left = r.left + r.width / 2 - w / 2;
    left = Math.max(m, Math.min(left, vw - w - m));
    let top = r.top - h - gap;
    if (top < m) top = Math.min(r.bottom + gap, vh - h - m);
    setPos({ left, top: Math.max(m, top) });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: Event) => {
      const t = e.target as Node;
      if (btn.current?.contains(t) || tip.current?.contains(t)) return;
      close();
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { close(); btn.current?.focus(); } };
    const onScroll = () => { if (!pinned) close(); };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('touchstart', onDoc);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('touchstart', onDoc);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open, pinned, close]);

  return (
    <span className="tip">
      <button ref={btn} type="button" className={trigger ? 'tip-trigger' : 'info-icon'} aria-label={label}
        aria-describedby={open ? id : undefined} aria-expanded={open}
        onMouseEnter={show} onMouseLeave={leave}
        onFocus={show} onBlur={close}
        onClick={() => { if (open && pinned) close(); else { show(); setPinned(true); } }}>
        {trigger ?? 'i'}
      </button>
      {open && createPortal(
        <span role="tooltip" id={id} ref={tip} className="tooltip tooltip--portal"
          style={{ left: pos?.left ?? 0, top: pos?.top ?? 0, visibility: pos ? 'visible' : 'hidden' }}
          onMouseEnter={show} onMouseLeave={leave}>
          {children}
        </span>,
        document.body,
      )}
    </span>
  );
}
