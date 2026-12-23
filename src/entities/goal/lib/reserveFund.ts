import { emergencyFundMonths } from '~/shared/lib/finance'
import { roundDecimal } from '~/shared/lib/format'

import type { Goal } from '../model/types'

// Подушка безопасности — только цели с её иконкой: накопления на машину или праздник уже на что-то отложены,
// и с ними совет создать подушку пропал бы, хотя её нет.
export function isReserveGoal(goal: Pick<Goal, 'icon'>): boolean {
  return goal.icon === 'reserve'
}

// На сколько месяцев расходов хватит подушки безопасности.
// До десятых, как на экране: 2,96 месяца видно как «3», и совета «меньше 3 месяцев» рядом быть не должно.
// null — месяцев не посчитать: накопления есть, а расходов, кроме сбережений, ещё нет.
export function reserveFundMonths(
  goals: readonly Pick<Goal, 'icon' | 'saved'>[],
  monthlyExpenses: number,
): null | number {
  const saved = goals.filter(isReserveGoal).reduce((sum, goal) => sum + goal.saved, 0)
  const months = emergencyFundMonths(saved, monthlyExpenses)

  return months === null ? null : roundDecimal(months)
}
