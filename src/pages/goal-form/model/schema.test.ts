import { beforeEach, describe, expect, test, vi } from 'vitest'

import { goalFormSchema } from './schema'

const valid = { deadline: '2099-01', icon: 'celebration', saved: '', target: '30 000 000', title: ' Toʻy ' } as const

describe('goalFormSchema', () => {
  beforeEach(() => {
    vi.setSystemTime(new Date(2026, 11, 7, 12))
  })

  test('parses amounts and trims the title', () => {
    expect(goalFormSchema.parse(valid)).toEqual({
      deadline: '2099-01',
      icon: 'celebration',
      saved: 0,
      target: 30_000_000,
      title: 'Toʻy',
    })
  })

  test('rejects a past deadline and an empty target with i18n keys', () => {
    const result = goalFormSchema.safeParse({ ...valid, deadline: '2020-01', target: '' })
    expect(result.success).toBe(false)
    expect(result.error?.issues.map((issue) => issue.message).sort()).toEqual([
      'validation.amount',
      'validation.deadline',
    ])
  })

  // Цель с таким сроком стор отбросил бы при следующем чтении.
  test.for(['', '2099-00', '2099-13', '2099-1'])('rejects the deadline "%s" as not chosen', (deadline) => {
    const result = goalFormSchema.safeParse({ ...valid, deadline })
    expect(result.error?.issues.map((issue) => issue.message)).toContain('validation.deadlineMissing')
  })

  test.for(['', '   '])('asks to enter the title "%s"', (title) => {
    const result = goalFormSchema.safeParse({ ...valid, title })
    expect(result.error?.issues.map((issue) => issue.message)).toEqual(['validation.titleMissing'])
  })

  test('accepts next month and rejects the current one', () => {
    expect(goalFormSchema.safeParse({ ...valid, deadline: '2027-01' }).success).toBe(true)
    const result = goalFormSchema.safeParse({ ...valid, deadline: '2026-12' })
    expect(result.error?.issues.map((issue) => issue.message)).toEqual(['validation.deadline'])
  })
})
