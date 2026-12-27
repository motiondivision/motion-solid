import { describe, expect, it, vi } from 'vitest'
import { isServer, renderToString } from '@solidjs/web'
import {
  AnimatePresence,
  AnimateView,
  MotionConfig,
  Reorder,
  createMotionValue,
  createMotionValueEvent,
  createPageInView,
  createPresenceData,
  createReducedMotion,
  createScroll,
  createSpring,
  createTransform,
  createVelocity,
  motion,
} from '@/index'

describe('server render and SSR safety (node project)', () => {
  it('runs in the true server build with isServer === true', () => {
    expect(isServer).toBe(true)
    expect(typeof document).toBe('undefined')
  })

  it('renders only the first child for AnimatePresence mode="wait" to match client hydration', () => {
    const html = renderToString(() => (
      <AnimatePresence mode="wait">
        <motion.div id="first">one</motion.div>
        <motion.div id="second">two</motion.div>
      </AnimatePresence>
    ))
    expect(html).toContain('id="first"')
    expect(html).not.toContain('id="second"')
  })

  it('renders AnimateView, MotionConfig, Reorder, and createPresenceData cleanly on the server', () => {
    function Reader() {
      const data = createPresenceData<string>()
      return <span>{data()}</span>
    }
    const html = renderToString(() => (
      <MotionConfig reducedMotion="user">
        <AnimateView>
          <AnimatePresence custom="hello-ssr">
            <Reader />
          </AnimatePresence>
        </AnimateView>
        <Reorder.Group values={['a', 'b']} onReorder={() => {}}>
          <Reorder.Item value="a">a</Reorder.Item>
        </Reorder.Group>
      </MotionConfig>
    ))
    expect(html).toContain('hello-ssr')
    expect(html).toContain('<ul')
    expect(html).toContain('<li')
  })

  it('does not attach client subscriptions or leak listeners during SSR in value primitives', () => {
    const shared = createMotionValue(10)
    const onSpy = vi.spyOn(shared, 'on')
    const callback = vi.fn()

    const html = renderToString(() => {
      const doubled = createTransform(shared, v => v * 2)
      const springVal = createSpring(shared)
      const vel = createVelocity(shared)
      createMotionValueEvent(shared, 'change', callback)
      const reduced = createReducedMotion()
      const pageVisible = createPageInView()
      const { scrollYProgress } = createScroll()
      return (
        <motion.div
          style={{ x: doubled, y: springVal }}
          data-vel={vel.get()}
          data-reduced={String(reduced())}
          data-visible={String(pageVisible())}
          data-scroll={scrollYProgress.get()}
        />
      )
    })

    // No `.on('change', ...)` listeners attached on the server
    expect(onSpy).not.toHaveBeenCalled()
    expect(callback).not.toHaveBeenCalled()
    expect(html).toContain('translateX(20px)')
    expect(html).toContain('translateY(10px)')
    expect(html).toContain('data-reduced="false"')
    expect(html).toContain('data-visible="true"')
  })
})
