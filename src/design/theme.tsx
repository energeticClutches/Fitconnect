import React, { createContext, useContext, useMemo } from 'react';
import { StyleSheet, useColorScheme } from 'react-native';
import { useStore } from '../core/store';
import { DARK, LIGHT } from './tokens';
import type { Palette } from './tokens';

interface Theme {
  c: Palette;
  dark: boolean;
}

const ThemeContext = createContext<Theme>({ c: DARK, dark: true });

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const choice = useStore((s) => s.preferences.appearance);
  const dark = choice === 'system' ? system !== 'light' : choice === 'dark';
  const value = useMemo(() => ({ c: dark ? DARK : LIGHT, dark }), [dark]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);

/**
 * Themed stylesheet. `build` must be a module-level function so each palette's sheet
 * is made once and shared by every instance.
 */
const cache = new WeakMap<object, { dark?: unknown; light?: unknown }>();
export function useStyles<T extends StyleSheet.NamedStyles<T>>(build: (c: Palette) => T): T {
  const { c, dark } = useTheme();
  let sheets = cache.get(build);
  if (!sheets) cache.set(build, (sheets = {}));
  const key = dark ? 'dark' : 'light';
  return (sheets[key] ??= StyleSheet.create(build(c))) as T;
}
