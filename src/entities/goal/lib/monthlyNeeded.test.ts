import { describe, expect, test } from 'vitest'

import { shiftMonth } from '~/shared/lib/date'

import { goalProgress, monthlyNeeded } from './monthlyNeeded'

describe('monthlyNeeded', () => {
  test('computes months left and monthly contribution', () => {
    expect(monthlyNeeded({ deadline: '2027-10', saved: 200_000, target: 1_200_000 }, '2026-12-06')).toStrictEqual({
      months: 10,
      perMonth: 100_000,
    })
  })

  // Шаг округления не крупнее тысячи и у самой большой суммы цели, которую принимает поле (12 цифр): три значащие
  // цифры дали бы там шаг в сотни миллионов.
  test.for([
    { deadline: '2027-09', expected: 2_067_000, saved: 8_400_000, target: 27_000_000 },
    { deadline: '2027-12', expected: 83_333_334_000, saved: 0, target: 999_999_999_999 },
  ])('rounds the monthly contribution up to a thousand ($target)', ({ deadline, expected, saved, target }) => {
    expect(monthlyNeeded({ deadline, saved, target }, '2026-12-06').perMonth).toBe(expected)
  })

  // До срока один месяц: план — весь остаток, и округление вверх не должно делать его больше остатка
  // (цель 100 500, а «откладывайте 101 000 в месяц»). У суммы из 12 цифр он стал бы числом из 13 цифр.
  test.for([
    { saved: 0, target: 100_500 },
    { saved: 250, target: 100_500 },
    { saved: 0, target: 999_999_999_999 },
  ])('never asks for more than is left to save ($target, saved $saved)', ({ saved, target }) => {
    expect(monthlyNeeded({ deadline: '2027-01', saved, target }, '2026-12-06')).toStrictEqual({
      months: 1,
      perMonth: target - saved,
    })
  })

  // Срок в этом месяце или уже прошёл: откладывать по месяцам некогда, нужен весь остаток сразу.
  test.for([
    { deadline: '2026-12', name: 'this month' },
    { deadline: '2026-03', name: 'a past month' },
  ])('asks for the whole remainder when the deadline is $name', ({ deadline }) => {
    expect(monthlyNeeded({ deadline, saved: 200_000, target: 1_200_000 }, '2026-12-06')).toStrictEqual({
      months: 0,
      perMonth: 1_000_000,
    })
  })

  // Округление до тысяч увеличило бы малое пополнение кратно: 84 → 1 000, 1 001 → 2 000.
  test.for([
    { expected: 84, months: 24, target: 2000 },
    { expected: 1010, months: 12, target: 12_012 },
    { expected: 8340, months: 12, target: 100_000 },
    { expected: 83_400, months: 12, target: 1_000_000 },
  ])('rounds a small contribution up to three significant digits ($target)', ({ expected, months, target }) => {
    const deadline = shiftMonth('2026-12', months)

    expect(monthlyNeeded({ deadline, saved: 0, target }, '2026-12-06')).toStrictEqual({ months, perMonth: expected })
  })

  test('asks for nothing when the goal is reached', () => {
    expect(monthlyNeeded({ deadline: '2027-10', saved: 1_500_000, target: 1_200_000 }, '2026-12-06').perMonth).toBe(0)
  })
})

describe('goalProgress', () => {
  test('is the saved share of the target', () => {
    expect(goalProgress({ saved: 50, target: 200 })).toBe(0.25)
  })

  // 99,6% округлились бы до «100%», хотя копить ещё нужно.
  test('caps progress at 0.99 before the target', () => {
    expect(goalProgress({ saved: 996_000, target: 1_000_000 })).toBeCloseTo(0.99, 10)
  })

  test.for([1_000_000, 1_200_000])('reports a reached goal as 1 (%i saved)', (saved) => {
    expect(goalProgress({ saved, target: 1_000_000 })).toBe(1)
  })

  test('is zero without a target', () => {
    expect(goalProgress({ saved: 100, target: 0 })).toBe(0)
  })
})
