import { useCallback } from 'react'

/**
 * Opens the browser print dialog for the current document.
 * Pair with `printHiddenClassName` on screen-only chrome and print-specific layout classes on the body.
 */
export function useBrowserPrint() {
  const print = useCallback(() => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print()
    }
  }, [])
  return { print }
}