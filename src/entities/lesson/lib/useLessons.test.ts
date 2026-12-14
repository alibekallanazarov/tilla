import { describe, expect, test } from 'vitest'

import { getLessons } from './useLessons'

describe('lessons content', () => {
  test('has the same structure and correct answers in both languages', () => {
    const [uz, ru] = [getLessons('uz'), getLessons('ru')]

    expect(uz.map((lesson) => lesson.id)).toStrictEqual(ru.map((lesson) => lesson.id))

    for (const [lessonIndex, lesson] of uz.entries()) {
      const twin = ru[lessonIndex]

      expect(lesson.quiz).toHaveLength(twin?.quiz.length ?? -1)

      for (const [questionIndex, question] of lesson.quiz.entries()) {
        const twinQuestion = twin?.quiz[questionIndex]

        expect(question.options).toHaveLength(twinQuestion?.options.length ?? -1)
        expect(question.correctIndex).toBe(twinQuestion?.correctIndex)
        // Верный ответ указывает на существующий вариант.
        expect(question.options[question.correctIndex]).toBeTypeOf('string')
      }
    }
  })

  // Один термин для одного понятия (AGENTS.md, «Тексты»): деньги, которые добавляют к цели или вкладу, —
  // «пополнение» (toʻldirish), а сумма на чёрный день — «подушка безопасности» (moliyaviy zaxira).
  test('uses the app terms for contributions and the emergency fund', () => {
    const emergency = getLessons('ru').find((lesson) => lesson.id === 'emergency')

    expect(JSON.stringify(getLessons('ru'))).not.toMatch(/взнос/iu)
    expect(JSON.stringify(getLessons('uz'))).not.toMatch(/badal/iu)
    expect(JSON.stringify(emergency)).not.toMatch(/запас/iu)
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
