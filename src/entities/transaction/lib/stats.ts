import { monthKeyOf, shiftMonth } from '~/shared/lib/date'
import type { BucketSplit } from '~/shared/lib/finance'

import { getCategory } from '../model/categories'
import type { CategoryId } from '../model/categoryIds'
import type { Transaction } from '../model/types'

export interface CategoryTotal {
  amount: number
  categoryId: CategoryId
}

export interface MonthSummary {
  balance: number
  buckets: BucketSplit
  byCategory: CategoryTotal[]
  expenses: number
  income: number
}

// Средние расходы в месяц (в сумах) по полным месяцам, где расходы были. Неполные месяцы занижают расходы:
// текущий ещё не закончился, а первый месяц ряда месяцев с расходами без пропусков — начало записей (или их
// возобновление), и записи в нём обычно начинаются с середины. Поэтому одна операция, внесённая задним числом
// за давний месяц, не делает полным месяц, с которого начались записи. Берутся полные месяцы самого позднего
// ряда, где они есть: месяц без записей перед текущим не отменяет прежнюю историю. Пока полных месяцев нет,
// берётся больший из неполных: из доступных оценок он даёт меньшую подушку безопасности. Это всё равно
// заниженные расходы: в первые дни записей подушка выходит больше настоящей. Будущие даты не считаются.
export function averageMonthlyExpenses(transactions: readonly Transaction[], currentMonthKey: string): number {
  const byMonth = new Map<string, number>()
  for (const t of transactions) {
    const key = monthKeyOf(t.date)
    if (t.type !== 'expense' || getCategory(t.categoryId).bucket === 'savings' || key > currentMonthKey) {
      continue
    }

    byMonth.set(key, (byMonth.get(key) ?? 0) + t.amount)
  }

  // От позднего месяца к раннему; ключи YYYY-MM сравниваются как строки, как и в проверке будущих дат выше.
  const fullMonths: number[] = []
  for (const [key, sum] of [...byMonth].sort(([a], [b]) => (a < b ? 1 : -1))) {
    const isRunStart = !byMonth.has(shiftMonth(key, -1))

    if (!isRunStart && key < currentMonthKey) {
      fullMonths.push(sum)
    }

    // Начало ряда: если в нём были полные месяцы, они — самая свежая оценка.
    if (isRunStart && fullMonths.length > 0) {
      return fullMonths.reduce((a, b) => a + b, 0) / fullMonths.length
    }
  }

  return byMonth.size === 0 ? 0 : Math.max(...byMonth.values())
}

// Сводка операций за один месяц (суммы в сумах).
export function summarizeMonth(transactions: readonly Transaction[], monthKey: string): MonthSummary {
  let income = 0
  let expenses = 0
  const totals = new Map<CategoryId, number>()
  const buckets: BucketSplit = { needs: 0, savings: 0, wants: 0 }

  for (const t of transactions) {
    if (monthKeyOf(t.date) !== monthKey) {
      continue
    }

    if (t.type === 'income') {
      income += t.amount
      continue
    }

    expenses += t.amount
    totals.set(t.categoryId, (totals.get(t.categoryId) ?? 0) + t.amount)
    buckets[getCategory(t.categoryId).bucket ?? 'wants'] += t.amount
  }

  const byCategory = [...totals]
    .map(([categoryId, amount]) => ({ amount, categoryId }))
    .sort((a, b) => b.amount - a.amount)

  return { balance: income - expenses, buckets, byCategory, expenses, income }
}
