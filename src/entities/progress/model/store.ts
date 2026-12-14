import { z } from 'zod'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

import { safePersist } from '~/shared/lib/store'

// Награды в XP за обучение и полезные привычки.
export const XP = { goalCreated: 10, lessonCompleted: 50, perfectQuiz: 25, transaction: 2 } as const

const scoreSchema = z.number().int().nonnegative()

const progressSchema = z.object({
  // id урока → лучший результат теста (число верных ответов). Неверный результат отбрасывается один,
  // как записи в recordsSchema: иначе вместе с ним пропали бы XP и остальные уроки.
  lessonScores: z
    .record(z.string(), z.unknown())
    .transform((scores) =>
      Object.fromEntries(Object.entries(scores).filter(([, score]) => scoreSchema.safeParse(score).success)),
    )
    .pipe(z.record(z.string(), scoreSchema)),
  xp: z.number().int().nonnegative(),
})

type Progress = z.infer<typeof progressSchema>

interface ProgressState extends Progress {
  addXp: (amount: number) => void
  // Сохраняет лучший результат и возвращает заработанные XP. Награда за урок даётся за первый проходной
  // результат, бонус за первый безошибочный; повтор ничего не добавляет, чтобы XP нельзя было накрутить.
  completeLesson: (lessonId: string, score: number, total: number) => number
  reset: () => void
}

// Урок пройден, если верна хотя бы половина ответов; иначе результат предлагает перечитать урок.
export function isLessonPassed(score: number, total: number): boolean {
  return score * 2 >= total
}

const INITIAL: Progress = { lessonScores: {}, xp: 0 }

export const useProgressStore = create<ProgressState>()(
  persist(
    (set, get) => ({
      ...INITIAL,
      // Не ниже нуля: снятие награды (удаление цели, отмена операции) не должно увести XP в минус, иначе
      // схема отбросила бы при следующем запуске весь прогресс вместе с результатами уроков.
      addXp: (amount) => {
        set((state) => ({ xp: Math.max(0, state.xp + amount) }))
      },
      completeLesson: (lessonId, score, total) => {
        const previous = get().lessonScores[lessonId]
        if (previous !== undefined && score <= previous) {
          return 0
        }

        const isFirstPass = isLessonPassed(score, total) && (previous === undefined || !isLessonPassed(previous, total))
        const earned = (isFirstPass ? XP.lessonCompleted : 0) + (score === total ? XP.perfectQuiz : 0)
        set((state) => ({ lessonScores: { ...state.lessonScores, [lessonId]: score }, xp: state.xp + earned }))

        return earned
      },
      reset: () => {
        set(INITIAL)
      },
    }),
    safePersist({
      name: 'tilla-progress',
      partialize: ({ lessonScores, xp }) => ({ lessonScores, xp }),
      schema: progressSchema,
      version: 1,
    }),
  ),
)
