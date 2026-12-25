import { describe, expect, test } from 'vitest'

import { getLessons } from './useLessons'

// Строки уроков по пути: [['0.sections.1.text', '…'], …].
function textsOf(value: unknown, path = ''): [string, string][] {
  if (typeof value === 'string') {
    return [[path, value]]
  }

  if (typeof value !== 'object' || value === null) {
    return []
  }

  return Object.entries(value).flatMap(([key, nested]) => textsOf(nested, path ? `${path}.${key}` : key))
}

describe('lessons content', () => {
  test('has the same structure and correct answers in both languages', () => {
    const [uz, ru] = [getLessons('uz'), getLessons('ru')]

    expect(uz.map((lesson) => lesson.id)).toStrictEqual(ru.map((lesson) => lesson.id))
    // Те же разделы, вопросы и варианты ответов: пути всех строк совпадают.
    expect(textsOf(uz).map(([path]) => path)).toStrictEqual(textsOf(ru).map(([path]) => path))

    for (const [lessonIndex, lesson] of uz.entries()) {
      const twin = ru[lessonIndex]

      for (const [questionIndex, question] of lesson.quiz.entries()) {
        expect(question.correctIndex).toBe(twin?.quiz[questionIndex]?.correctIndex)
        // Верный ответ указывает на существующий вариант.
        expect(question.options[question.correctIndex]).toBeTypeOf('string')
      }
    }
  })

  // Сумму, срок или норму, исправленные в одном языке, второй показывал бы прежними.
  test('has the same numbers in both languages', () => {
    const numbersOf = (language: 'ru' | 'uz') =>
      textsOf(getLessons(language)).map(([path, text]) => [
        path,
        Array.from(text.matchAll(/\d+(?:[\s,]\d+)*/g), ([number]) => number.replaceAll(/\s/g, '')).toSorted((a, b) =>
          a.localeCompare(b),
        ),
      ])

    expect(numbersOf('uz')).toStrictEqual(numbersOf('ru'))
  })

  // Зачёт — половина верных ответов (isLessonPassed в entities/progress). Если половина верных ответов урока
  // стоит на одной позиции, его проходит тот, кто всегда выбирает один и тот же по счёту вариант. Позиции
  // в обоих языках одинаковые (тест выше), поэтому проверяется русская версия.
  test('does not let one answer position pass a lesson', () => {
    const passedByOnePosition = getLessons('ru')
      .filter(({ quiz }) => {
        const positions = quiz.map((question) => question.correctIndex)

        return positions.some((position) => positions.filter((p) => p === position).length * 2 >= quiz.length)
      })
      .map((lesson) => lesson.id)

    expect(passedByOnePosition).toStrictEqual([])
  })

  // Один термин для одного понятия (AGENTS.md, «Тексты»): деньги, которые добавляют к цели или вкладу, —
  // «пополнение» (toʻldirish), а сумма на чёрный день — «подушка безопасности» (moliyaviy zaxira).
  test('uses the app terms for contributions and the emergency fund', () => {
    const emergency = getLessons('ru').find((lesson) => lesson.id === 'emergency')

    expect(JSON.stringify(getLessons('ru'))).not.toMatch(/взнос/iu)
    expect(JSON.stringify(getLessons('uz'))).not.toMatch(/badal/iu)
    expect(JSON.stringify(emergency)).not.toMatch(/запас/iu)
  })

  // Главная считает месяцы подушки по всем расходам, кроме сбережений (averageMonthlyExpenses): совет копить
  // на «обязательные» дал бы сумму, которую она назвала бы недостаточной.
  test('counts the emergency fund from the same expenses as the app', () => {
    const [ru, uz] = [getLessons('ru'), getLessons('uz')].map((list) => list.find(({ id }) => id === 'emergency'))

    expect(JSON.stringify(ru)).not.toMatch(/обязательных расход/iu)
    expect(JSON.stringify(uz)).not.toMatch(/majburiy xarajat/iu)
  })

  // Без непонятных сокращений (AGENTS.md, «Тексты»): банк называется полностью, как в узбекском «Markaziy bank».
  test('names the Central Bank in full', () => {
    expect(JSON.stringify(getLessons('ru'))).not.toMatch(/ЦБ/u)
  })

  // Термин переводится одним словом, как в словарях интерфейса (resources.test.ts): текст урока с термином
  // на русском содержит его перевод и на узбекском. Уроки устроены одинаково, поэтому тексты сравниваются по пути.
  test.for([
    ['долг', 'qarz'],
    ['операци', 'operatsiya'],
    ['ориентир', 'moʻljal'],
    ['подушк', 'zaxira'],
    ['пополн', 'toʻldir'],
    ['рассрочк', 'nasiya'],
  ] as const)('translates «%s» with one Uzbek term («%s»)', ([ruTerm, uzTerm]) => {
    const uzTexts = new Map(textsOf(getLessons('uz')))
    const mismatches = textsOf(getLessons('ru'))
      .filter(([, text]) => text.toLowerCase().includes(ruTerm))
      .filter(([path]) => !uzTexts.get(path)?.toLowerCase().includes(uzTerm))
      .map(([path]) => path)

    expect(mismatches).toStrictEqual([])
  })

  test('uses official Uzbek apostrophes', () => {
    // oʻ/gʻ (U+02BB) и tutuq belgisi (U+02BC) стоят между буквами; ASCII-кавычки там запрещены.
    expect(JSON.stringify(getLessons('uz'))).not.toMatch(/\p{L}['`‘’]\p{L}/u)
  })

  // ʻ (U+02BB) — только знак букв oʻ и gʻ; после других букв нужен tutuq belgisi ʼ (U+02BC), и наоборот.
  test('puts ʻ only after o and g, and ʼ not after them', () => {
    const text = JSON.stringify(getLessons('uz'))

    expect(text).not.toMatch(/(?<![og])ʻ/iu)
    expect(text).not.toMatch(/[og]ʼ/iu)
  })
})
