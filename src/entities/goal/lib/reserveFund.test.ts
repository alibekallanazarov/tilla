import { describe, expect, test } from 'vitest'

import { reserveFundMonths } from './reserveFund'

describe('reserveFundMonths', () => {
  test('sums only emergency fund goals', () => {
    const goals = [
      { icon: 'reserve', saved: 1_000_000 },
      { icon: 'car', saved: 50_000_000 },
      { icon: 'reserve', saved: 3_000_000 },
    ] as const

    expect(reserveFundMonths(goals, 1_000_000)).toBe(4)
  })

  // 2,96 месяца видно на экране как «3».
  test('rounds months to tenths as shown', () => {
    expect(reserveFundMonths([{ icon: 'reserve', saved: 2_960_000 }], 1_000_000)).toBe(3)
  })

  test('is unknown while there are savings but no expenses', () => {
    expect(reserveFundMonths([{ icon: 'reserve', saved: 500_000 }], 0)).toBeNull()
  })

  test('is zero without an emergency fund', () => {
    expect(reserveFundMonths([], 1_000_000)).toBe(0)
  })
})
