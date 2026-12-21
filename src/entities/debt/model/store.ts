import { z } from 'zod'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

import { safePersist } from '~/shared/lib/store'
import { recordsSchema } from '~/shared/lib/validation'

import { debtSchema, type Debt } from './types'

interface DebtState {
  // Возвращает id нового долга: по нему тост отменяет создание.
  addDebt: (input: Omit<Debt, 'id'>) => string
  debts: Debt[]
  removeDebt: (id: string) => void
  reset: () => void
  // Отмена удаления: возвращает долг на прежнее место в списке.
  restoreDebt: (debt: Debt, index: number) => void
  updateDebt: (id: string, input: Omit<Debt, 'id'>) => void
}

export const useDebtStore = create<DebtState>()(
  persist(
    (set) => ({
      addDebt: (input) => {
        const id = crypto.randomUUID()
        set((state) => ({ debts: [...state.debts, { ...input, id }] }))

        return id
      },
      debts: [],
      removeDebt: (id) => {
        set((state) => ({ debts: state.debts.filter((d) => d.id !== id) }))
      },
      reset: () => {
        set({ debts: [] })
      },
      restoreDebt: (debt, index) => {
        set((state) => ({ debts: [...state.debts.slice(0, index), debt, ...state.debts.slice(index)] }))
      },
      updateDebt: (id, input) => {
        set((state) => ({ debts: state.debts.map((d) => (d.id === id ? { ...d, ...input } : d)) }))
      },
    }),
    safePersist({
      name: 'tilla-debts',
      partialize: ({ debts }) => ({ debts }),
      schema: z.object({ debts: recordsSchema(debtSchema) }),
      version: 1,
    }),
  ),
)
