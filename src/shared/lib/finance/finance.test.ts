import { describe, expect, test } from 'vitest'

import {
  annuityPayment,
  annuityPrincipal,
  annuityRate,
  annuitySchedule,
  compoundGrowth,
  differentiatedSchedule,
  emergencyFundMonths,
  exceedsDstiLimit,
  extraPaymentSavings,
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

  // В калькуляторе срок не меньше года, но и без срока ответ есть: только начальная точка.
  test('has only the starting point for a term of zero years', () => {
    expect(compoundGrowth({ annualRate: 12, initial: 1000, monthly: 100, years: 0 })).toStrictEqual([
      { balance: 1000, contributed: 1000, year: 0 },
    ])
  })
})

describe('loans', () => {
  test('annuity payment: 1 000 000 at 12% for 12 months ≈ 88 848.79', () => {
    expect(annuityPayment(1_000_000, 12, 12)).toBeCloseTo(88_848.79, 2)
  })

  test('zero-rate annuity splits the amount evenly', () => {
    expect(annuityPayment(1200, 0, 12)).toBe(100)
  })

  test('annuity schedule has equal payments', () => {
    const { overpayment, payments } = annuitySchedule(1_000_000, 12, 12)

    expect(payments[0]?.payment).toBeCloseTo(payments[5]?.payment ?? 0, 1)
    expect(overpayment).toBeCloseTo(66_185.46, 5)
  })

  // Без срока или суммы платить нечего: платёж не становится отрицательным.
  test.for([
    { amount: 1_000_000, months: -3, name: 'a negative term' },
    { amount: 1_000_000, months: 0, name: 'a term of zero months' },
    { amount: 0, months: 12, name: 'no amount' },
  ])('$name gives no annuity payment', ({ amount, months }) => {
    expect(annuityPayment(amount, 12, months)).toBe(0)
  })

  // За краем полей (сумма из 13 цифр под 100% на 30 лет) платёж остаётся конечным и чуть больше процентов
  // за месяц (83 333 333 333,33).
  test('annuity payment at the edge: 1 000 000 000 000 at 100% for 360 months ≈ 83 333 333 333.36', () => {
    expect(annuityPayment(1e12, 100, 360)).toBeCloseTo(83_333_333_333.36, 2)
  })

  test('differentiated payments decrease and cost less than annuity', () => {
    const diff = differentiatedSchedule(1_000_000, 12, 12)
    const annuity = annuitySchedule(1_000_000, 12, 12)

    expect(diff.payments[0]?.payment).toBeGreaterThan(diff.payments.at(-1)?.payment ?? Infinity)
    expect(diff.overpayment).toBe(65_000)
    expect(diff.overpayment).toBeLessThan(annuity.overpayment)
  })

  test('zero-rate differentiated loan costs nothing extra', () => {
    const { overpayment, payments } = differentiatedSchedule(1200, 0, 12)

    expect(payments.every((p) => p.payment === 100)).toBe(true)
    expect(overpayment).toBe(0)
  })

  // Сумма не делится на срок, и платежи графика округлены до тийинов. Итог по округлённым платежам разошёлся бы
  // с суммой кредита: на 222 месяца вышла бы переплата в 1 сум, на 240 — недостача.
  test.for([
    ['annuity', annuitySchedule],
    ['differentiated', differentiatedSchedule],
  ] as const)('a zero-rate %s loan with rounded payments costs nothing extra', ([, schedule]) => {
    expect(schedule(1_000_000, 0, 3)).toMatchObject({ overpayment: 0, totalPaid: 1_000_000 })
    expect(schedule(50_000_000, 0, 222)).toMatchObject({ overpayment: 0, totalPaid: 50_000_000 })
    expect(schedule(50_000_000, 0, 240)).toMatchObject({ overpayment: 0, totalPaid: 50_000_000 })
  })

  // Единственный платёж возвращает весь кредит и проценты за месяц.
  test.for([
    ['annuity', annuitySchedule],
    ['differentiated', differentiatedSchedule],
  ] as const)('a one-month %s loan is repaid by a single payment', ([, schedule]) => {
    expect(schedule(1_000_000, 12, 1)).toStrictEqual({
      overpayment: 10_000,
      payments: [{ interest: 10_000, payment: 1_010_000 }],
      totalPaid: 1_010_000,
    })
  })

  // Без срока платежей нет: переплата не должна выйти отрицательной.
  test.for([
    ['annuity', annuitySchedule],
    ['differentiated', differentiatedSchedule],
  ] as const)('a term of zero months gives an empty %s schedule', ([, schedule]) => {
    expect(schedule(1_000_000, 12, 0)).toStrictEqual({ overpayment: 0, payments: [], totalPaid: 0 })
  })
})

