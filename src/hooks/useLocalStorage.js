import { useState, useEffect, useCallback, useRef } from 'react';

/**
 * Persistent state hook backed by window.localStorage.
 * `sanitize(value)` (optional) validates + normalises data on every read AND every write, so malformed,
 * oversized or tampered values can never reach the UI or be saved back.
 */
export function useLocalStorage(key, initialValue, sanitize) {
  const sanitizeRef = useRef(sanitize);
  sanitizeRef.current = sanitize;

  const fallback = useCallback(
    () => (typeof initialValue === 'function' ? initialValue() : initialValue),
    [initialValue]
  );

  const clean = useCallback(
    (value) => {
      if (!sanitizeRef.current) return value;
      try { return sanitizeRef.current(value); } catch { return fallback(); }
    },
    [fallback]
  );

  const readValue = useCallback(() => {
    try {
      const item = window.localStorage.getItem(key);
      if (item === null) return fallback();
      return clean(JSON.parse(item));
    } catch {
      return fallback();
    }
  }, [key, fallback, clean]);

  const [storedValue, setStoredValue] = useState(readValue);

  const setValue = useCallback(
    (value) => {
      setStoredValue((prev) => {
        const nextValue = clean(typeof value === 'function' ? value(prev) : value);
        try {
          window.localStorage.setItem(key, JSON.stringify(nextValue));
        } catch {
          // Ignore storage quota errors gracefully
        }
        return nextValue;
      });
    },
    [key, clean]
  );

  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key === key) {
        setStoredValue(readValue());
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [key, readValue]);

  return [storedValue, setValue];
}
