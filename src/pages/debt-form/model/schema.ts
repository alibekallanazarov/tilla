import { z } from 'zod'

import { DEBT_TYPES, MAX_DEBT_RATE, MAX_PAYMENT_DAY } from '~/entities/debt'

import { MONTH_KEY_PATTERN, monthKeyOf, todayIso } from '~/shared/lib/date'
import { amountSchema } from '~/shared/lib/validation'

export const LENDER_MAX_LENGTH = 40
// Платёж меньше 1 млрд сумов: остаток до самого позднего месяца формы (не больше 372 платежей за 31 год) остаётся
// в 12 цифрах и помещается в ширину экрана 320px крупным числом. Граница только в форме: в схеме хранилища она
// отбросила бы сохранённые долги, если бы её уменьшили.
const MAX_DEBT_PAYMENT = 999_999_999

// Ставка до 100 % с одним знаком после запятой: «24», «17,5». Пустое поле — 0 %, как у беспроцентной рассрочки.
const RATE_PATTERN = /^(\d{1,3}([.,]\d)?)?$/
// Число, у которого после запятой не один знак: «26,75», «7,». Сообщение о пределах от 0 до 100 тут не помогло бы.
const WRONG_DECIMALS = /^\d+[.,](\d{2,})?$/

export const debtFormSchema = z.object({
  // Месяц последнего платежа может быть и текущим: долг гасится в этом месяце.
  endMonth: z
    .string()
    // abort: пустое поле просит выбрать месяц, а не выбрать месяц позже.
    .regex(MONTH_KEY_PATTERN, { abort: true, error: 'validation.deadlineMissing' })
    .refine((month) => month >= monthKeyOf(todayIso()), { error: 'validation.endMonth' }),
  lender: z.string().trim().min(1, { error: 'validation.lenderMissing' }).max(LENDER_MAX_LENGTH),
  payment: amountSchema.pipe(z.number().max(MAX_DEBT_PAYMENT, { error: 'validation.paymentMax' })),
  paymentDay: z
    .string()
    .min(1, { error: 'validation.paymentDayMissing' })
    .transform(Number)
    .pipe(z.number().int().min(1).max(MAX_PAYMENT_DAY)),
  rate: z
    .string()
    .trim()
    .regex(RATE_PATTERN, {
      error: ({ input }) => (WRONG_DECIMALS.test(String(input)) ? 'validation.rateDecimals' : 'validation.rate'),
    })
    .transform((value) => (value === '' ? 0 : Number(value.replace(',', '.'))))
    .pipe(z.number().max(MAX_DEBT_RATE, { error: 'validation.rate' })),
  type: z.enum(DEBT_TYPES),
})

export type DebtFormInput = z.input<typeof debtFormSchema>
export type DebtFormOutput = z.output<typeof debtFormSchema>
