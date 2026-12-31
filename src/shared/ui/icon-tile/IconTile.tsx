import type { ComponentType, SVGProps } from 'react'

import { classNames } from '~/shared/lib/class-names'

// Семантические цвета HeroUI, у акцента и статусов — их пара `*-soft`. Теме Telegram следуют только акцент
// и нейтральный цвет: статусные остаются от палитры приложения (src/app/styles/index.css).
export type Tone = 'accent' | 'danger' | 'default' | 'success' | 'warning'

const TONE_CLASS: Record<Tone, string> = {
  accent: 'bg-accent-soft text-accent-soft-foreground',
  danger: 'bg-danger-soft text-danger-soft-foreground',
  default: 'bg-default text-muted',
  success: 'bg-success-soft text-success-soft-foreground',
  warning: 'bg-warning-soft text-warning-soft-foreground',
}

const SIZE_CLASS = {
  lg: 'size-12 rounded-xl [&_svg]:size-6',
  md: 'size-10 rounded-xl [&_svg]:size-5',
  sm: 'size-8 rounded-lg [&_svg]:size-4',
  xl: 'size-16 rounded-2xl [&_svg]:size-8',
} as const

interface IconTileProps {
  icon: ComponentType<SVGProps<SVGSVGElement>>
  size?: keyof typeof SIZE_CLASS
  tone?: Tone
}

// Декоративная иконка на тонированном квадрате: смысл всегда передаёт текст рядом.
export function IconTile({ icon: Icon, size = 'md', tone = 'default' }: Readonly<IconTileProps>) {
  return (
    <span aria-hidden className={classNames('grid shrink-0 place-items-center', SIZE_CLASS[size], TONE_CLASS[tone])}>
      <Icon />
    </span>
  )
}
