import { describe, expect, test } from 'vitest'
import { z } from 'zod'

import { amountSchema, optionalAmountSchema, recordsSchema } from './schemas'

const messages = (result: { error?: { issues: { message: string }[] } }) =>
  result.error?.issues.map((issue) => issue.message)

describe('amountSchema', () => {
  test('parses a grouped amount', () => {
    expect(amountSchema.parse('1 250 000')).toBe(1_250_000)
  })

  test.for(['', '0', 'abc'])('rejects %j with an i18n key', (input) => {
    expect(messages(amountSchema.safeParse(input))).toEqual(['validation.amount'])
  })
})

describe('optionalAmountSchema', () => {
  test.for(['', '0'])('treats %j as zero', (input) => {
    expect(optionalAmountSchema.parse(input)).toBe(0)
  })

  test('parses an entered amount', () => {
    expect(optionalAmountSchema.parse('500 000')).toBe(500_000)
  })

  test('rejects invalid input with an i18n key', () => {
    expect(messages(optionalAmountSchema.safeParse('abc'))).toEqual(['validation.amount'])
  })
})

describe('recordsSchema', () => {
  const records = recordsSchema(z.object({ id: z.string() }))

  test('drops only the invalid records', () => {
    expect(records.parse([{ id: 'a' }, { id: 1 }, null, 'b', { id: 'c' }])).toEqual([{ id: 'a' }, { id: 'c' }])
  })

  test('keeps an empty list', () => {
    expect(records.parse([])).toEqual([])
  })

  test.for([null, undefined, {}, 'a'])('rejects %j instead of a list', (input) => {
    expect(records.safeParse(input).success).toBe(false)
  })
})
