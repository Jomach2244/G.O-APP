'use client';

import React, { createContext, useContext, useEffect, useCallback, useSyncExternalStore, useRef } from 'react';
import { ThemePreference } from '@/lib/types';
import { useAuth } from '@/lib/authContext';
import { FirestoreService } from '@/lib/firestoreService';

export type ResolvedTheme = 'light' | 'dark';

const THEME_STORAGE_KEY = 'gspeak_theme_preference';

interface ThemeContextValue {
  themeMode: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setThemeMode: (mode: ThemePreference) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

const themeListeners = new Set<() => void>();

function emitThemeChange() {
  themeListeners.forEach((listener) => listener());
}

function readStoredTheme(): ThemePreference {
  if (typeof window === 'undefined') return 'system';
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'system') {
      return raw;
    }
  } catch {
    // Ignore storage read errors
  }
  return 'system';
}

function writeStoredTheme(mode: ThemePreference) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, mode);
  } catch {
    // Ignore storage write errors
  }
  emitThemeChange();
}

function subscribeThemeStore(callback: () => void): () => void {
  themeListeners.add(callback);
  if (typeof window === 'undefined') {
    return () => {
      themeListeners.delete(callback);
    };
  }
  const onStorage = (e: StorageEvent) => {
    if (e.key === THEME_STORAGE_KEY) {
      callback();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    themeListeners.delete(callback);
    window.removeEventListener('storage', onStorage);
  };
}

function getSystemDarkSnapshot(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function getSystemDarkServerSnapshot(): boolean {
  return false;
}

function subscribeSystemDark(callback: () => void): () => void {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {};
  const mql = window.matchMedia('(prefers-color-scheme: dark)');
  if (mql.addEventListener) {
    mql.addEventListener('change', callback);
    return () => mql.removeEventListener('change', callback);
  }
  return () => {};
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { currentUser } = useAuth();
  const syncedUidRef = useRef<string | null>(null);

  const themeMode = useSyncExternalStore(
    subscribeThemeStore,
    readStoredTheme,
    () => 'system' as ThemePreference
  );

  const systemDark = useSyncExternalStore(
    subscribeSystemDark,
    getSystemDarkSnapshot,
    getSystemDarkServerSnapshot
  );

  const resolvedTheme: ResolvedTheme =
    themeMode === 'dark' || (themeMode === 'system' && systemDark) ? 'dark' : 'light';

  // Apply .dark class and browser theme-color immediately when resolved theme changes
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (resolvedTheme === 'dark') {
      root.classList.add('dark');
      root.style.colorScheme = 'dark';
    } else {
      root.classList.remove('dark');
      root.style.colorScheme = 'light';
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', resolvedTheme === 'dark' ? '#0D0B14' : '#F6F4FB');
    }
  }, [resolvedTheme]);

  // Apply cloud-saved user theme preference once upon sign-in
  useEffect(() => {
    const uid = currentUser?.id;
    const cloudPref = currentUser?.themePreference;
    if (!uid) {
      syncedUidRef.current = null;
      return;
    }
    if (syncedUidRef.current !== uid) {
      syncedUidRef.current = uid;
      if (cloudPref === 'light' || cloudPref === 'dark' || cloudPref === 'system') {
        if (readStoredTheme() !== cloudPref) {
          writeStoredTheme(cloudPref);
        }
      }
    }
  }, [currentUser?.id, currentUser?.themePreference]);

  const currentUid = currentUser?.id;
  const currentStatus = currentUser?.status;

  const setThemeMode = useCallback(
    (mode: ThemePreference) => {
      writeStoredTheme(mode);
      if (currentUid && currentStatus === 'active') {
        void FirestoreService.updateUserThemePreference(currentUid, mode);
      }
    },
    [currentUid, currentStatus]
  );

  const toggleTheme = useCallback(() => {
    const next: ThemePreference = resolvedTheme === 'dark' ? 'light' : 'dark';
    setThemeMode(next);
  }, [resolvedTheme, setThemeMode]);

  return (
    <ThemeContext.Provider value={{ themeMode, resolvedTheme, setThemeMode, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}
