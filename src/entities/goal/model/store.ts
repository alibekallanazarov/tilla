import { z } from 'zod'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

import { safePersist } from '~/shared/lib/store'
import { recordsSchema } from '~/shared/lib/validation'

import { goalSchema, type Goal } from './types'

interface GoalState {
  addGoal: (input: Omit<Goal, 'id'>) => void
  // Положительная сумма пополняет, отрицательная снимает; накопления не уходят ниже нуля.
  contribute: (id: string, amount: number) => void
  goals: Goal[]
  removeGoal: (id: string) => void
  reset: () => void
  // Отмена удаления: возвращает цель на прежнее место в списке.
  restoreGoal: (goal: Goal, index: number) => void
  // Накопления здесь не меняются: они меняются только через `contribute`.
  updateGoal: (id: string, input: Omit<Goal, 'id' | 'saved'>) => void
}

export const useGoalStore = create<GoalState>()(
  persist(
    (set) => ({
      addGoal: (input) => {
        set((state) => ({ goals: [...state.goals, { ...input, id: crypto.randomUUID() }] }))
      },
      contribute: (id, amount) => {
        set((state) => ({
          goals: state.goals.map((g) => (g.id === id ? { ...g, saved: Math.max(0, g.saved + amount) } : g)),
        }))
      },
      goals: [],
      removeGoal: (id) => {
        set((state) => ({ goals: state.goals.filter((g) => g.id !== id) }))
      },
      reset: () => {
        set({ goals: [] })
      },
      restoreGoal: (goal, index) => {
        set((state) => ({ goals: [...state.goals.slice(0, index), goal, ...state.goals.slice(index)] }))
      },
      updateGoal: (id, input) => {
        set((state) => ({ goals: state.goals.map((g) => (g.id === id ? { ...g, ...input } : g)) }))
      },
    }),
    safePersist({
      name: 'tilla-goals',
      partialize: ({ goals }) => ({ goals }),
      schema: z.object({ goals: recordsSchema(goalSchema) }),
      version: 1,
    }),
  ),
)
