import { de } from './de';
import { en } from './en';
import { uk } from './uk';

export type Lang = 'de' | 'en' | 'uk';
export const LANGS: readonly Lang[] = ['de', 'en', 'uk'];
export type MsgKey = keyof typeof de;
/** A dictionary has exactly the keys of the German source; a missing key is a compile error. */
export type Messages = { readonly [K in MsgKey]: string };
export type Params = Readonly<Record<string, string | number>>;

export const dictionaries: Record<Lang, Messages> = { de, en, uk };

/** Translator function; `lang` tells which language it speaks (engine formatting follows it). */
export interface Msg {
  (key: MsgKey, params?: Params): string;
  readonly lang: Lang;
}

const fill = (text: string, params?: Params): string =>
  params ? text.replace(/\{(\w+)\}/g, (whole, name: string) => (name in params ? String(params[name]) : whole)) : text;

export function makeMsg(lang: Lang): Msg {
  const dict = dictionaries[lang];
  const f = ((key: MsgKey, params?: Params) => fill(dict[key] ?? de[key], params)) as { (key: MsgKey, params?: Params): string; lang?: Lang };
  Object.defineProperty(f, 'lang', { value: lang, enumerable: true });
  return f as Msg;
}

const cache = new Map<Lang, Msg>();
export const msgFor = (lang: Lang): Msg => { let m = cache.get(lang); if (!m) { m = makeMsg(lang); cache.set(lang, m); } return m; };
export const deMsg: Msg = msgFor('de');

/** Locale used for number and currency formats (SPEC §9.8): de-DE, en-GB, uk-UA; always EUR. */
export const LOCALES: Record<Lang, string> = { de: 'de-DE', en: 'en-GB', uk: 'uk-UA' };

/** Plural helper: forms for the Intl.PluralRules categories (uk needs one/few/many). */
export function plural(lang: Lang, n: number, forms: Partial<Record<Intl.LDMLPluralRule, string>> & { other: string }): string {
  const rule = new Intl.PluralRules(LOCALES[lang]).select(n);
  return forms[rule] ?? forms.other;
}

export const isLang = (v: unknown): v is Lang => v === 'de' || v === 'en' || v === 'uk';
/** Initial language: URL hash → stored choice → navigator.language → de. */
export function detectLang(hash: string, stored: string | null, navigatorLang: string | undefined): Lang {
  const h = hash.replace(/^#/, '').toLowerCase();
  if (isLang(h)) return h;
  if (isLang(stored)) return stored;
  const n = (navigatorLang ?? '').toLowerCase();
  if (n.startsWith('uk')) return 'uk';
  if (n.startsWith('en')) return 'en';
  return 'de';
}

/**
 * Active language for formatting and engine texts. Engine entry points scope it with `withLang(ctx.msg?.lang, ...)`,
 * the UI sets it with `setLang` while rendering. Everything is synchronous, so a plain module variable is sufficient.
 */
let current: Lang = 'de';
export const getLang = (): Lang => current;
export const setLang = (l: Lang): void => { current = l; };
export function withLang<T>(lang: Lang | undefined, fn: () => T): T {
  if (!lang || lang === current) return fn();
  const prev = current; current = lang;
  try { return fn(); } finally { current = prev; }
}
/** Translate with the active language (German when nothing is set). */
export const tr = (key: MsgKey, params?: Params): string => msgFor(current)(key, params);
