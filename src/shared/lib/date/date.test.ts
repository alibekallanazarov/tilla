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
  })

  // Названия месяцев берутся из date-fns: узбекских в данных Intl браузера нет. Список закрепляет их написание
  // при обновлении библиотеки.
  test.for([
    {
      locale: 'ru',
      names: 'Январь, Февраль, Март, Апрель, Май, Июнь, Июль, Август, Сентябрь, Октябрь, Ноябрь, Декабрь',
    },
    { locale: 'uz', names: 'Yanvar, Fevral, Mart, Aprel, May, Iyun, Iyul, Avgust, Sentabr, Oktabr, Noyabr, Dekabr' },
  ] as const)('names every month in $locale', ({ locale, names }) => {
    const months = Array.from({ length: 12 }, (_, index) => formatMonthName(index + 1, locale))

    expect(months.join(', ')).toBe(names)
  })

  // По узбекской орфографии месяц внутри даты пишется со строчной буквы.
  test('writes every Uzbek month in lower case inside a date', () => {
    const days = Array.from({ length: 12 }, (_, index) => formatDay(dateInMonth(shiftMonth('2027-01', index), 5), 'uz'))

    expect(days.join(', ')).toBe(
      '5-yanvar, 5-fevral, 5-mart, 5-aprel, 5-may, 5-iyun, 5-iyul, 5-avgust, 5-sentabr, 5-oktabr, 5-noyabr, 5-dekabr',
    )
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

  // В Нью-Йорке 8 марта 2026 года часы переводят на час вперёд, 1 ноября — назад: эти сутки длятся 23 и 25 часов.
  // Дата меняется в местную полночь, а не через 24 часа после прошлой.
  test.for([
    { expected: '2026-03-08', instant: '2026-03-09T03:59:00Z' },
    { expected: '2026-03-09', instant: '2026-03-09T04:00:00Z' },
    { expected: '2026-11-01', instant: '2026-11-02T04:59:00Z' },
    { expected: '2026-11-02', instant: '2026-11-02T05:00:00Z' },
  ])('uses the local date around a clock change ($instant)', ({ expected, instant }) => {
    vi.stubEnv('TZ', 'America/New_York')

    expect(todayIso(new Date(instant))).toBe(expected)
  })
})
