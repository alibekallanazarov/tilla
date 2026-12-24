import { useMemo } from 'react'

import { useTranslation } from 'react-i18next'

import { formatDay, formatMonth } from '~/shared/lib/date'
import { createNumberFormatters, type NumberFormatters } from '~/shared/lib/format'

import { toLocale, type Locale } from './locales'

// Срок до двух лет называется месяцами, дальше — годами с остатком.
const DURATION_YEARS_FROM_MONTHS = 24
const MONTHS_IN_YEAR = 12

export interface Formatters extends NumberFormatters {
  // С `today` дата другого года получает год.
  day: (isoDate: string, today?: string) => string
  // Срок в месяцах словами: «6 месяцев», «9 лет 11 месяцев».
  duration: (months: number) => string
  month: (monthKey: string) => string
}

// Форматтеры под текущий язык i18next.
export function useFormatters(): Formatters & { locale: Locale } {
  const { i18n, t } = useTranslation()
  const locale = toLocale(i18n.resolvedLanguage)

  return useMemo(
    () => ({
      locale,
      ...createNumberFormatters(locale, {
        currency: t('common.currency'),
        units: {
          billion: t('common.units.billion'),
          million: t('common.units.million'),
          thousand: t('common.units.thousand'),
        },
      }),
      day: (isoDate, today) => formatDay(isoDate, locale, today),
      duration: (months) => {
        const rest = months % MONTHS_IN_YEAR

        if (months < DURATION_YEARS_FROM_MONTHS) {
          return t('common.months', { count: months })
        }

        const years = t('common.years', { count: Math.floor(months / MONTHS_IN_YEAR) })

        return rest ? `${years} ${t('common.months', { count: rest })}` : years
      },
      month: (monthKey) => formatMonth(monthKey, locale),
    }),
    [locale, t],
  )
}
