import { useEffect, useRef, useState } from 'react'

import { prefersReducedMotion } from '~/shared/lib/motion'

interface AnimatedNumberProps {
  durationMs?: number
  format: (value: number) => string
  value: number
}

// Плавно считает от прежнего значения к новому (requestAnimationFrame с замедлением к концу).
export function AnimatedNumber({ durationMs = 700, format, value }: Readonly<AnimatedNumberProps>) {
  const [display, setDisplay] = useState(value)
  const fromRef = useRef(value)

  useEffect(() => {
    const from = fromRef.current

    if (from === value || prefersReducedMotion()) {
      fromRef.current = value
      setDisplay(value)

      return
    }

    let frame = 0
    // Время идёт от первого кадра, а не от performance.now() в эффекте: начало кадра бывает раньше эффекта,
    // и первое число вышло бы за диапазон.
    let start: number | undefined
    const tick = (now: number): void => {
      start ??= now
      const t = Math.min(1, (now - start) / durationMs)
      const eased = 1 - (1 - t) ** 3
      const next = from + (value - from) * eased
      fromRef.current = next
      setDisplay(next)

      if (t < 1) {
        frame = requestAnimationFrame(tick)
      }
    }

    frame = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(frame)
    }
  }, [durationMs, value])

  return <span className="tabular-nums">{format(display)}</span>
}
