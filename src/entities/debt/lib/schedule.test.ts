import { describe, expect, test } from 'vitest'

import type { Debt } from '../model/types'
import { monthlyDebtPayments, nextPaymentDate, remainingPayments, sortByNextPayment, summarizeDebts } from './schedule'

function debt(input: Partial<Debt> = {}): Debt {
  return {
    endMonth: '2027-12',
    id: 'a',
    lender: 'Bank',
    payment: 1_000_000,
    paymentDay: 20,
    rate: 24,
    type: 'credit',
    ...input,
  }
}

describe('nextPaymentDate', () => {
  test.for([
    { expected: '2026-12-20', name: 'is later this month', today: '2026-12-15' },
    { expected: '2026-12-20', name: 'is today', today: '2026-12-20' },
    { expected: '2027-01-20', name: 'has passed this month', today: '2026-12-21' },
  ])('is $expected when the payment day $name', ({ expected, today }) => {
    expect(nextPaymentDate(debt(), today)).toBe(expected)
  })

  // В коротком месяце платёж приходится на его последний день.
  test.for([
    { expected: '2027-02-28', paymentDay: 31, today: '2027-02-01' },
    { expected: '2027-02-28', paymentDay: 29, today: '2027-02-01' },
    { expected: '2028-02-29', paymentDay: 31, today: '2028-02-01' },
    { expected: '2027-04-30', paymentDay: 31, today: '2027-04-10' },
    // День прошёл в январе: следующий платёж — в последний день февраля.
    { expected: '2027-02-28', paymentDay: 30, today: '2027-01-31' },
  ])('moves day $paymentDay to the end of a shorter month ($today)', ({ expected, paymentDay, today }) => {
    expect(nextPaymentDate(debt({ endMonth: '2030-12', paymentDay }), today)).toBe(expected)
  })

  // Условия из калькулятора: первый платёж — в следующем месяце, даже если день в этом ещё не прошёл.
  test.for([
    { expected: '2027-01-20', name: 'is still ahead', today: '2026-12-15' },
    { expected: '2027-01-20', name: 'has come', today: '2027-01-20' },
    { expected: '2027-02-20', name: 'has passed', today: '2027-01-21' },
  ])('is $expected when the first payment $name', ({ expected, today }) => {
    expect(nextPaymentDate(debt({ startMonth: '2027-01' }), today)).toBe(expected)
  })

  test('is the payment of the last month', () => {
    expect(nextPaymentDate(debt({ endMonth: '2026-12' }), '2026-12-15')).toBe('2026-12-20')
  })

  // Последний платёж уже прошёл: следующего нет.
  test.for([
    { endMonth: '2026-12', name: 'the last payment day of this month', today: '2026-12-21' },
    { endMonth: '2026-11', name: 'an earlier month', today: '2026-12-01' },
  ])('is null after $name', ({ endMonth, today }) => {
    expect(nextPaymentDate(debt({ endMonth }), today)).toBeNull()
  })
})

describe('monthlyDebtPayments', () => {
  test('is zero without debts', () => {
    expect(monthlyDebtPayments([], '2026-12-15')).toBe(0)
  })

  test('counts only debts with payments ahead', () => {
    const debts = [
      debt({ payment: 1_000_000 }),
      debt({ id: 'b', payment: 500_000 }),
      debt({ endMonth: '2026-11', id: 'c', payment: 300_000 }),
    ]

    expect(monthlyDebtPayments(debts, '2026-12-15')).toBe(1_500_000)
  })
})

describe('remainingPayments', () => {
  // Каждый прошедший платёж уменьшает число оставшихся: остаток долга не устаревает.
  test.for([
    { endMonth: '2027-12', expected: 13, name: 'counts this month while its payment is ahead', today: '2026-12-20' },
    { endMonth: '2027-12', expected: 12, name: 'skips this month after its payment', today: '2026-12-21' },
    { endMonth: '2026-12', expected: 1, name: 'leaves the last payment', today: '2026-12-15' },
    { endMonth: '2026-12', expected: 0, name: 'is zero after the last payment', today: '2026-12-21' },
    { endMonth: '2026-11', expected: 0, name: 'is zero after an earlier last month', today: '2026-12-01' },
  ])('$name', ({ endMonth, expected, today }) => {
    expect(remainingPayments(debt({ endMonth }), today)).toBe(expected)
  })

  test('counts from the first month while it is ahead', () => {
    expect(remainingPayments(debt({ startMonth: '2027-01' }), '2026-12-15')).toBe(12)
  })
})

describe('summarizeDebts', () => {
  test('is empty without debts', () => {
    expect(summarizeDebts([], 8_000_000, '2026-12-15')).toStrictEqual({
      monthlyPayments: 0,
      share: 0,
      totalBalance: 0,
    })
  })

  test('has no income share without income this month', () => {
    expect(summarizeDebts([debt()], 0, '2026-12-15').share).toBeNull()
  })

  test('shares the payments of the income', () => {
    expect(summarizeDebts([debt({ payment: 2_000_000 })], 8_000_000, '2026-12-15').share).toBe(0.25)
  })

  // По долгу с прошедшим сроком платежей больше нет: ни платежа, ни остатка.
  test('sums what is left to pay and leaves out an ended debt', () => {
    const debts = [debt({ endMonth: '2027-02' }), debt({ endMonth: '2026-11', id: 'b' })]

    expect(summarizeDebts(debts, 8_000_000, '2026-12-15')).toMatchObject({
      monthlyPayments: 1_000_000,
      totalBalance: 3_000_000,
    })
  })

  // Схема хранилища месяцы между собой не сравнивает: у записи, исправленной вне формы, первый платёж может
  // оказаться позже последнего. Платежей у такого долга нет, а остаток не становится отрицательным.
  test('counts no payments for a debt whose first month is after the last one', () => {
    const broken = debt({ endMonth: '2027-12', startMonth: '2028-01' })

    expect(nextPaymentDate(broken, '2026-12-15')).toBeNull()
    expect(remainingPayments(broken, '2026-12-15')).toBe(0)
    expect(summarizeDebts([broken], 8_000_000, '2026-12-15')).toStrictEqual({
      monthlyPayments: 0,
      share: 0,
      totalBalance: 0,
    })
  })
})

describe('sortByNextPayment', () => {
  test('is empty without debts', () => {
    expect(sortByNextPayment([], '2026-12-15')).toStrictEqual([])
  })

  // Равные даты остаются в порядке добавления.
  test('orders debts by the next payment and puts ended debts last', () => {
    const debts = [
      debt({ endMonth: '2026-11', id: 'ended' }),
      debt({ id: 'january', paymentDay: 10 }),
      debt({ id: 'december', paymentDay: 25 }),
      debt({ id: 'today', paymentDay: 15 }),
      debt({ id: 'today too', paymentDay: 15 }),
    ]

    const sorted = sortByNextPayment(debts, '2026-12-15')

    expect(sorted.map((item) => [item.debt.id, item.nextPayment])).toStrictEqual([
      ['today', '2026-12-15'],
      ['today too', '2026-12-15'],
      ['december', '2026-12-25'],
      ['january', '2027-01-10'],
      ['ended', null],
    ])
  })
})
