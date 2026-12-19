import type { MotionValue } from 'motion-dom'
import { cancelFrame, frame, motionValue } from 'motion-dom'
import type { FrameData } from 'motion-dom'
import { isServer } from '@solidjs/web'
import { onCleanup, untrack } from 'solid-js'
import { useMotionConfig } from '@/components/motion-config/context'

/**
 * Creates a MotionValue that updates every animation frame with the time in milliseconds
 * since it was created (the first frame reports `0`).
 *
 * Driven by Motion's own frame loop (`frame.update`, keep-alive) rather than a separate
 * `requestAnimationFrame`, so it is processed in the same frame as other MotionValue updates.
 */
export function createTime(): MotionValue<number> {
  const time = motionValue(0)
  const config = useMotionConfig()
  if (isServer || untrack(() => config().isStatic))
    return time

  let initialTimestamp: number | null = null

  const provideTimeSinceStart = ({ timestamp }: FrameData) => {
    if (initialTimestamp === null)
      initialTimestamp = timestamp
    time.set(timestamp - initialTimestamp)
  }

  frame.update(provideTimeSinceStart, true)
  onCleanup(() => cancelFrame(provideTimeSinceStart))

  return time
}
