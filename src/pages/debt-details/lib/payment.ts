import type { Debt } from '~/entities/debt'
import type { Transaction } from '~/entities/transaction'

import { monthKeyOf } from '~/shared/lib/date'

// Есть ли в этом месяце платёж по графику (сегодня — YYYY-MM-DD). Не nextPaymentDate: после дня последнего платежа
// он уже null, а записать этот платёж можно до конца месяца.
export function hasPaymentThisMonth(
  { endMonth, startMonth = '' }: Pick<Debt, 'endMonth' | 'startMonth'>,
  today: string,
): boolean {
  const month = monthKeyOf(today)

  return startMonth <= month && month <= endMonth
}

// Платёж относится к месяцу даты операции: после переноса операции в другой месяц этот снова свободен.
// Операция, которую сделали доходом, платежом не считается.
export function isPaymentRecorded(transactions: readonly Transaction[], debtId: string, today: string): boolean {
  return transactions.some(
    (t) => t.debtId === debtId && t.type === 'expense' && monthKeyOf(t.date) === monthKeyOf(today),
  )
}
