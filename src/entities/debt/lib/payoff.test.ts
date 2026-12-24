import { describe, expect, test } from 'vitest'

import type { Debt } from '../model/types'
import { advisePayoff } from './payoff'

const TODAY = '2026-12-15'
const EXTRA = 500_000

// Платёж этого месяца уже прошёл: впереди 12 платежей, с января по декабрь 2027.
function debt(input: Partial<Debt> = {}): Debt {
  return {
    endMonth: '2027-12',
    id: 'a',
    lender: 'Bank',
    payment: 1_000_000,
    paymentDay: 10,
    rate: 24,
    type: 'credit',
    ...input,
  }
}

const firstDebtId = (debts: readonly Debt[]) => advisePayoff(debts, EXTRA, TODAY)?.debt.id

describe('advisePayoff', () => {
  test('names the debt with the highest rate and what paying more saves on it', () => {
    const advice = advisePayoff([debt({ id: 'low', rate: 20 }), debt({ id: 'high' })], EXTRA, TODAY)

    expect(advice?.debt.id).toBe('high')
    expect(advice?.savings).toBeCloseTo(483_755.83, 2)
  })

  // Основной долг меньше у долга с меньшим платежом или с меньшим числом платежей.
  test.for([
    { name: 'smaller payment', small: { payment: 900_000 } },
    { name: 'shorter term', small: { endMonth: '2027-11' } },
  ])('puts the smaller principal first at equal rates ($name)', ({ small }) => {
    const debts = [debt({ id: 'large' }), debt({ id: 'small', ...small })]

    expect(firstDebtId(debts)).toBe('small')
    expect(firstDebtId(debts.toReversed())).toBe('small')
  })

  // Самая высокая ставка — у долга, который первым не бывает.
  test.for([
    { name: 'an installment', top: { type: 'installment' } },
    { name: 'a personal debt', top: { type: 'personal' } },
    { name: 'a debt with one payment left', top: { endMonth: '2027-01' } },
    { name: 'an ended debt', top: { endMonth: '2026-11' } },
    { name: 'a debt whose payments start after the next month', top: { startMonth: '2027-02' } },
  ] as const)('skips $name with the highest rate', ({ top }) => {
    const debts = [debt({ id: 'top', rate: 60, ...top }), debt({ id: 'loan' }), debt({ id: 'other', rate: 0 })]

    expect(firstDebtId(debts)).toBe('loan')
  })

  // Платежи по ним идут, поэтому выбирать есть из чего.
  test.for([
    { name: 'an installment', other: { type: 'installment' } },
    { name: 'a personal debt', other: { type: 'personal' } },
    { name: 'an interest-free debt', other: { rate: 0 } },
    { name: 'a debt with one payment left', other: { endMonth: '2027-01' } },
    { name: 'a debt whose payments start later', other: { startMonth: '2027-02' } },
  ] as const)('counts $name as the second debt', ({ other }) => {
    expect(firstDebtId([debt({ id: 'other', ...other }), debt({ id: 'microloan', type: 'microloan' })])).toBe(
      'microloan',
    )
  })

  // Обычный новый кредит: первый платёж в следующем месяце.
  test('includes a debt whose payments start next month', () => {
    const debts = [debt({ id: 'new', rate: 60, startMonth: '2027-01' }), debt({ id: 'loan' })]

    expect(firstDebtId(debts)).toBe('new')
  })

  test('includes a debt with two payments left', () => {
    const debts = [debt({ endMonth: '2027-02' }), debt({ id: 'b', rate: 0 })]

    expect(advisePayoff(debts, EXTRA, TODAY)?.savings).toBeCloseTo(10_000, 2)
  })

  test.for([
    { debts: [], name: 'without debts' },
    { debts: [debt()], name: 'with one debt' },
    { debts: [debt(), debt({ endMonth: '2026-11', id: 'b' })], name: 'when the second debt has ended' },
    { debts: [debt({ rate: 0 }), debt({ id: 'b', rate: 0 })], name: 'when no debt has interest' },
    {
      debts: [debt({ endMonth: '2027-01' }), debt({ endMonth: '2027-01', id: 'b' })],
      name: 'when every debt has one payment left',
    },
    {
      debts: [debt({ startMonth: '2027-02' }), debt({ id: 'b', startMonth: '2027-02' })],
      name: 'when the payments of every debt start after the next month',
    },
    {
      debts: [debt({ type: 'installment' }), debt({ id: 'b', type: 'personal' })],
      name: 'when early payoff saves on no debt',
    },
  ])('gives no advice $name', ({ debts }) => {
    expect(advisePayoff(debts, EXTRA, TODAY)).toBeNull()
  })
})
