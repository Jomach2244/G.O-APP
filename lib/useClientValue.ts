'use client';

import { useState, useEffect } from 'react';

/**
 * Hydration-safe hook to read client-only external store data (e.g. localStorage)
 * without causing React hydration mismatches.
 *
 * Guarantees that the initial render during SSR and client hydration uses serverFallback,
 * then seamlessly updates to client-persisted data on mount and whenever storage changes.
 */
export function useClientValue<T>(getClientValue: () => T, serverFallback: T): T {
  const [value, setValue] = useState<T>(serverFallback);

  useEffect(() => {
    const update = () => {
      try {
        const clientVal = getClientValue();
        setValue(clientVal);
      } catch {
        // Keep fallback
      }
    };

    update();

    if (typeof window !== 'undefined') {
      window.addEventListener('gspeak_storage_update', update);
      window.addEventListener('storage', update);
      return () => {
        window.removeEventListener('gspeak_storage_update', update);
        window.removeEventListener('storage', update);
      };
    }
  }, [getClientValue]);

  return value;
}
