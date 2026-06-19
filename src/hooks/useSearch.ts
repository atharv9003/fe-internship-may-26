import { useState, useEffect, useRef } from 'react'
import type { Item } from '../types'
import { searchItems } from '../services/mockApi'

export interface UseSearchReturn {
  query: string
  setQuery: (q: string) => void
  results: Item[]
  isLoading: boolean
  error: string | null
}

const DEBOUNCE_MS = 300

export function useSearch(): UseSearchReturn {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Item[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Tracks the latest request ID so stale async responses can be self-discarded.
  // A ref is used because incrementing it must not trigger a re-render.
  const requestIdRef = useRef(0)

  // Tracks whether the hook is still mounted. Prevents setState after unmount
  // in the window between clearTimeout and an in-flight promise resolving.
  const mountedRef = useRef(true)
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    const currentId = ++requestIdRef.current

    // Clear stale error immediately on each new keystroke so the UI never
    // shows an error from a previous query while the user is still typing.
    setError(null)

    // Trim the query here so whitespace-only input is treated as empty.
    // This prevents a spurious loading flash when the user clears via spaces.
    const trimmedQuery = query.trim()

    const timerId = setTimeout(async () => {
      if (!mountedRef.current) return

      setIsLoading(true)

      try {
        const data = await searchItems(trimmedQuery)

        // Discard response if a newer request has been dispatched since.
        if (currentId !== requestIdRef.current || !mountedRef.current) return

        setResults(data)
      } catch (err) {
        if (currentId !== requestIdRef.current || !mountedRef.current) return

        setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
        setResults([])
      } finally {
        if (currentId === requestIdRef.current && mountedRef.current) {
          setIsLoading(false)
        }
      }
    }, DEBOUNCE_MS)

    // Cancel the pending timer on every query change and on unmount.
    return () => clearTimeout(timerId)
  }, [query])

  // useState setters are referentially stable by spec — no useCallback needed.
  return { query, setQuery, results, isLoading, error }
}
