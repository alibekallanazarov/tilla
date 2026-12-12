import { z } from 'zod'

import { MONTH_KEY_PATTERN } from '~/shared/lib/date'

import { GOAL_ICON_IDS } from './icons'

export const goalSchema = z.object({
  // Месяц срока, YYYY-MM.
  deadline: z.string().regex(MONTH_KEY_PATTERN),
  icon: z.enum(GOAL_ICON_IDS),
  id: z.string(),
  saved: z.number().int().nonnegative(),
  // Цель и накопления в целых сумах.
  target: z.number().int().positive(),
  title: z.string().min(1),
})

export type Goal = z.infer<typeof goalSchema>
