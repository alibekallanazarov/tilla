import { expect, test } from 'vitest'

import { detectLocale } from './locales'

test.for([
  { code: 'ru', expected: 'ru' },
  { code: 'ru-RU', expected: 'ru' },
  { code: 'uz', expected: 'uz' },
  { code: 'en', expected: 'uz' },
  { code: undefined, expected: 'uz' },
])('maps Telegram language_code $code to $expected', ({ code, expected }) => {
  expect(detectLocale(code)).toBe(expected)
})
