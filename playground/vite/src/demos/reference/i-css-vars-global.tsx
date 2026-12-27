import { createSignal } from 'solid-js'
import { motion } from 'motion-solid'
import { Button, Controls, Stage } from '../../ui'

export const meta = {
  id: 'i-css-vars-global',
  title: 'CSS variables',
  group: 'reference',
  description: 'Animating CSS custom properties through animate.',
  covers: ['motion'],
} as const

export default function Demo() {
  const [on, setOn] = createSignal(false)

  return (
    <>
      <Controls>
        <Button onClick={() => setOn(v => !v)}>Toggle --hue and --size</Button>
      </Controls>
      <Stage height="200px">
        <motion.div
          data-testid="vars-box"
          style={{
            '--hue': 220,
            '--size': '100px',
            width: 'var(--size)',
            height: 'var(--size)',
            background: 'hsl(var(--hue) 80% 55%)',
            borderRadius: '12px',
          }}
          animate={{ '--hue': on() ? 20 : 220, '--size': on() ? '160px' : '100px' }}
          transition={{ duration: 0.8 }}
        />
      </Stage>
    </>
  )
}
