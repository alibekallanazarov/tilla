import type { ReactNode } from 'react'

import { Label, Meter } from '@heroui/react'

interface TargetMeterProps {
  color: 'danger' | 'success' | 'warning'
  label: string
  // Видимое значение, например "2,5 / 3–6 мес.".
  output: ReactNode
  // Целевая доля, 0..1, рисуется риской на дорожке.
  target: number
  // Текущая доля, 0..1; значения больше 1 заполняют дорожку целиком.
  value: number
  // Как скринридер озвучивает значение (aria-valuetext).
  valueLabel: string
}

// Meter из HeroUI (величина в известном диапазоне) с риской цели.
export function TargetMeter({ color, label, output, target, value, valueLabel }: Readonly<TargetMeterProps>) {
  const clamped = Math.min(1, Math.max(0, value))

  return (
    <Meter color={color} value={clamped * 100} valueLabel={valueLabel}>
      <Label>{label}</Label>
      <Meter.Output className="tabular-nums">{output}</Meter.Output>
      <Meter.Track>
        <Meter.Fill />
        <span
          aria-hidden
          className="absolute inset-y-0 w-0.5 bg-foreground"
          style={{ insetInlineStart: `${String(target * 100)}%` }}
        />
      </Meter.Track>
    </Meter>
  )
}
