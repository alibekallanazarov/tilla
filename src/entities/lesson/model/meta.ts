import {
  ChartAreaStacked,
  ChartLineArrowUp,
  ChartPie,
  LifeRing,
  ListOl,
  Percent,
  Person,
  Receipt,
  ShieldCheck,
  ShoppingBag,
  TargetDart,
  Thunderbolt,
} from '@gravity-ui/icons'

import type { LessonMeta } from './types'

// Порядок показа. Первый непройденный урок по нему — следующий, если данные не подсказали другой
// (features/next-lesson).
export const LESSON_META = [
  { icon: ChartPie, id: 'budget', minutes: 3 },
  { icon: LifeRing, id: 'emergency', minutes: 3 },
  { icon: ChartLineArrowUp, id: 'compound', minutes: 3 },
  { icon: Percent, id: 'inflation', minutes: 3 },
  { icon: Receipt, id: 'credit', minutes: 4 },
  { icon: ChartAreaStacked, id: 'invest', minutes: 3 },
  { icon: ShieldCheck, id: 'safety', minutes: 3 },
  { icon: ShoppingBag, id: 'installment', minutes: 3 },
  { icon: Thunderbolt, id: 'microloan', minutes: 3 },
  { icon: Person, id: 'personal', minutes: 3 },
  { icon: ListOl, id: 'payoff', minutes: 3 },
  { icon: TargetDart, id: 'goal', minutes: 3 },
] as const satisfies readonly LessonMeta[]

export type LessonId = (typeof LESSON_META)[number]['id']