describe('annuityRate', () => {
  test('finds the rate of a known annuity payment: 88 848.79 for 1 000 000 over 12 months is 12%', () => {
    expect(annuityRate(1_000_000, 88_848.79, 12)).toBeCloseTo(12, 4)
  })

  // За один месяц платёж равен сумме с процентами за месяц: 10% в месяц — 120% годовых.
  test('finds the rate of a one-month installment', () => {
    expect(annuityRate(1_000_000, 1_100_000, 1)).toBeCloseTo(120, 6)
  })

  // Наценка 2,6 млн при цене 1 млн.
  test('finds a rate above 100% when the markup exceeds the price', () => {
    expect(annuityRate(1_000_000, 300_000, 12)).toBeCloseTo(342.28, 2)
  })

  // Наценка в один сум на всю рассрочку: ставка почти нулевая, но она есть и возвращает тот же платёж.
  test('finds the rate of a markup of one sum', () => {
    const rate = annuityRate(1_199_999, 100_000, 12) ?? Number.NaN

    expect(rate).toBeGreaterThan(0)
    expect(annuityPayment(1_199_999, rate, 12)).toBeCloseTo(100_000, 6)
  })

  // Сумма в рассрочку не больше цены, или платежей нет: платы за деньги нет. Отрицательные срок и цена, как
  // и нулевые, ставки не дают.
  test.for([
    { amount: 1_200_000, months: 12, payment: 100_000 },
    { amount: 1_200_000, months: 12, payment: 90_000 },
    { amount: 1_200_000, months: 1, payment: 1_200_000 },
    { amount: 1_200_000, months: 0, payment: 100_000 },
    { amount: 1_200_000, months: -12, payment: 100_000 },
    { amount: 0, months: 12, payment: 100_000 },
    { amount: -1_200_000, months: 12, payment: 100_000 },
  ])('has no rate for $payment × $months against $amount', ({ amount, months, payment }) => {
    expect(annuityRate(amount, payment, months)).toBeNull()
  })

  test.for([
    { amount: 6_000_000, months: 12, payment: 650_000 },
    { amount: 1_000_000, months: 1, payment: 1_100_000 },
    { amount: 1_000_000, months: 12, payment: 300_000 },
    { amount: 50_000_000, months: 240, payment: 1_010_000 },
    { amount: 100_000, months: 36, payment: 100_000_000 },
    { amount: 1_000_000, months: 12, payment: 83_334 },
  ])('gives back the payment $payment through annuityPayment', ({ amount, months, payment }) => {
    const rate = annuityRate(amount, payment, months) ?? Number.NaN

    expect(Math.abs(annuityPayment(amount, rate, months) - payment)).toBeLessThan(1)
  })
})

describe('annuityPrincipal', () => {
  test('is the present value of the payments: 12 of 1 000 000 at 24% are worth 10 575 341', () => {
    expect(annuityPrincipal(1_000_000, 24, 12)).toBeCloseTo(10_575_341.22, 2)
  })

  test('gives back the payment through annuityPayment', () => {
    expect(annuityPayment(annuityPrincipal(650_000, 35.1, 18), 35.1, 18)).toBeCloseTo(650_000, 4)
  })

  test('without interest equals the sum of the payments', () => {
    expect(annuityPrincipal(100, 0, 12)).toBe(1200)
  })

  test('is zero without payments', () => {
    expect(annuityPrincipal(1_000_000, 24, 0)).toBe(0)
  })
})

describe('extraPaymentSavings', () => {
  const loan = { annualRate: 24, extra: 500_000, months: 12, payment: 1_000_000 }

  test('500 000 on top of 12 payments of 1 000 000 at 24% saves 483 756', () => {
    expect(extraPaymentSavings(loan)).toBeCloseTo(483_755.83, 2)
  })

  // Долг закрывает первый же платёж: проценты — только за один месяц.
  test('an extra above the principal closes the loan with the first payment', () => {
    expect(extraPaymentSavings({ ...loan, extra: 20_000_000 })).toBeCloseTo(1_213_151.95, 2)
    expect(extraPaymentSavings({ ...loan, extra: 1_000_000_000 })).toBeCloseTo(1_213_151.95, 2)
  })

  // Экономить не на чем: погрешность вычислений не должна показаться экономией.
  test.for([
    { input: { annualRate: 0 }, name: 'without interest' },
    { input: { months: 1 }, name: 'on the last payment' },
    { input: { months: 0 }, name: 'without payments' },
    { input: { extra: 0 }, name: 'without an extra payment' },
  ])('saves nothing $name', ({ input }) => {
    expect(extraPaymentSavings({ ...loan, ...input })).toBeCloseTo(0, 4)
  })
})

// Доля сравнивается такой, какой её видно: 50,4 % на экране — 50 %, это ещё норма, а 50,5 % — уже 51 %.
test.for([
  { expected: false, share: 0.5 },
  { expected: false, share: 0.504 },
  { expected: false, share: 0.504_999_9 },
  { expected: true, share: 0.505 },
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

  // Без инфляции или без срока деньги стоят столько же.
  test('keeps the amount without inflation or time', () => {
    expect(realValue(1000, 0, 5)).toBe(1000)
    expect(realValue(1000, 10, 0)).toBe(1000)
  })
})
