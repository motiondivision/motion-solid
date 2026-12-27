import type { Accessor } from 'solid-js'
import { createSignal, onSettled } from 'solid-js'

/**
 * Reactive `prefers-reduced-motion: reduce`. Seeds `false` on the server and updates in
 * `onSettled` on the client so hydration ids match on both sides (including when
 * `window.matchMedia` is absent).
 */
export function createReducedMotion(): Accessor<boolean> {
  const [reduced, setReduced] = createSignal(false)

  onSettled(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function')
      return
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReduced(query.matches)
    const update = (event: MediaQueryListEvent) => setReduced(event.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  })

  return reduced
}
