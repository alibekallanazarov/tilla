import { useMemo } from 'react'

import { useTranslation } from 'react-i18next'

import { toLocale, type Locale } from '~/shared/config'

import { lessonsRu } from '../content/ru'
import { lessonsUz } from '../content/uz'
import { LESSON_META } from '../model/meta'
import type { Lesson } from '../model/types'

const CONTENT = { ru: lessonsRu, uz: lessonsUz } as const

// Уроки в порядке показа вместе с текстами на нужном языке.
export function getLessons(locale: Locale): Lesson[] {
  return LESSON_META.map((meta) => ({ ...meta, ...CONTENT[locale][meta.id] }))
}

// Уроки на текущем языке интерфейса.
export function useLessons(): Lesson[] {
  const { i18n } = useTranslation()
  const locale = toLocale(i18n.resolvedLanguage)

  return useMemo(() => getLessons(locale), [locale])
}
