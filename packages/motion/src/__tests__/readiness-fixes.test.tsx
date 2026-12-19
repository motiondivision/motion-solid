import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@solidjs/testing-library'
import { createRoot, createSignal, flush, Show } from 'solid-js'
import { MotionGlobalConfig } from 'motion-utils'
import {
  AnimatePresence,
  AnimateView,
  Motion,
  MotionConfig,
  Reorder,
  animationControls,
  createAnimateMini,
  createAnimationFrame,
  createCycle,
  createDomEvent,
  createInstantTransition,
  createMotionValue,
  createPresenceData,
  createReducedMotion,
  createSpring,
  createTime,
  domAnimation,
  motion,
  startTransition,
} from '@/index'
import { createMotionComponentWithFeatures } from '@/components/motion/utils'
import { mountedStates } from '@/state'
import { useMotionContext } from '@/components/context'
import { delay } from '@/shared/test'

describe('public readiness regression fixes (client)', () => {
  afterEach(cleanup)

  it('isolates tag caches across feature bundles and forwardMotionProps', () => {
    const animMotion = createMotionComponentWithFeatures(domAnimation)
    expect(animMotion.div).not.toBe(motion.div)

    const forwarding = motion.create('div', { forwardMotionProps: true })
    expect(forwarding).not.toBe(motion.div)
  })

  it('makes createPresenceData reactive when AnimatePresence custom updates', () => {
    const [dir, setDir] = createSignal(1)
    const { getByTestId } = render(() => {
      function Reader() {
        const data = createPresenceData<number>()
        return <span data-testid="dir">{data()}</span>
      }
      return (
        <AnimatePresence custom={dir()}>
          <Reader />
        </AnimatePresence>
      )
    })
    flush()
    expect(getByTestId('dir').textContent).toBe('1')

    setDir(-1)
    flush()
    expect(getByTestId('dir').textContent).toBe('-1')
  })

  it('preserves Reorder.Item fallback MotionValues across props.style updates', () => {
    const [bg, setBg] = createSignal('red')
    const [items, setItems] = createSignal(['a', 'b'])
    const { container } = render(() => (
      <Reorder.Group values={items()} onReorder={setItems}>
        <Reorder.Item value="a" style={{ background: bg() }}>a</Reorder.Item>
      </Reorder.Group>
    ))
    flush()
    const li = container.querySelector('li')!
    const state = mountedStates.get(li)!
    const initialY = state.options.style?.y
    expect(initialY).toBeDefined()

    setBg('blue')
    flush()
    expect(state.options.style?.y).toBe(initialY)
  })

  it('unsubscribes previous AnimationControls when animate prop changes', () => {
    const controlsA = animationControls()
    const controlsB = animationControls()
    const [target, setTarget] = createSignal<any>(controlsA)
    const unsubA = vi.fn()
    const origSubscribeA = controlsA.subscribe.bind(controlsA)
    vi.spyOn(controlsA, 'subscribe').mockImplementation((ve) => {
      const realUnsub = origSubscribeA(ve)
      return () => {
        unsubA()
        realUnsub()
      }
    })

    render(() => <motion.div animate={target()} />)
    flush()
    expect(unsubA).not.toHaveBeenCalled()

    setTarget(controlsB)
    flush()
    expect(unsubA).toHaveBeenCalledTimes(1)
  })

  it('resets MotionGlobalConfig.instantAnimations even if callback throws', async () => {
    const instant = createInstantTransition()
    expect(() => instant(() => {
      throw new Error('boom')
    })).toThrow('boom')

    await delay(60)
    expect(MotionGlobalConfig.instantAnimations).toBe(false)
  })

  it('recovers AnimateView startTransition after a synchronous throw', () => {
    const original = (document as any).startViewTransition
    ;(document as any).startViewTransition = vi.fn(() => {
      throw new Error('vt failed')
    })
    try {
      expect(() => startTransition(() => {})).toThrow('vt failed')
      expect(document.documentElement.style.getPropertyValue('view-transition-name')).toBe('')

      let called = false
      ;(document as any).startViewTransition = vi.fn((cb: () => Promise<void>) => {
        called = true
        void cb()
        return { ready: Promise.resolve(), finished: Promise.resolve() }
      })
      startTransition(() => {})
      expect(called).toBe(true)
    }
    finally {
      ;(document as any).startViewTransition = original
    }
  })

  it('wraps numeric indices in createCycle', () => {
    const { item, cycle, dispose } = createRoot((dispose) => {
      const [item, cycle] = createCycle('a', 'b', 'c')
      return { item, cycle, dispose }
    })
    cycle(4)
    flush()
    expect(item()).toBe('b')
    cycle(-1)
    flush()
    expect(item()).toBe('c')
    dispose()
  })

  it('cleans up parent.children when a child MotionState is disposed before mount', () => {
    let parentState: ReturnType<typeof useMotionContext> = null
    const [show, setShow] = createSignal(true)
    function Child() {
      parentState = useMotionContext()
      // Never attaches ref -> state never mounts
      return <Motion as={() => <div />} />
    }
    render(() => (
      <motion.div>
        <Show when={show()}>
          <Child />
        </Show>
      </motion.div>
    ))
    flush()
    expect(parentState).not.toBeNull()
    expect((parentState as any).children?.size).toBe(1)

    setShow(false)
    flush()
    expect((parentState as any).children?.size).toBe(0)
  })

  it('keeps createReducedMotion safe when window.matchMedia is missing', () => {
    const orig = window.matchMedia
    ;(window as any).matchMedia = undefined
    try {
      let reduced!: () => boolean
      render(() => {
        reduced = createReducedMotion()
        return <div>{String(reduced())}</div>
      })
      flush()
      expect(reduced()).toBe(false)
    }
    finally {
      ;(window as any).matchMedia = orig
    }
  })

  it('computes valid AnimateView layer names and renders children cleanly', () => {
    const { getByTestId } = render(() => (
      <AnimateView>
        <div data-testid="av">ok</div>
      </AnimateView>
    ))
    flush()
    expect(getByTestId('av').textContent).toBe('ok')
  })

  it('does not crash when createMotionValue is passed in style', () => {
    const x = createMotionValue(42)
    const { container } = render(() => <motion.div style={{ x }} />)
    flush()
    expect((container.firstChild as HTMLElement).style.transform).toContain('42px')
  })

  it('renders a MotionValue directly as a motion child and updates in place', () => {
    const count = createMotionValue(10)
    const { container } = render(() => <motion.span>{count}</motion.span>)
    flush()
    expect(container.textContent).toBe('10')

    count.set(99)
    expect(container.textContent).toBe('99')
  })

  it('respects MotionConfig isStatic in createSpring, createTime and createAnimationFrame', async () => {
    const [target, setTarget] = createSignal(0)
    const frameSpy = vi.fn()
    let springVal!: ReturnType<typeof createSpring>
    let timeVal!: ReturnType<typeof createTime>

    render(() => (
      <MotionConfig isStatic>
        {(() => {
          springVal = createSpring(target)
          timeVal = createTime()
          createAnimationFrame(frameSpy)
          return <div />
        })()}
      </MotionConfig>
    ))
    flush()
    setTarget(100)
    flush()
    // Jumps straight to target under isStatic without spring interpolation
    expect(springVal.get()).toBe(100)
    await delay(40)
    expect(timeVal.get()).toBe(0)
    expect(frameSpy).not.toHaveBeenCalled()
  })

  it('attaches and cleans up listeners with createDomEvent', () => {
    const handler = vi.fn()
    let el!: HTMLDivElement
    const { unmount } = render(() => {
      createDomEvent(() => el, 'click', handler)
      return <div ref={el} />
    })
    flush()
    el.dispatchEvent(new MouseEvent('click'))
    expect(handler).toHaveBeenCalledTimes(1)

    unmount()
    el.dispatchEvent(new MouseEvent('click'))
    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('provides scoped WAAPI animations and cleanup with createAnimateMini', () => {
    const stop = vi.fn()
    let el!: HTMLDivElement
    let scopeRef!: ReturnType<typeof createAnimateMini>[0]
    const { unmount } = render(() => {
      const [scope] = createAnimateMini<HTMLDivElement>()
      scopeRef = scope
      scope.animations.push({ stop } as any)
      return <div ref={(node) => { el = node; scope(node) }} />
    })
    flush()
    expect(scopeRef.current).toBe(el)
    unmount()
    expect(stop).toHaveBeenCalledTimes(1)
  })
})
