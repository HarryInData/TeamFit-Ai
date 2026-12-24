import { useEffect, useMemo, useState } from 'react';
import { ThemeContext } from './theme-context';

function getSavedTheme() {
  try {
    const saved = localStorage.getItem('teamfit_theme');
    if (saved === 'dark' || saved === 'light') return saved;
    return /^\/(demo(?:\/|$)|dashboard|session)/.test(window.location.pathname) ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(getSavedTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;

  }, [theme]);

  const value = useMemo(() => ({
    theme,
    setTheme: (nextTheme) => {
      const preference = nextTheme === 'dark' ? 'dark' : 'light';
      setTheme(preference);
      try { localStorage.setItem('teamfit_theme', preference); } catch { /* Storage is optional. */ }
    },
  }), [theme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
