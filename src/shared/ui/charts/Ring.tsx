import type { ReactNode } from 'react'

import { ProgressCircle } from '@heroui/react'

import { classNames } from '~/shared/lib/class-names'

type RingColor = 'accent' | 'danger' | 'success' | 'warning'

interface RingProps {
  children?: ReactNode
  color?: RingColor
  label: string
  // Диаметр: класс размера Tailwind, например `size-16`.
  sizeClassName?: string
  // 0..1, значения вне диапазона обрезаются.
  value: number
}

// ProgressCircle из HeroUI с содержимым в центре.
export function Ring({ children, color = 'accent', label, sizeClassName = 'size-24', value }: Readonly<RingProps>) {
  const clamped = Math.min(1, Math.max(0, value))

  return (
    <ProgressCircle
      aria-label={label}
      className={classNames('relative shrink-0', sizeClassName)}
      color={color}
      value={clamped * 100}
    >
      <ProgressCircle.Track className="size-full">
        <ProgressCircle.TrackCircle />
        <ProgressCircle.FillCircle />
      </ProgressCircle.Track>
      {children ? (
        <span className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</span>
      ) : null}
    </ProgressCircle>
  )
}
