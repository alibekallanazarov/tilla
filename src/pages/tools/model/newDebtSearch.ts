import { MAX_DEBT_RATE, type Debt } from '~/entities/debt'

import { monthKeyOf, shiftMonth, todayIso } from '~/shared/lib/date'
import { roundDecimal } from '~/shared/lib/format'

export type NewDebtSearch = ReturnType<typeof newDebtSearch>

interface CalculatedDebt {
  months: number
  payment: number
  // Годовая ставка в процентах; null, когда переплаты нет.
  rate: null | number
  type: Debt['type']
}

// Параметры формы нового долга (/debts/new) из расчёта. Первый платёж — в следующем месяце: без startMonth форма
// посчитала бы лишний, если день платежа в этом месяце ещё не прошёл.
export function newDebtSearch({ months, payment, rate, type }: CalculatedDebt) {
  const thisMonth = monthKeyOf(todayIso())
  // До десятых: столько знаков принимает поле ставки в форме.
  const shownRate = roundDecimal(rate ?? 0)

  return {
    endMonth: shiftMonth(thisMonth, months),
    // До целого сума: поле суммы в форме убрало бы десятичную точку, и 12345.67 стало бы 1 234 567.
    payment: Math.round(payment),
    // Без процентов или выше предела формы ставка не передаётся: поле остаётся пустым.
    rate: shownRate > 0 && shownRate <= MAX_DEBT_RATE ? shownRate : undefined,
    startMonth: shiftMonth(thisMonth, 1),
    type,
  }
}
