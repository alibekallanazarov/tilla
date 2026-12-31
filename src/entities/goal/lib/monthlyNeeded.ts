import { monthKeyOf, monthsBetween, todayIso } from '~/shared/lib/date'
import { requiredMonthlySaving } from '~/shared/lib/finance'

import type { Goal } from '../model/types'

// План с точностью до сума создаёт ложную точность, поэтому план округляется вверх: до трёх значащих цифр,
// но не крупнее тысячи. Так пополнение растёт меньше чем на 1%, а не кратно, как при округлении до тысяч
// малого пополнения (1 001 → 2 000).
const PLAN_SIGNIFICANT_DIGITS = 3
const PLAN_MAX_STEP = 1000

// До цели доля не больше 0,99: 99,6% округлились бы до «100%», хотя копить ещё нужно.
const MAX_UNREACHED_PROGRESS = 0.99

// Доля накопленного от 0 до 1; 1 — цель достигнута. Перевыполненная цель тоже 1: кольцо и его подпись
// показывают не больше 100%.
export function goalProgress(goal: Pick<Goal, 'saved' | 'target'>): number {
  if (goal.target <= 0) {
    return 0
  }

  return goal.saved >= goal.target ? 1 : Math.min(goal.saved / goal.target, MAX_UNREACHED_PROGRESS)
}

// Сколько месяцев осталось и какое нужно пополнение в месяц, округлённое вверх (см. `PLAN_SIGNIFICANT_DIGITS`),
// но не больше остатка: за месяц до срока план — весь остаток, и округление сделало бы его больше самой цели.
export function monthlyNeeded(goal: Pick<Goal, 'deadline' | 'saved' | 'target'>, today = todayIso()) {
  const months = monthsBetween(monthKeyOf(today), goal.deadline)
  const exact = requiredMonthlySaving(goal.target, goal.saved, months)

  return { months, perMonth: Math.min(roundUpPlan(exact), Math.max(0, goal.target - goal.saved)) }
}

function roundUpPlan(amount: number): number {
  if (amount <= 0) {
    return 0
  }

  const digits = Math.floor(Math.log10(amount)) + 1
  const step = Math.min(PLAN_MAX_STEP, 10 ** Math.max(0, digits - PLAN_SIGNIFICANT_DIGITS))

  return Math.ceil(amount / step) * step
}
