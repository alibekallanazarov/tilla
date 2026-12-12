import {
  ChartAreaStacked,
  ChartLineArrowUp,
  ChartPie,
  LifeRing,
  Percent,
  Receipt,
  ShieldCheck,
} from '@gravity-ui/icons'

import type { LessonMeta } from './types'

export const LESSON_META = [
  { icon: ChartPie, id: 'budget', minutes: 3 },
  { icon: LifeRing, id: 'emergency', minutes: 3 },
  { icon: ChartLineArrowUp, id: 'compound', minutes: 3 },
  { icon: Percent, id: 'inflation', minutes: 3 },
  { icon: Receipt, id: 'credit', minutes: 4 },
  { icon: ChartAreaStacked, id: 'invest', minutes: 3 },
  { icon: ShieldCheck, id: 'safety', minutes: 3 },
] as const satisfies readonly LessonMeta[]

export type LessonId = (typeof LESSON_META)[number]['id']
