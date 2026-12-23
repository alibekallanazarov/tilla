import { dateInMonth, monthKeyOf, monthsBetween, shiftMonth } from '~/shared/lib/date'

import type { Debt } from '../model/types'

// Ключ сортировки долга без платежей: позже любой даты YYYY-MM-DD.
const NO_PAYMENT = '9999-12-31'

export interface DebtSummary {
  // Платежи в месяц по долгам, у которых платежи ещё впереди.
  monthlyPayments: number
  // Доля платежей в доходе месяца; null, пока дохода за месяц нет.
  share: null | number
  // Сколько осталось выплатить по всем долгам.
  totalBalance: number
}

type PaymentSchedule = Pick<Debt, 'endMonth' | 'paymentDay' | 'startMonth'>

// Платежи в месяц по долгам, у которых платежи ещё впереди (сегодня — YYYY-MM-DD).
export function monthlyDebtPayments(debts: readonly Debt[], today: string): number {
  return debts.reduce((sum, debt) => (nextPaymentDate(debt, today) === null ? sum : sum + debt.payment), 0)
}

// Ближайшая дата платежа (YYYY-MM-DD) не раньше сегодняшней: в этом месяце, если день ещё не прошёл,
// иначе в следующем; пока платежи не начались — в месяце первого. День 29–31 в коротком месяце — последний день
// месяца. null — платежей больше нет: ближайший пришёлся бы на месяц после месяца окончания.
export function nextPaymentDate(
  { endMonth, paymentDay, startMonth = '' }: PaymentSchedule,
  today: string,
): null | string {
  const thisMonth = monthKeyOf(today)
  const month = startMonth > thisMonth ? startMonth : thisMonth
  const payment = dateInMonth(month, paymentDay)
  const next = payment >= today ? payment : dateInMonth(shiftMonth(month, 1), paymentDay)

  return monthKeyOf(next) > endMonth ? null : next
}

// Число платежей от ближайшего до последнего; 0, когда платежей больше нет. Остаток долга — это число, умноженное
// на платёж: его не вводят, а считают, поэтому он уменьшается сам с каждым прошедшим платежом и подходит
// и кредиту (платёж с процентами), и рассрочке.
export function remainingPayments(debt: PaymentSchedule, today: string): number {
  const next = nextPaymentDate(debt, today)

  return next === null ? 0 : monthsBetween(monthKeyOf(next), debt.endMonth) + 1
}

// Долги по ближайшему платежу; долги с прошедшим сроком — в конце. Даты YYYY-MM-DD сравниваются как строки;
// сортировка устойчива, поэтому равные идут в порядке добавления.
export function sortByNextPayment(debts: readonly Debt[], today: string) {
  return debts
    .map((debt) => ({ debt, nextPayment: nextPaymentDate(debt, today) }))
    .toSorted((a, b) => (a.nextPayment ?? NO_PAYMENT).localeCompare(b.nextPayment ?? NO_PAYMENT))
}

// Сводка долгов: доход — доход текущего месяца из бюджета, в сумах.
export function summarizeDebts(debts: readonly Debt[], income: number, today: string): DebtSummary {
  const monthlyPayments = monthlyDebtPayments(debts, today)

  return {
    monthlyPayments,
    share: income > 0 ? monthlyPayments / income : null,
    totalBalance: debts.reduce((sum, debt) => sum + remainingPayments(debt, today) * debt.payment, 0),
  }
}
