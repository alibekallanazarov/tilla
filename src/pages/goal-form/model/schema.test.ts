import { beforeEach, describe, expect, test, vi } from 'vitest'

import { goalFormSchema } from './schema'

const valid = { deadline: '2099-01', icon: 'celebration', saved: '', target: '30 000 000', title: ' Toʻy ' } as const

describe('goalFormSchema', () => {
  beforeEach(() => {
    vi.setSystemTime(new Date(2026, 11, 7, 12))
  })

  test('parses amounts and trims the title', () => {
    expect(goalFormSchema().parse(valid)).toEqual({
      deadline: '2099-01',
      icon: 'celebration',
      saved: 0,
      target: 30_000_000,
      title: 'Toʻy',
    })
  })

  test('rejects a past deadline and an empty target with i18n keys', () => {
    const result = goalFormSchema().safeParse({ ...valid, deadline: '2020-01', target: '' })

    expect(result.success).toBe(false)
    expect(result.error?.issues.map((issue) => issue.message).sort()).toEqual([
      'validation.amount',
      'validation.deadline',
    ])
  })

  // Цель с таким сроком стор отбросил бы при следующем чтении.
  test.for(['', '2099-00', '2099-1', '2099-13', '99-01'])('rejects the deadline "%s" as not chosen', (deadline) => {
    const result = goalFormSchema().safeParse({ ...valid, deadline })

    expect(result.error?.issues.map((issue) => issue.message)).toContain('validation.deadlineMissing')
  })

  test.for(['', '   '])('asks to enter the title "%s"', (title) => {
    const result = goalFormSchema().safeParse({ ...valid, title })

    expect(result.error?.issues.map((issue) => issue.message)).toEqual(['validation.titleMissing'])
  })

  // Цель, накопленная заранее, родилась бы выполненной, а подсказка просила бы откладывать 0 в месяц.
  test.for(['30 000 000', '40 000 000'])('asks for savings below the target, not "%s"', (saved) => {
    const result = goalFormSchema().safeParse({ ...valid, saved })

    expect(result.error?.issues.map(({ message, path }) => ({ message, path }))).toEqual([
      { message: 'validation.savedBelowTarget', path: ['saved'] },
    ])
  })

  test('accepts savings just below the target', () => {
    expect(goalFormSchema().safeParse({ ...valid, saved: '29 999 999' }).success).toBe(true)
  })

  // Ошибка накоплений видна сразу, а не после выбора иконки: новая цель открывается без неё, а без when Zod
  // пропускает проверку объекта, если в нём уже есть прерывающая ошибка.
  test('compares the amounts even when the icon is not chosen', () => {
    const result = goalFormSchema().safeParse({ ...valid, icon: undefined, saved: '30 000 000' })

    expect(result.error?.issues.map((issue) => issue.message).sort()).toEqual([
      'validation.iconMissing',
      'validation.savedBelowTarget',
    ])
  })

  // Неверная сумма уже даёт ошибку поля: вторая ошибка на нём была бы лишней.
  test.for([
    { saved: 'abc', target: '30 000 000' },
    { saved: '30 000 000', target: 'abc' },
  ])('does not compare an invalid amount ($saved, $target)', (amounts) => {
    const result = goalFormSchema().safeParse({ ...valid, ...amounts })

    expect(result.error?.issues.map((issue) => issue.message)).toEqual(['validation.amount'])
  })

  test('rejects a value that is not an object without throwing', () => {
    expect(goalFormSchema().safeParse(null).success).toBe(false)
  })

  test('accepts next month and rejects the current one', () => {
    expect(goalFormSchema().safeParse({ ...valid, deadline: '2027-01' }).success).toBe(true)

    const result = goalFormSchema().safeParse({ ...valid, deadline: '2026-12' })

    expect(result.error?.issues.map((issue) => issue.message)).toEqual(['validation.deadline'])
  })

  // Цель с наступившим сроком правят, не меняя его; другой прошедший месяц по-прежнему не подходит.
  test.for(['2026-10', '2026-12'])('accepts the saved deadline %s but no other month that has come', (saved) => {
    expect(goalFormSchema(saved).safeParse({ ...valid, deadline: saved }).success).toBe(true)

    const result = goalFormSchema(saved).safeParse({ ...valid, deadline: '2026-11' })

    expect(result.error?.issues.map((issue) => issue.message)).toEqual(['validation.deadline'])
  })
})
