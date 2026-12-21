import { beforeEach, describe, expect, test, vi } from 'vitest'

import { debtFormSchema } from './schema'

const valid = {
  endMonth: '2027-12',
  lender: ' Bank ',
  payment: '1 100 000',
  paymentDay: '31',
  rate: '24,5',
  type: 'credit',
} as const

describe('debtFormSchema', () => {
  beforeEach(() => {
    vi.setSystemTime(new Date(2026, 11, 7, 12))
  })

  test('parses amounts, the day and the rate and trims the lender', () => {
    expect(debtFormSchema.parse(valid)).toStrictEqual({
      endMonth: '2027-12',
      lender: 'Bank',
      payment: 1_100_000,
      paymentDay: 31,
      rate: 24.5,
      type: 'credit',
    })
  })

  // Беспроцентная рассрочка: ставку можно не вводить.
  test.for([
    { expected: 0, rate: '' },
    { expected: 0, rate: '0' },
    { expected: 17.5, rate: '17.5' },
    { expected: 100, rate: '100' },
  ])('accepts the rate "$rate"', ({ expected, rate }) => {
    expect(debtFormSchema.parse({ ...valid, rate }).rate).toBe(expected)
  })

  test.for(['100,1', '-1', '1,25', 'abc', '1000'])('asks for a rate from 0 to 100, not "%s"', (rate) => {
    const result = debtFormSchema.safeParse({ ...valid, rate })

    expect(result.error?.issues.map((issue) => issue.message)).toStrictEqual(['validation.rate'])
  })

  // Остаток за 30 лет платежей должен поместиться в 12 цифр.
  test('accepts a payment below a billion and rejects a billion', () => {
    expect(debtFormSchema.safeParse({ ...valid, payment: '999 999 999' }).success).toBe(true)

    const result = debtFormSchema.safeParse({ ...valid, payment: '1 000 000 000' })

    expect(result.error?.issues.map((issue) => issue.message)).toStrictEqual(['validation.paymentMax'])
  })

  // Последний платёж может быть в этом месяце: долг гасится сейчас.
  test('accepts the current month and rejects an earlier one', () => {
    expect(debtFormSchema.safeParse({ ...valid, endMonth: '2026-12' }).success).toBe(true)

    const result = debtFormSchema.safeParse({ ...valid, endMonth: '2026-11' })

    expect(result.error?.issues.map((issue) => issue.message)).toStrictEqual(['validation.endMonth'])
  })

  test('asks for every missing field with i18n keys', () => {
    const result = debtFormSchema.safeParse({
      ...valid,
      endMonth: '',
      lender: ' ',
      payment: '',
      paymentDay: '',
    })

    expect(result.error?.issues.map((issue) => issue.message).toSorted()).toStrictEqual([
      'validation.amount',
      'validation.deadlineMissing',
      'validation.lenderMissing',
      'validation.paymentDayMissing',
    ])
  })

  test('rejects a value that is not an object without throwing', () => {
    expect(debtFormSchema.safeParse(null).success).toBe(false)
  })
})
