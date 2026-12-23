import { advisePayoff, DEBT_TYPES, remainingPayments, type Debt } from '~/entities/debt'
import { goalProgress, isReserveGoal, reserveFundMonths, type Goal } from '~/entities/goal'
import type { Lesson, LessonId } from '~/entities/lesson'
import { isLessonPassed } from '~/entities/progress'
import {
  averageMonthlyExpenses,
  buildInsights,
  summarizeMonth,
  type Insight,
  type Transaction,
} from '~/entities/transaction'

import { monthKeyOf } from '~/shared/lib/date'

// Почему предложен урок: вид долга, несколько долгов, цель или совет главной. Советы allGood и empty урока
// не предлагают. Текст причины — home.lessonReasons.
export type LessonReason = 'goal' | 'payoff' | Debt['type'] | Exclude<Insight['kind'], 'allGood' | 'empty'>

export interface NextLesson {
  lesson: Lesson
  // null — данные ничего не подсказали: урок первый по порядку.
  reason: LessonReason | null
}

export interface NextLessonInput {
  debts: readonly Debt[]
  goals: readonly Goal[]
  // Уроки в порядке показа.
  lessons: readonly Lesson[]
  // id урока → лучший результат теста.
  lessonScores: Readonly<Record<string, number>>
  // YYYY-MM-DD.
  today: string
  transactions: readonly Transaction[]
}

// Урок по причине: новый вид долга или совет без урока не скомпилируется.
const REASON_LESSONS: Readonly<Record<LessonReason, LessonId>> = {
  celebrations: 'goal',
  credit: 'credit',
  goal: 'goal',
  installment: 'installment',
  lowFund: 'emergency',
  microloan: 'microloan',
  needsOver: 'budget',
  overspend: 'budget',
  payoff: 'payoff',
  personal: 'personal',
  savingsLow: 'budget',
  wantsOver: 'budget',
}

// Подушка безопасности важнее остальных советов, а совет откладывать больше самый общий и уступает им.
const INSIGHT_SHIFT: Readonly<Partial<Record<LessonReason, number>>> = { lowFund: -1, savingsLow: 1 }

// Следующий урок: первый непройденный из тех, что подсказывают записанные данные, а если таких нет — первый
// непройденный по порядку показа. null — пройдены все уроки.
export function pickNextLesson(input: NextLessonInput): NextLesson | null {
  const openLessons = input.lessons.filter(
    (lesson) => !isLessonPassed(input.lessonScores[lesson.id] ?? 0, lesson.quiz.length),
  )

  for (const reason of findReasons(input)) {
    const lesson = openLessons.find(({ id }) => id === REASON_LESSONS[reason])

    if (lesson) {
      return { lesson, reason }
    }
  }

  const [first] = openLessons

  return first ? { lesson: first, reason: null } : null
}

// Советы главной в её порядке со сдвигом INSIGHT_SHIFT.
function findInsightReasons(
  goals: readonly Goal[],
  today: string,
  transactions: readonly Transaction[],
): LessonReason[] {
  const monthKey = monthKeyOf(today)
  const fundMonths = reserveFundMonths(goals, averageMonthlyExpenses(transactions, monthKey))
  const reasons = buildInsights(summarizeMonth(transactions, monthKey), fundMonths, transactions.length > 0)
    .map(({ kind }) => kind)
    .filter((kind) => kind !== 'allGood' && kind !== 'empty')

  return reasons.toSorted((a, b) => (INSIGHT_SHIFT[a] ?? 0) - (INSIGHT_SHIFT[b] ?? 0))
}

// Причины по данным от самой важной: виды долгов, порядок погашения, цель, советы главной.
function findReasons({ debts, goals, today, transactions }: NextLessonInput): LessonReason[] {
  const activeTypes = new Set(debts.filter((debt) => remainingPayments(debt, today) > 0).map((debt) => debt.type))
  const reasons: LessonReason[] = DEBT_TYPES.filter((type) => activeTypes.has(type))

  // Есть ли подсказка на экране долгов, от суммы сверх платежей не зависит: сумма меняет только экономию.
  if (advisePayoff(debts, 0, today)) {
    reasons.push('payoff')
  }

  // О подушке безопасности — отдельный урок, его предлагает совет lowFund.
  if (goals.some((goal) => !isReserveGoal(goal) && goalProgress(goal) < 1)) {
    reasons.push('goal')
  }

  return [...reasons, ...findInsightReasons(goals, today, transactions)]
}
