import {
  addDays,
  addMonths,
  differenceInCalendarMonths,
  endOfMonth,
  format,
  getDaysInMonth,
  parseISO,
  setDate,
} from 'date-fns'
import { ru, uz } from 'date-fns/locale'

import type { Locale } from '~/shared/config'

const DATE_FNS_LOCALES = { ru, uz } as const
// Дата YYYY-MM-DD этого дня месяца (YYYY-MM); день больше длины месяца — его последний день (31 → 28 февраля).
export function dateInMonth(monthKey: string, day: number): string {
  const start = monthStart(monthKey)

  return format(setDate(start, Math.min(day, getDaysInMonth(start))), 'yyyy-MM-dd')
}

// "5-dekabr" / "5 дек."
const DAY_PATTERNS: Record<Locale, string> = { ru: 'd MMM', uz: 'd-MMMM' }
// "2027-yil 5-dekabr" / "5 дек. 2027"
const DAY_WITH_YEAR_PATTERNS: Record<Locale, string> = { ru: 'd MMM yyyy', uz: "yyyy-'yil' d-MMMM" }

const capitalize = (text: string): string => text.charAt(0).toLocaleUpperCase() + text.slice(1)
const monthStart = (monthKey: string): Date => parseISO(`${monthKey}-01`)

// С `today` (YYYY-MM-DD) дата другого года получает год: без него «28 дек.» через год читалось бы как дата этого
// месяца.
export function formatDay(isoDate: string, locale: Locale, today = isoDate): string {
  const patterns = isoDate.slice(0, 4) === today.slice(0, 4) ? DAY_PATTERNS : DAY_WITH_YEAR_PATTERNS
  const formatted = format(parseISO(isoDate), patterns[locale], { locale: DATE_FNS_LOCALES[locale] })

  // По узбекской орфографии месяц внутри даты пишется со строчной буквы, а date-fns ставит прописную.
  return locale === 'uz' ? formatted.toLocaleLowerCase('uz') : formatted
}

// "Dekabr 2026" / "Декабрь 2026"
export function formatMonth(monthKey: string, locale: Locale): string {
  return capitalize(format(monthStart(monthKey), 'LLLL yyyy', { locale: DATE_FNS_LOCALES[locale] }))
}

// "Dekabr" / "Декабрь": название месяца по номеру от 1 до 12, для списка месяцев.
export function formatMonthName(month: number, locale: Locale): string {
  return capitalize(format(new Date(2000, month - 1), 'LLLL', { locale: DATE_FNS_LOCALES[locale] }))
}

// Последний день месяца (YYYY-MM) в виде YYYY-MM-DD.
export function monthEnd(monthKey: string): string {
  return format(endOfMonth(monthStart(monthKey)), 'yyyy-MM-dd')
}

// Ключ месяца YYYY-MM с настоящим номером месяца: срок цели, месяц бюджета.
export const MONTH_KEY_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/

export function monthKeyOf(isoDate: string): string {
  return isoDate.slice(0, 7)
}

// Целые календарные месяцы от `fromMonth` до `toMonth` (YYYY-MM), не меньше 0.
export function monthsBetween(fromMonth: string, toMonth: string): number {
  return Math.max(0, differenceInCalendarMonths(monthStart(toMonth), monthStart(fromMonth)))
}

export function shiftDay(isoDate: string, delta: number): string {
  return format(addDays(parseISO(isoDate), delta), 'yyyy-MM-dd')
}

export function shiftMonth(monthKey: string, delta: number): string {
  return format(addMonths(monthStart(monthKey), delta), 'yyyy-MM')
}

// Локальная дата в виде YYYY-MM-DD (не UTC: иначе около полуночи день сдвигается на один).
export function todayIso(date = new Date()): string {
  return format(date, 'yyyy-MM-dd')
}
