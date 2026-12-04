"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * State kept in sessionStorage: it survives a reload and the language switch,
 * and disappears when the browser tab is closed. Nothing is sent anywhere.
 *
 * Returns `ready = false` until the stored value has been read after mount,
 * so the server render and the first client render match.
 */
export function useSessionState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const stored = sessionStorage.getItem(key);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of browser-only storage after mount
      if (stored) setValue({ ...initial, ...JSON.parse(stored) });
    } catch {
      // Unreadable or blocked storage: start fresh.
    }
    setReady(true);
    // `initial` is only the fallback for the first read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    if (!ready) return;
    try {
      sessionStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Storage full or blocked: keep working in memory.
    }
  }, [key, value, ready]);

  const reset = useCallback(() => {
    sessionStorage.removeItem(key);
    setValue(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return [value, setValue, ready, reset] as const;
}
