// The language of the site. English and Khmer live in src/locales; this file picks one and hands out `t`.
// A visitor sees Khmer when the phone's main language is Khmer (or when they chose it before);
// everyone else sees English. The choice is kept in the browser's localStorage, never in a cookie.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import en from './locales/en.js';
import km from './locales/km.js';

const DICTS = { en, km };
const STORAGE_KEY = 'vyzx-lang';

export const LANGS = [
  { id: 'en', label: 'EN' },
  { id: 'km', label: 'ខ្មែរ' },
];

export function detectLang() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && DICTS[saved]) return saved;
  } catch { /* storage can be blocked: fall through to the phone's language */ }
  // The main language of the phone decides. (A phone set to English with Khmer further down its list stays English.)
  return /^km\b/i.test(navigator.language || '') ? 'km' : 'en';
}

function translate(lang, key, vars) {
  let text = DICTS[lang]?.[key] ?? en[key] ?? key;
  if (vars) {
    for (const [name, value] of Object.entries(vars)) text = text.replaceAll(`{${name}}`, String(value));
  }
  return text;
}

const I18nContext = createContext(null);

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(detectLang);

  const setLang = useCallback((next) => {
    if (!DICTS[next]) return;
    setLangState(next);
    try { localStorage.setItem(STORAGE_KEY, next); } catch { /* the choice then lasts until the tab closes */ }
  }, []);

  // The language also decides which fonts and line heights the stylesheet uses.
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  const t = useCallback((key, vars) => translate(lang, key, vars), [lang]);
  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}
