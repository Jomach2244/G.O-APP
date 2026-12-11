'use client';

import { useState, useEffect, useRef } from 'react';

/**
 * Hydration-safe hook to read client-only external store data (e.g. localStorage)
 * without causing React hydration mismatches or redundant listener churn.
 */
export function useClientValue<T>(getClientValue: () => T, serverFallback: T): T {
  const [value, setValue] = useState<T>(serverFallback);
  const getterRef = useRef(getClientValue);

  useEffect(() => {
    getterRef.current = getClientValue;
  });

  useEffect(() => {
    let active = true;
    const update = () => {
      if (!active) return;
      try {
        const clientVal = getterRef.current();
        setValue(clientVal);
      } catch {
        // Keep fallback
      }
    };

    Promise.resolve().then(update);

    if (typeof window !== 'undefined') {
      window.addEventListener('gspeak_storage_update', update);
      window.addEventListener('storage', update);
      return () => {
        active = false;
        window.removeEventListener('gspeak_storage_update', update);
        window.removeEventListener('storage', update);
      };
    }

    return () => {
      active = false;
    };
  }, []);

  return value;
}
