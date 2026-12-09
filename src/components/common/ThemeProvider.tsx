import React, { createContext, useContext } from 'react';
import { useColorScheme } from 'react-native';
import { AppTheme, DarkTheme, LightTheme } from '@/src/constants/theme';
import { useAppStore } from '@/src/store/useAppStore';

const ThemeContext = createContext<AppTheme>(LightTheme);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const pref = useAppStore((s) => s.settings.themePreference);

  const isDark =
    pref === 'dark' ? true : pref === 'light' ? false : systemScheme === 'dark';
  const theme = isDark ? DarkTheme : LightTheme;

  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useAppTheme(): AppTheme {
  return useContext(ThemeContext);
}
