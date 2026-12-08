import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import type { ReactNode } from 'react';
import { detectLang, msgFor, setLang, isLang } from './index';
import type { Lang, Msg } from './index';

const STORAGE_KEY = 'rechtsformcheck.lang';

interface LangCtx { lang: Lang; t: Msg; setLang: (l: Lang) => void }
const Ctx = createContext<LangCtx>({ lang: 'de', t: msgFor('de'), setLang: () => undefined });

const readStored = (): string | null => { try { return window.localStorage.getItem(STORAGE_KEY); } catch { return null; } };
const writeStored = (l: Lang): void => { try { window.localStorage.setItem(STORAGE_KEY, l); } catch { /* storage unavailable (private mode) */ } };
/** Hash for a language: German is the default and keeps a clean URL. */
export const hashFor = (l: Lang): string => (l === 'de' ? '' : `#${l}`);

export function initialLang(): Lang {
  return detectLang(window.location.hash, readStored(), window.navigator.language);
}

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);
  // formatting helpers of the engine read the active language synchronously while rendering
  setLang(lang);
  const choose = useCallback((l: Lang) => {
    setLangState(l);
    writeStored(l);
    const hash = hashFor(l);
    const url = `${window.location.pathname}${window.location.search}${hash}`;
    if (hash !== window.location.hash) window.history.replaceState(null, '', url);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = msgFor(lang)('ui.doc_title');
  }, [lang]);
  useEffect(() => {
    const onHash = () => { const h = window.location.hash.replace(/^#/, '').toLowerCase(); if (isLang(h)) setLangState(h); };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  const value = useMemo<LangCtx>(() => ({ lang, t: msgFor(lang), setLang: choose }), [lang, choose]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useLang = (): LangCtx => useContext(Ctx);
export const useT = (): Msg => useContext(Ctx).t;

/** Renders a subtree in a fixed language without touching the app language (adviser view "Deutsch drucken"). */
export function LangScope({ lang, children }: { lang: Lang; children: ReactNode }) {
  const { setLang: choose } = useContext(Ctx);
  const value = useMemo<LangCtx>(() => ({ lang, t: msgFor(lang), setLang: choose }), [lang, choose]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
