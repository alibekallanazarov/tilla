import { describe, expect, test } from 'vitest'

import type { Transaction } from '~/entities/transaction'

import { hasPaymentThisMonth, isPaymentRecorded } from './payment'

const PAYMENT: Transaction = {
  amount: 1_000_000,
  categoryId: 'loan',
  date: '2026-12-05',
  debtId: 'debt',
  id: 'payment',
  note: 'Банк',
  type: 'expense',
}

describe('hasPaymentThisMonth', () => {
  test.for([
    { endMonth: '2027-01', expected: true, name: 'before the last month' },
    { endMonth: '2026-12', expected: true, name: 'until the end of the last month' },
    { endMonth: '2026-11', expected: false, name: 'after the last month' },
  ])('$expected $name', ({ endMonth, expected }) => {
    expect(hasPaymentThisMonth({ endMonth }, '2026-12-31')).toBe(expected)
  })

  test.for([
    { expected: false, name: 'before the first month', today: '2026-12-31' },
    { expected: true, name: 'from the first month', today: '2027-01-01' },
  ])('$expected $name', ({ expected, today }) => {
    expect(hasPaymentThisMonth({ endMonth: '2027-12', startMonth: '2027-01' }, today)).toBe(expected)
  })
})

describe('isPaymentRecorded', () => {
  test.for([
    { change: {}, expected: true, name: 'an expense of this month' },
    { change: { categoryId: 'rent' }, expected: true, name: 'an expense moved to another category' },
    { change: { categoryId: 'salary', type: 'income' }, expected: false, name: 'an operation turned into income' },
    { change: { date: '2026-11-30' }, expected: false, name: 'a payment of the previous month' },
    { change: { date: '2025-12-05' }, expected: false, name: 'a payment of the same month a year ago' },
    { change: { debtId: 'other' }, expected: false, name: 'a payment of another debt' },
    { change: { debtId: undefined }, expected: false, name: 'an operation without a debt' },
  ] as const)('$expected for $name', ({ change, expected }) => {
    expect(isPaymentRecorded([{ ...PAYMENT, ...change }], 'debt', '2026-12-31')).toBe(expected)
  })

  test('false without operations', () => {
    expect(isPaymentRecorded([], 'debt', '2026-12-31')).toBe(false)
  })
})
