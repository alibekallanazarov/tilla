import { z } from 'zod'

import { CATEGORY_IDS } from './categoryIds'

export const TRANSACTION_TYPES = ['expense', 'income'] as const

export const transactionSchema = z.object({
  // Целые сумы: тийины в повседневных расчётах не используются.
  amount: z.number().int().positive(),
  categoryId: z.enum(CATEGORY_IDS),
  // Локальная дата, YYYY-MM-DD.
  date: z.iso.date(),
  // Долг, платёж по которому записан этой операцией (кнопка на экране долга). У остальных операций и у записей,
  // сохранённых до появления поля, его нет.
  debtId: z.string().optional(),
  id: z.string(),
  note: z.string(),
  type: z.enum(TRANSACTION_TYPES),
})

export type Transaction = z.infer<typeof transactionSchema>
export type TransactionType = Transaction['type']
