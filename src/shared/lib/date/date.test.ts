import { describe, expect, test } from 'vitest'

import {
  formatDay,
  formatMonth,
  formatMonthName,
  monthEnd,
  monthsBetween,
  shiftDay,
  shiftMonth,
  todayIso,
} from './date'

describe('date helpers', () => {
  test('shifts days across months and years', () => {
    expect(shiftDay('2026-01-01', -1)).toBe('2025-12-31')
    expect(shiftDay('2026-02-28', 1)).toBe('2026-03-01')
  })

  test('shifts months across years and counts calendar months', () => {
    expect(shiftMonth('2026-01', -1)).toBe('2025-12')
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
    expect(monthsBetween('2026-12', '2027-06')).toBe(6)
    expect(monthsBetween('2027-06', '2026-12')).toBe(0)
  })

  test('formats months and days in both languages', () => {
    expect(formatMonth('2026-12', 'uz')).toBe('Dekabr 2026')
    expect(formatMonth('2026-12', 'ru')).toBe('Декабрь 2026')
    expect(formatDay('2026-12-05', 'uz')).toBe('5-dekabr')
    expect(formatDay('2026-12-05', 'ru')).toBe('5 дек.')
    expect(formatMonthName(12, 'uz')).toBe('Dekabr')
    expect(formatMonthName(1, 'ru')).toBe('Январь')
  })

  test('finds the last day of a month, also in a leap year', () => {
    expect(monthEnd('2026-11')).toBe('2026-11-30')
    expect(monthEnd('2028-02')).toBe('2028-02-29')
  })

  test('uses the local date', () => {
    expect(todayIso(new Date(2026, 11, 6, 23, 59))).toBe('2026-12-06')
  })
})
