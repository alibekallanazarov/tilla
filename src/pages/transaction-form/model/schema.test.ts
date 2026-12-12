import { beforeEach, describe, expect, test, vi } from 'vitest'

import { NOTE_MAX_LENGTH, transactionFormSchema } from './schema'

const valid = { amount: '1 250 000', categoryId: 'food', date: '2026-12-07', note: ' Bozor ', type: 'expense' } as const

function messagesOf(input: Record<string, unknown>): string[] {
  return transactionFormSchema.safeParse({ ...valid, ...input }).error?.issues.map((issue) => issue.message) ?? []
}

describe('transactionFormSchema', () => {
  beforeEach(() => {
    vi.setSystemTime(new Date(2026, 11, 7, 12))
  })

  test('parses the amount and trims the note', () => {
    expect(transactionFormSchema.parse(valid)).toEqual({
      amount: 1_250_000,
      categoryId: 'food',
      date: '2026-12-07',
      note: 'Bozor',
      type: 'expense',
    })
  })

  test('accepts today and rejects tomorrow', () => {
    expect(messagesOf({ date: '2026-12-07' })).toEqual([])
    expect(messagesOf({ date: '2026-12-08' })).toEqual(['validation.date'])
  })

  test('rejects a category of the other type', () => {
    expect(messagesOf({ categoryId: 'salary' })).toEqual(['validation.category'])
  })

  test('limits the note length', () => {
    expect(messagesOf({ note: 'a'.repeat(NOTE_MAX_LENGTH) })).toEqual([])
    expect(messagesOf({ note: 'a'.repeat(NOTE_MAX_LENGTH + 1) })).toHaveLength(1)
  })

  test('rejects an empty amount and date', () => {
    expect(messagesOf({ amount: '', date: '' })).toEqual(['validation.amount', 'validation.dateMissing'])
  })
})
