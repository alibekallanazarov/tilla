import { useMemo } from 'react'

import { useDebtStore } from '~/entities/debt'
import { useGoalStore } from '~/entities/goal'
import { useLessons } from '~/entities/lesson'
import { useProgressStore } from '~/entities/progress'
import { useTransactionStore } from '~/entities/transaction'

import { todayIso } from '~/shared/lib/date'

import { pickNextLesson, type NextLesson } from '../lib/pickNextLesson'

// Следующий урок по записанным данным. Один на все экраны: главная, список уроков и итог урока предлагают одно и то же.
export function useNextLesson(): NextLesson | null {
  const debts = useDebtStore((s) => s.debts)
  const goals = useGoalStore((s) => s.goals)
  const lessons = useLessons()
  const lessonScores = useProgressStore((s) => s.lessonScores)
  const transactions = useTransactionStore((s) => s.transactions)
  const today = todayIso()

  return useMemo(
    () => pickNextLesson({ debts, goals, lessons, lessonScores, today, transactions }),
    [debts, goals, lessons, lessonScores, today, transactions],
  )
}
