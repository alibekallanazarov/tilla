import { z } from 'zod'

import {
  CATEGORY_IDS,
  getCategory,
  TRANSACTION_TYPES,
  type CategoryId,
  type TransactionType,
} from '~/entities/transaction'

import { todayIso } from '~/shared/lib/date'
import { amountSchema } from '~/shared/lib/validation'

export const NOTE_MAX_LENGTH = 60

export const DEFAULT_CATEGORY: Record<TransactionType, CategoryId> = { expense: 'food', income: 'salary' }

// Схема формы: сырой ввод (строки) → проверенная операция. Сообщения — ключи i18n.
export const transactionFormSchema = z
  .object({
    amount: amountSchema,
    categoryId: z.enum(CATEGORY_IDS, { error: 'validation.category' }),
    date: z.iso
      .date({ error: 'validation.dateMissing' })
      .refine((date) => date <= todayIso(), { error: 'validation.date' }),
    note: z.string().trim().max(NOTE_MAX_LENGTH),
    type: z.enum(TRANSACTION_TYPES),
  })
  .refine((value) => getCategory(value.categoryId).type === value.type, {
    error: 'validation.category',
    path: ['categoryId'],
  })

export type TransactionFormInput = z.input<typeof transactionFormSchema>
export type TransactionFormOutput = z.output<typeof transactionFormSchema>
