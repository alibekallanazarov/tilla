import { describe, expect, test } from 'vitest'

import {
  annuityPayment,
  annuitySchedule,
  compoundGrowth,
  differentiatedSchedule,
  emergencyFundMonths,
  exceedsDstiLimit,
  realValue,
  requiredMonthlySaving,
  ruleOf72,
} from './finance'

describe('compoundGrowth', () => {
  test('without interest equals the sum of contributions', () => {
    const points = compoundGrowth({ annualRate: 0, initial: 1000, monthly: 100, years: 2 })

    expect(points).toHaveLength(3)
    expect(points.at(-1)).toEqual({ balance: 3400, contributed: 3400, year: 2 })
  })

  test('compounds monthly: 100 000 at 12% for 1 year ≈ 112 682.50', () => {
    const points = compoundGrowth({ annualRate: 12, initial: 100_000, monthly: 0, years: 1 })

    expect(points.at(-1)?.balance).toBeCloseTo(112_682.5, 1)
  })

  test('matches the closed-form future value of an annuity', () => {
    const rate = 0.01
    const months = 120
    const expected = 5000 * (((1 + rate) ** months - 1) / rate)

    const points = compoundGrowth({ annualRate: 12, initial: 0, monthly: 5000, years: 10 })

    expect(points.at(-1)?.balance).toBeCloseTo(expected, 0)
  })
})

describe('loans', () => {
  test('annuity payment: 1 000 000 at 12% for 12 months ≈ 88 848.79', () => {
    expect(annuityPayment(1_000_000, 12, 12)).toBeCloseTo(88_848.79, 2)
  })

  test('zero-rate annuity splits the amount evenly', () => {
    expect(annuityPayment(1200, 0, 12)).toBe(100)
  })

  test('annuity schedule fully repays the loan with equal payments', () => {
    const { overpayment, payments } = annuitySchedule(1_000_000, 12, 12)

    expect(payments.at(-1)?.remaining).toBe(0)
    expect(payments[0]?.payment).toBeCloseTo(payments[5]?.payment ?? 0, 1)
    expect(overpayment).toBeCloseTo(66_185.46, 0)
  })

  test('a term of zero months gives no annuity payment', () => {
    expect(annuityPayment(1_000_000, 12, 0)).toBe(0)
  })

  test('differentiated payments decrease and cost less than annuity', () => {
    const diff = differentiatedSchedule(1_000_000, 12, 12)
    const annuity = annuitySchedule(1_000_000, 12, 12)

    expect(diff.payments[0]?.payment).toBeGreaterThan(diff.payments.at(-1)?.payment ?? Infinity)
    expect(diff.payments.at(-1)?.remaining).toBe(0)
    expect(diff.overpayment).toBeCloseTo(65_000, 0)
    expect(diff.overpayment).toBeLessThan(annuity.overpayment)
  })

  test('zero-rate differentiated loan costs nothing extra', () => {
    const { overpayment, payments } = differentiatedSchedule(1200, 0, 12)

    expect(payments.every((p) => p.payment === 100)).toBe(true)
    expect(overpayment).toBe(0)
  })

  // Сумма не делится на срок: платежи округлены до тийинов, и без защиты переплата вышла бы −0,01.
  test.for([
    ['annuity', annuitySchedule],
    ['differentiated', differentiatedSchedule],
  ] as const)('a zero-rate %s loan with rounded payments costs nothing extra', ([, schedule]) => {
    expect(schedule(1_000_000, 0, 3).overpayment).toBe(0)
  })

  // Без срока платежей нет: переплата не должна выйти отрицательной.
  test.for([
    ['annuity', annuitySchedule],
    ['differentiated', differentiatedSchedule],
  ] as const)('a term of zero months gives an empty %s schedule', ([, schedule]) => {
    expect(schedule(1_000_000, 12, 0)).toStrictEqual({ overpayment: 0, payments: [], totalPaid: 0 })
  })
})

// Доля сравнивается такой, какой её видно: 50,4 % на экране — 50 %, это ещё норма.
test.for([
  { expected: false, share: 0.5 },
  { expected: false, share: 0.504 },
  { expected: true, share: 0.506 },
  { expected: true, share: 0.51 },
])('tells whether the share $share exceeds the DSTI limit', ({ expected, share }) => {
  expect(exceedsDstiLimit(share)).toBe(expected)
})

describe('requiredMonthlySaving', () => {
  test('without interest divides the gap by months', () => {
    expect(requiredMonthlySaving(120_000, 20_000, 10)).toBe(10_000)
  })

  test('is zero when the goal is already reached', () => {
    expect(requiredMonthlySaving(100, 150, 5)).toBe(0)
  })

  test('asks for the whole gap at once when no months are left', () => {
    expect(requiredMonthlySaving(120_000, 20_000, 0)).toBe(100_000)
  })
})

describe('budget helpers', () => {
  test('computes emergency fund coverage', () => {
    expect(emergencyFundMonths(150_000, 50_000)).toBe(3)
    expect(emergencyFundMonths(0, 0)).toBe(0)
  })

  // Без расходов не с чем сравнить накопления: «бесконечная» подушка выглядела бы как достаточная.
  test('cannot count months of savings without expenses', () => {
    expect(emergencyFundMonths(100_000, 0)).toBeNull()
  })

  test.for([
    { expected: 9, rate: 8 },
    { expected: Infinity, rate: 0 },
    { expected: Infinity, rate: -5 },
  ])('estimates doubling time at $rate% as $expected years', ({ expected, rate }) => {
    expect(ruleOf72(rate)).toBe(expected)
  })

  test('inflation lowers the real value', () => {
    expect(realValue(110, 10, 1)).toBeCloseTo(100)
  })
})
