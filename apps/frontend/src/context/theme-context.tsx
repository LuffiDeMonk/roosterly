import React, { useContext, useEffect, useState } from 'react';
import { getBrowserCookie, setBrowserCookie } from '@/store/storage-utils';
import { createSingletonContext } from './create-singleton-context';

type Theme = 'light' | 'dark' | 'system';

interface ThemeContextType {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  resolvedTheme: 'light' | 'dark';
}

const ThemeContext = createSingletonContext<ThemeContextType>('roosterly.ThemeContext');

const THEME_COOKIE_KEY = 'roosterly-ui-theme';

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<Theme>(() => {
    if (typeof window === 'undefined') return 'system';
    try {
      const fromCookie = getBrowserCookie(THEME_COOKIE_KEY) as Theme | null;
      if (fromCookie && ['light', 'dark', 'system'].includes(fromCookie)) {
        return fromCookie;
      }
      // Migrate any legacy localStorage theme preference to browser cookie once
      const legacy = localStorage.getItem(THEME_COOKIE_KEY) as Theme | null;
      if (legacy && ['light', 'dark', 'system'].includes(legacy)) {
        setBrowserCookie(THEME_COOKIE_KEY, legacy);
        localStorage.removeItem(THEME_COOKIE_KEY);
        return legacy;
      }
      return 'system';
    } catch {
      return 'system';
    }
  });

  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window === 'undefined') return 'light';
    if (theme === 'dark') return 'dark';
    if (theme === 'light') return 'light';
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  useEffect(() => {
    const root = document.documentElement;

    const applyTheme = (isDark: boolean) => {
      if (isDark) {
        root.classList.add('dark');
        setResolvedTheme('dark');
      } else {
        root.classList.remove('dark');
        setResolvedTheme('light');
      }
    };

    if (theme === 'system') {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      applyTheme(mediaQuery.matches);

      const listener = (e: MediaQueryListEvent) => {
        applyTheme(e.matches);
      };

      mediaQuery.addEventListener('change', listener);
      return () => mediaQuery.removeEventListener('change', listener);
    } else {
      applyTheme(theme === 'dark');
    }
  }, [theme]);

  const setTheme = (newTheme: Theme) => {
    setBrowserCookie(THEME_COOKIE_KEY, newTheme);
    try {
      localStorage.removeItem(THEME_COOKIE_KEY);
    } catch {
      // ignore legacy cleanup error
    }
    setThemeState(newTheme);
  };

  return (
    <ThemeContext.Provider value={{ theme, setTheme, resolvedTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
