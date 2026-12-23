import { z } from 'zod'

import { MONTH_KEY_PATTERN } from '~/shared/lib/date'

// Порядок — порядок выбора в форме: банковский кредит встречается чаще всего. personal — долг у знакомых
// или родственников. В том же порядке предлагаются уроки о видах долга (features/next-lesson).
export const DEBT_TYPES = ['credit', 'installment', 'microloan', 'personal'] as const

export type DebtType = (typeof DEBT_TYPES)[number]

// Последний возможный день платежа; в коротком месяце платёж приходится на его последний день.
export const MAX_PAYMENT_DAY = 31
// Годовая ставка в процентах.
export const MAX_DEBT_RATE = 100

// Остатка нет: он считается по платежу и месяцу окончания (remainingPayments), поэтому не устаревает.
export const debtSchema = z.object({
  // Месяц последнего платежа, YYYY-MM.
  endMonth: z.string().regex(MONTH_KEY_PATTERN),
  id: z.string(),
  // Кому должен: банк, магазин, знакомый.
  lender: z.string().min(1),
  // Ежемесячный платёж в целых сумах вводит пользователь: у рассрочки фактический платёж не следует из ставки.
  payment: z.number().int().positive(),
  paymentDay: z.number().int().min(1).max(MAX_PAYMENT_DAY),
  rate: z.number().nonnegative().max(MAX_DEBT_RATE),
  // Месяц первого платежа, YYYY-MM: он есть только у долга, условия которого рассчитал калькулятор, пока месяц
  // последнего платежа не изменили. Без него платежи уже идут.
  startMonth: z.string().regex(MONTH_KEY_PATTERN).optional(),
  type: z.enum(DEBT_TYPES),
})

export type Debt = z.infer<typeof debtSchema>
