// Light or dark. The first visit follows the phone's setting (public/theme.js paints it before the page shows);
// once a visitor presses the button, their choice is kept in localStorage.
import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'vyzx-theme';
const QUERY = '(prefers-color-scheme: dark)';

function savedTheme() {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === 'dark' || value === 'light' ? value : null;
  } catch {
    return null;
  }
}

function paint(theme) {
  document.documentElement.dataset.theme = theme;
  // The colour of the browser's own bar on phones follows the page.
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#0e0e12' : '#f3efe6');
}

export function useTheme() {
  const [theme, setTheme] = useState(() => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'));
  const [chosen, setChosen] = useState(() => savedTheme() !== null);

  // Until the visitor chooses, keep following the phone when its setting changes.
  useEffect(() => {
    if (chosen || !window.matchMedia) return undefined;
    const media = window.matchMedia(QUERY);
    const onChange = () => setTheme(media.matches ? 'dark' : 'light');
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [chosen]);

  useEffect(() => { paint(theme); }, [theme]);

  const toggle = useCallback(() => {
    setTheme((current) => {
      const next = current === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(STORAGE_KEY, next); } catch { /* the choice then lasts until the tab closes */ }
      return next;
    });
    setChosen(true);
  }, []);

  return { theme, toggle };
}
