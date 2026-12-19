import type { MaybeAccessor } from '@solid-primitives/utils'
import { access } from '@solid-primitives/utils'
import { addDomEvent } from 'motion-dom'
import { createEffect, createMemo } from 'solid-js'
import type { ElementInput } from './use-dom-ref'
import { createMounted, resolveElementInput } from './use-dom-ref'

export type DomEventTargetInput =
  | ElementInput
  | MaybeAccessor<EventTarget | null | undefined>
  | { current: EventTarget | null | undefined }

/**
 * Attaches a DOM event listener to an element or `EventTarget` for the lifetime of the
 * owner (React's `useDomEvent`). Accepts an element, `EventTarget`, accessor (`() => el`),
 * `createDomRef` accessor, or `{ current }` ref object, and cleans up on unmount or when
 * inputs change.
 *
 * ```tsx
 * let el!: HTMLDivElement
 * createDomEvent(() => el, 'wheel', onWheel, { passive: false })
 * return <div ref={el} />
 * ```
 */
export function createDomEvent(
  target: DomEventTargetInput,
  eventName: MaybeAccessor<string>,
  handler?: EventListener,
  options?: MaybeAccessor<AddEventListenerOptions | undefined>,
): void {
  const mounted = createMounted()
  const resolvedTarget = createMemo<EventTarget | undefined>(() => {
    mounted()
    if (target == null)
      return undefined
    if (typeof target === 'function')
      return (target as () => EventTarget | null | undefined)() ?? undefined
    if (typeof target === 'object' && 'current' in target)
      return (target as { current: EventTarget | null | undefined }).current ?? undefined
    if (typeof (target as EventTarget).addEventListener === 'function')
      return target as EventTarget
    return resolveElementInput(target as ElementInput)
  })

  createEffect(
    () => ({
      target: resolvedTarget(),
      eventName: access(eventName),
      options: access(options),
    }),
    ({ target, eventName, options }) => {
      if (!target || !handler)
        return
      return addDomEvent(target, eventName, handler, options)
    },
  )
}
