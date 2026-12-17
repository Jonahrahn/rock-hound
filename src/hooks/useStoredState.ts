import { useEffect, useState } from 'react'

/** useState that persists to localStorage; `isValid` guards against stale or tampered values */
export function useStoredState<T>(
  key: string,
  fallback: T,
  isValid: (v: unknown) => boolean,
) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key)
      if (raw !== null) {
        const parsed: unknown = JSON.parse(raw)
        if (isValid(parsed)) return parsed as T
      }
    } catch {
      // Ignore unreadable storage
    }
    return fallback
  })

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // Private mode / quota: keep it in memory only
    }
  }, [key, value])

  return [value, setValue] as const
}
