import { useAnimatedNumber } from './useAnimatedNumber'

interface AnimatedNumberProps {
  durationMs?: number
  format: (value: number) => string
  value: number
}

// Плавно считает от прежнего значения к новому.
export function AnimatedNumber({ durationMs, format, value }: Readonly<AnimatedNumberProps>) {
  const shown = useAnimatedNumber(value, durationMs)

  return <span className="tabular-nums">{format(shown)}</span>
}
