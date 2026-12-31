import { beforeEach, describe, expect, test, vi } from 'vitest'

import { debtFormSchema, PAYMENTS_STARTED } from './schema'

const valid = {
  endMonth: '2027-12',
  lender: ' Bank ',
  payment: '1 100 000',
  paymentDay: '31',
  rate: '24,5',
  startMonth: PAYMENTS_STARTED,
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

  // Первый платёж в месяце последнего — единственный.
  test.for(['2027-01', '2027-12'])('keeps the first month %s', (startMonth) => {
    expect(debtFormSchema.parse({ ...valid, startMonth })).toMatchObject({ startMonth })
  })

  // Месяц первого платежа наступил, пока форма была открыта (поле уже показывает «Платежи уже идут»): платежи
  // идут, и месяц не сохраняется, как у долга без него.
  test.for(['2026-11', '2026-12'])('does not keep the first month %s, which has come', (startMonth) => {
    expect(debtFormSchema.parse({ ...valid, startMonth })).not.toHaveProperty('startMonth')
  })

  // Долг с таким месяцем первого платежа стор отбросил бы при следующем чтении.
  test.for(['', '2027-00', '2027-1', '2027-13'])('rejects the first month "%s" as not chosen', (startMonth) => {
    const result = debtFormSchema.safeParse({ ...valid, startMonth })

    expect(result.error?.issues.map((issue) => issue.message)).toStrictEqual(['validation.deadlineMissing'])
    expect(result.error?.issues[0]?.path).toStrictEqual(['startMonth'])
  })

  // Сравнение месяцев не ждёт, пока заполнят остальные поля.
  test.for([
    { expected: ['validation.startMonth'], name: 'alone', payment: valid.payment },
    { expected: ['validation.amount', 'validation.startMonth'], name: 'with a missing payment', payment: '' },
  ])('rejects a first month later than the last one $name', ({ expected, payment }) => {
    const result = debtFormSchema.safeParse({ ...valid, payment, startMonth: '2028-01' })

    expect(result.error?.issues.map((issue) => issue.message)).toStrictEqual(expected)
    expect(result.error?.issues.at(-1)?.path).toStrictEqual(['startMonth'])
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

  test.for(['100,1', '-1', 'abc', '1000', '1000,5'])('asks for a rate from 0 to 100, not "%s"', (rate) => {
    const result = debtFormSchema.safeParse({ ...valid, rate })

    expect(result.error?.issues.map((issue) => issue.message)).toStrictEqual(['validation.rate'])
  })

  // Ставка из договора бывает с сотыми: «от 0 до 100» не сказало бы, что исправить.
  test.for(['1,25', '26.75', '7,'])('asks for one digit after the decimal point, not "%s"', (rate) => {
    const result = debtFormSchema.safeParse({ ...valid, rate })

    expect(result.error?.issues.map((issue) => issue.message)).toStrictEqual(['validation.rateDecimals'])
  })

  // Остаток за все платежи до самого позднего месяца формы должен поместиться в 12 цифр.
  test('accepts a payment below a billion and rejects a billion', () => {
    expect(debtFormSchema.safeParse({ ...valid, payment: '999 999 999' }).success).toBe(true)

    const result = debtFormSchema.safeParse({ ...valid, payment: '1 000 000 000' })

    expect(result.error?.issues.map((issue) => issue.message)).toStrictEqual(['validation.paymentMax'])
  })

  // Последний платёж может быть в этом месяце: долг гасится сейчас.
  test('accepts the current month and rejects an earlier one', () => {
    expect(debtFormSchema.safeParse({ ...valid, endMonth: '2026-12' }).success).toBe(true)

    // Первый месяц заполнен верно: ошибка одна, у последнего.
    const result = debtFormSchema.safeParse({ ...valid, endMonth: '2026-11', startMonth: '2027-01' })

    expect(result.error?.issues.map((issue) => issue.message)).toStrictEqual(['validation.endMonth'])
  })

  test('asks for every missing field with i18n keys', () => {
    const result = debtFormSchema.safeParse({
      ...valid,
      endMonth: '',
      lender: ' ',
      payment: '',
      paymentDay: '',
      // Пока последнего месяца нет, сравнивать первый не с чем.
      startMonth: '2027-01',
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
