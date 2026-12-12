import { z } from 'zod'

import { GOAL_ICON_IDS } from '~/entities/goal'

import { MONTH_KEY_PATTERN, monthKeyOf, todayIso } from '~/shared/lib/date'
import { amountSchema, optionalAmountSchema } from '~/shared/lib/validation'

export const TITLE_MAX_LENGTH = 40

export const goalFormSchema = z.object({
  deadline: z
    .string()
    .regex(MONTH_KEY_PATTERN, { error: 'validation.deadlineMissing' })
    .refine((month) => month > monthKeyOf(todayIso()), { error: 'validation.deadline' }),
  // Новая цель открывается без иконки: подушкой безопасности цель становится только явным выбором.
  icon: z
    .enum(GOAL_ICON_IDS)
    .optional()
    .pipe(z.enum(GOAL_ICON_IDS, { error: 'validation.iconMissing' })),
  saved: optionalAmountSchema,
  target: amountSchema,
  title: z.string().trim().min(1, { error: 'validation.titleMissing' }).max(TITLE_MAX_LENGTH),
})

export type GoalFormInput = z.input<typeof goalFormSchema>
export type GoalFormOutput = z.output<typeof goalFormSchema>
