import { useEffect, useState } from 'react';

export type ThemePref = 'system' | 'light' | 'dark';

const KEY = 'rs-theme';
const BAR = { light: '#F8FAFC', dark: '#0B1120' };
const darkQuery = () => window.matchMedia('(prefers-color-scheme: dark)');

export function getThemePref(): ThemePref {
  try {
    const value = localStorage.getItem(KEY);
    return value === 'light' || value === 'dark' ? value : 'system';
  } catch { return 'system'; }
}

export function isDark(): boolean {
  const forced = document.documentElement.getAttribute('data-theme');
  return forced ? forced === 'dark' : darkQuery().matches;
}

/** Keeps the Android status bar colour in sync with the app theme. */
export function syncThemeColor() {
  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) { meta = document.createElement('meta'); meta.name = 'theme-color'; document.head.appendChild(meta); }
  meta.content = isDark() ? BAR.dark : BAR.light;
}

export function applyTheme(pref: ThemePref) {
  const root = document.documentElement;
  if (pref === 'system') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', pref);
  try { if (pref === 'system') localStorage.removeItem(KEY); else localStorage.setItem(KEY, pref); } catch { /* private mode */ }
  syncThemeColor();
}

export function useTheme() {
  const [pref, setPref] = useState<ThemePref>(getThemePref);
  useEffect(() => { applyTheme(pref); }, [pref]);
  useEffect(() => {
    const query = darkQuery();
    const onChange = () => syncThemeColor();
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  return [pref, setPref] as const;
}
