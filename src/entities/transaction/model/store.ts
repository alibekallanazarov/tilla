import { z } from 'zod'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

import { safePersist } from '~/shared/lib/store'
import { recordsSchema } from '~/shared/lib/validation'

import { getCategory } from './categories'
import { transactionSchema, type Transaction } from './types'

// Категория подходит к типу, как в форме: расход с категорией дохода из хранилища иначе попал бы в расходы
// и в корзину «желания». Проверка здесь, а не в types.ts: categories.ts берёт тип операции оттуда.
const storedTransactionSchema = transactionSchema.refine((t) => getCategory(t.categoryId).type === t.type)

interface TransactionState {
  // Возвращает id новой операции.
  addTransaction: (input: Omit<Transaction, 'id'>) => string
  removeTransaction: (id: string) => void
  reset: () => void
  // Отмена удаления: возвращает операцию на прежнее место в списке.
  restoreTransaction: (transaction: Transaction, index: number) => void
  transactions: Transaction[]
  // Дополняет запись: форма операции не знает про debtId, и связь с долгом должна пережить правку.
  updateTransaction: (id: string, input: Omit<Transaction, 'id'>) => void
}

export const useTransactionStore = create<TransactionState>()(
  persist(
    (set) => ({
      addTransaction: (input) => {
        const id = crypto.randomUUID()
        set((state) => ({ transactions: [{ ...input, id }, ...state.transactions] }))

        return id
      },
      removeTransaction: (id) => {
        set((state) => ({ transactions: state.transactions.filter((t) => t.id !== id) }))
      },
      reset: () => {
        set({ transactions: [] })
      },
      restoreTransaction: (transaction, index) => {
        set((state) => ({
          transactions: [...state.transactions.slice(0, index), transaction, ...state.transactions.slice(index)],
        }))
      },
      transactions: [],
      updateTransaction: (id, input) => {
        set((state) => ({ transactions: state.transactions.map((t) => (t.id === id ? { ...t, ...input } : t)) }))
      },
    }),
    safePersist({
      name: 'tilla-transactions',
      partialize: ({ transactions }) => ({ transactions }),
      schema: z.object({ transactions: recordsSchema(storedTransactionSchema) }),
      version: 1,
    }),
  ),
)
