import type { Accessor } from 'solid-js'
import { $TRACK, createMemo, createSignal, untrack } from 'solid-js'

export interface ListTransitionChange<T extends object> {
  list: T[]
  added: T[]
  removed: T[]
  unchanged: T[]
  finishRemoved: (els: T[]) => void
}

export interface ListTransitionOptions<T extends object> {
  exitMethod?: 'keep-index' | 'move-to-end' | 'remove'
  onChange: (change: ListTransitionChange<T>) => void
}

const VERSION_SIGNAL_OPTS = {
  equals: false,
  ownedWrite: true,
} as const

/**
 * Local equivalent of `@solid-primitives/transition-group`'s `createListTransition`.
 * Kept locally because `@solid-primitives/transition-group@2.0.0` omits `@solidjs/web`
 * from its `peerDependencies` and ships a leaked `dist/node_modules/.pnpm/...` import
 * inside its published `dist/index.js`.
 */
export function createListTransition<T extends object>(
  source: Accessor<readonly T[]>,
  options: ListTransitionOptions<T>,
): Accessor<T[]> {
  const initSource = untrack(source)
  const { onChange } = options
  let prevSet = new Set(initSource)
  const exiting = new WeakSet<T>()
  const pendingRemovals: T[] = []
  const [removeVersion, setRemoveVersion] = createSignal(0, VERSION_SIGNAL_OPTS)

  const finishRemoved = options.exitMethod === 'remove'
    ? () => {}
    : (els: T[]) => {
        pendingRemovals.push(...els)
        for (const el of els) exiting.delete(el)
        setRemoveVersion(v => v + 1)
      }

  const handleRemoved = options.exitMethod === 'remove'
    ? () => {}
    : options.exitMethod === 'keep-index'
      ? (els: T[], el: T, i: number) => { els.splice(i, 0, el) }
      : (els: T[], el: T) => { els.push(el) }

  return createMemo<T[]>((prev = initSource.slice()) => {
    removeVersion()
    const sourceList = source()
    void (sourceList as any)[$TRACK]

    if (pendingRemovals.length) {
      const toRemove = pendingRemovals.splice(0)
      const next = prev.filter(e => !toRemove.includes(e))
      untrack(() => onChange({
        list: next,
        added: [],
        removed: [],
        unchanged: next,
        finishRemoved,
      }))
      return next
    }

    return untrack(() => {
      const nextSet = new Set(sourceList)
      const next = sourceList.slice()
      const added: T[] = []
      const removed: T[] = []
      const unchanged: T[] = []

      for (const el of sourceList)
        (prevSet.has(el) ? unchanged : added).push(el)

      let nothingChanged = !added.length
      for (let i = 0; i < prev.length; i++) {
        const el = prev[i]
        if (!nextSet.has(el)) {
          if (!exiting.has(el)) {
            removed.push(el)
            exiting.add(el)
          }
          handleRemoved(next, el, i)
        }
        if (nothingChanged && el !== next[i])
          nothingChanged = false
      }

      if (!removed.length && nothingChanged)
        return prev

      onChange({ list: next, added, removed, unchanged, finishRemoved })
      prevSet = nextSet
      return next
    })
  })
}
