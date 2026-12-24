import { describe, expect, test, vi } from 'vitest'

import {
  dateInMonth,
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

  // Без года «28 дек.» через год читалось бы как дата этого месяца.
  test.for([
    { expected: { ru: '28 дек.', uz: '28-dekabr' }, isoDate: '2026-12-28' },
    { expected: { ru: '28 дек. 2027', uz: '2027-yil 28-dekabr' }, isoDate: '2027-12-28' },
  ])('formats $isoDate with the year only when it is not the current one', ({ expected, isoDate }) => {
    expect(formatDay(isoDate, 'ru', '2026-12-24')).toBe(expected.ru)
    expect(formatDay(isoDate, 'uz', '2026-12-24')).toBe(expected.uz)
  })

  // День больше длины месяца — последний день месяца.
  test.for([
    { day: 5, expected: '2026-12-05', month: '2026-12' },
    { day: 31, expected: '2027-02-28', month: '2027-02' },
    { day: 30, expected: '2028-02-29', month: '2028-02' },
    { day: 31, expected: '2027-04-30', month: '2027-04' },
  ])('puts day $day of $month on $expected', ({ day, expected, month }) => {
    expect(dateInMonth(month, day)).toBe(expected)
  })

  test('finds the last day of a month, also in a leap year', () => {
    expect(monthEnd('2026-11')).toBe('2026-11-30')
    expect(monthEnd('2028-02')).toBe('2028-02-29')
  })

  // В Ташкенте (UTC+5) после полуночи по UTC ещё вчерашний день: дата в UTC записала бы расход на вчера.
  test('uses the local date', () => {
    vi.stubEnv('TZ', 'Asia/Tashkent')

    expect(todayIso(new Date('2026-12-05T19:30:00Z'))).toBe('2026-12-06')
    expect(todayIso(new Date('2026-12-06T18:59:00Z'))).toBe('2026-12-06')
  })
})
