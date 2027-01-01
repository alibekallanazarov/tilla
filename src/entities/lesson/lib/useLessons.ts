import { useMemo } from 'react'

import { useTranslation } from 'react-i18next'

import { toLocale, type Locale } from '~/shared/config'

import { lessonsRu } from '../content/ru'
import { lessonsUz } from '../content/uz'
import { LESSON_META } from '../model/meta'
import type { Lesson, LessonContent } from '../model/types'

const CONTENT = { ru: lessonsRu, uz: lessonsUz } as const

// Пробел в числе, набранном вручную: после цифры — между разрядами, перед знаком процента («50 %»), сокращением
// и валютой, после сокращения — перед валютой («200 млн сумов»). Слова те же, что у форматтеров приложения
// (common.units и common.currency в словарях), с любым окончанием: «soʻmga», «сумов».
const NUMBER_SPACES = [
  /(\d) (?=%|\d{3}(?!\d)|ming|mln|mlrd|soʻm|trln|млн|млрд|сум|трлн|тыс\.)/gu,
  /(ming|mln|mlrd|trln|млн|млрд|трлн|тыс\.) (?=soʻm|сум)/gu,
]
const NBSP = '\u00a0'

// Уроки в порядке показа вместе с текстами на нужном языке.
export function getLessons(locale: Locale): Lesson[] {
  return LESSON_META.map((meta) => ({ ...meta, ...withUnbrokenNumbers(CONTENT[locale][meta.id]) }))
}

// Уроки на текущем языке интерфейса.
export function useLessons(): Lesson[] {
  const { i18n } = useTranslation()
  const locale = toLocale(i18n.resolvedLanguage)

  return useMemo(() => getLessons(locale), [locale])
}

// Число в тексте урока не разрывается по строкам, как и сумма из форматтеров (shared/lib/format): иначе на экране
// «600» осталось бы в конце строки, а «000 сумов» ушло бы на следующую.
function keepNumbersTogether(text: string): string {
  return NUMBER_SPACES.reduce((result, space) => result.replaceAll(space, `$1${NBSP}`), text)
}

function withUnbrokenNumbers({ keyTakeaway, quiz, sections, title }: LessonContent): LessonContent {
  return {
    keyTakeaway: keepNumbersTogether(keyTakeaway),
    quiz: quiz.map(({ correctIndex, explanation, options, question }) => ({
      correctIndex,
      explanation: keepNumbersTogether(explanation),
      options: options.map(keepNumbersTogether),
      question: keepNumbersTogether(question),
    })),
    sections: sections.map(({ heading, text }) => ({
      heading: keepNumbersTogether(heading),
      text: keepNumbersTogether(text),
    })),
    title: keepNumbersTogether(title),
  }
}
