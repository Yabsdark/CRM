import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  ACTIVIDADES_DASHBOARD_THEME_EVENT,
  readActividadesDashboardLight,
  writeActividadesDashboardLight,
} from '../lib/actividadesDashboardTheme';

export type ThemeMode = 'light' | 'dark';

type ThemeContextValue = {
  preference: ThemeMode;
  resolvedTheme: ThemeMode;
  setPreference: (mode: ThemeMode) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemeMode>(() =>
    typeof window === 'undefined'
      ? 'dark'
      : readActividadesDashboardLight()
        ? 'light'
        : 'dark',
  );

  useEffect(() => {
    const sync = () => {
      setPreferenceState(readActividadesDashboardLight() ? 'light' : 'dark');
    };
    window.addEventListener(ACTIVIDADES_DASHBOARD_THEME_EVENT, sync);
    return () =>
      window.removeEventListener(ACTIVIDADES_DASHBOARD_THEME_EVENT, sync);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', preference === 'dark');
    root.style.colorScheme = preference === 'dark' ? 'dark' : 'light';
  }, [preference]);

  const setPreference = useCallback((mode: ThemeMode) => {
    setPreferenceState(mode);
    writeActividadesDashboardLight(mode === 'light');
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      preference,
      resolvedTheme: preference,
      setPreference,
    }),
    [preference, setPreference],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return ctx;
}
