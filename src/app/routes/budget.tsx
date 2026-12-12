import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'

import { BudgetPage } from '~/pages/budget'

import { MONTH_KEY_PATTERN } from '~/shared/lib/date'

export const Route = createFileRoute('/budget')({
  component: BudgetPage,
  staticData: { isTab: true },
  // Выбранный месяц, YYYY-MM: возврат из формы операции открывает тот же месяц. Без него — текущий месяц.
  // Неверное значение отбрасывается.
  validateSearch: z.object({
    month: z.string().regex(MONTH_KEY_PATTERN).optional().catch(undefined),
  }),
})
