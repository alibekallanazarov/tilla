import { describe, expect, test } from 'vitest'

import type { Transaction } from '../model/types'
import { averageMonthlyExpenses, summarizeMonth } from './stats'

const tx = (partial: Partial<Transaction>): Transaction => ({
  amount: 100,
  categoryId: 'food',
  date: '2026-12-05',
  id: Math.random().toString(),
  note: '',
  type: 'expense',
  ...partial,
})

describe('summarizeMonth', () => {
  test('aggregates income, expenses, categories and 50/30/20 buckets for the month only', () => {
    const summary = summarizeMonth(
      [
        tx({ amount: 1000, categoryId: 'salary', type: 'income' }),
        tx({ amount: 300, categoryId: 'food' }),
        tx({ amount: 200, categoryId: 'cafe' }),
        tx({ amount: 100, categoryId: 'savings' }),
        tx({ amount: 999, date: '2026-11-30' }),
      ],
      '2026-12',
    )

    expect(summary).toMatchObject({ balance: 400, expenses: 600, income: 1000 })
    expect(summary.buckets).toEqual({ needs: 300, savings: 100, wants: 200 })
    expect(summary.byCategory[0]).toEqual({ amount: 300, categoryId: 'food' })
  })
})

describe('averageMonthlyExpenses', () => {
  // Первый (сентябрь) и текущий (декабрь) месяцы неполные, январь ещё не наступил.
  test('averages full months only, excluding transfers to savings', () => {
    const avg = averageMonthlyExpenses(
      [
        tx({ amount: 5, date: '2026-09-25' }),
        tx({ amount: 100, date: '2026-10-01' }),
        tx({ amount: 300, date: '2026-11-01' }),
        tx({ amount: 5000, categoryId: 'savings', date: '2026-11-02' }),
        tx({ amount: 10, date: '2026-12-01' }),
        tx({ amount: 9000, date: '2027-01-01' }),
      ],
      '2026-12',
    )

    expect(avg).toBe(200)
  })

  test('uses the current month while it is the only one', () => {
    expect(averageMonthlyExpenses([tx({ amount: 300, date: '2026-12-01' })], '2026-12')).toBe(300)
  })

  // Без полных месяцев будущая дата иначе стала бы «большим из неполных месяцев».
  test('ignores future dates while no month is full', () => {
    const transactions = [tx({ amount: 300, date: '2026-12-01' }), tx({ amount: 9000, date: '2027-01-01' })]

    expect(averageMonthlyExpenses(transactions, '2026-12')).toBe(300)
  })

  // Записи начаты 25 ноября: какой из двух неполных месяцев больше, заранее не известно.
  test.for([
    { current: 3000, expected: 3000, first: 500 },
    { current: 500, expected: 3000, first: 3000 },
  ])('takes the larger partial month while no month is full ($first, $current)', ({ current, expected, first }) => {
    const transactions = [tx({ amount: first, date: '2026-11-25' }), tx({ amount: current, date: '2026-12-05' })]

    expect(averageMonthlyExpenses(transactions, '2026-12')).toBe(expected)
  })

  // Записи ведутся с 20 ноября, одна операция внесена за июнь: ноябрь остаётся неполным первым месяцем.
  test('starts counting after the last gap in months with expenses', () => {
    const transactions = [
      tx({ amount: 100, date: '2026-06-15' }),
      tx({ amount: 1000, date: '2026-11-20' }),
      tx({ amount: 3000, date: '2026-12-05' }),
    ]

    expect(averageMonthlyExpenses(transactions, '2026-12')).toBe(3000)
  })

  // Ноябрь без записей, в декабре записи возобновились: прежние полные месяцы остаются оценкой.
  test('keeps earlier full months when records resume after a gap', () => {
    const transactions = [
      ...['2026-06', '2026-07', '2026-08', '2026-09', '2026-10'].map((month) =>
        tx({ amount: 5_000_000, date: `${month}-10` }),
      ),
      tx({ amount: 100_000, date: '2026-12-01' }),
    ]

    expect(averageMonthlyExpenses(transactions, '2026-12')).toBe(5_000_000)
  })

  test('averages full months of the last run without gaps', () => {
    const transactions = [
      tx({ amount: 9000, date: '2026-03-10' }),
      tx({ amount: 9000, date: '2026-04-10' }),
      tx({ amount: 5, date: '2026-08-25' }),
      tx({ amount: 100, date: '2026-09-10' }),
      tx({ amount: 300, date: '2026-10-10' }),
      tx({ amount: 200, date: '2026-11-10' }),
      tx({ amount: 10, date: '2026-12-01' }),
    ]

    expect(averageMonthlyExpenses(transactions, '2026-12')).toBe(200)
    // Стор ставит новую операцию в начало, а дату можно выбрать любую: порядок операций ничего не значит.
    expect(averageMonthlyExpenses(transactions.toReversed(), '2026-12')).toBe(200)
  })

  test('returns zero without expenses', () => {
    expect(averageMonthlyExpenses([], '2026-12')).toBe(0)
    expect(averageMonthlyExpenses([tx({ amount: 1000, categoryId: 'salary', type: 'income' })], '2026-12')).toBe(0)
  })
})
