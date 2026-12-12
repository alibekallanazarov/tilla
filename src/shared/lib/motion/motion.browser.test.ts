import { afterEach, expect, test, vi } from 'vitest'

import { prefersReducedMotion } from './motion'

afterEach(() => {
  delete document.documentElement.dataset.reduceMotion
})

test.for([
  { attribute: undefined, expected: false, system: false },
  { attribute: 'false', expected: false, system: false },
  { attribute: 'true', expected: true, system: false },
  { attribute: undefined, expected: true, system: true },
])('reduces motion: attribute $attribute, system setting $system', ({ attribute, expected, system }) => {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: system && query === '(prefers-reduced-motion: reduce)' }))
  if (attribute !== undefined) {
    document.documentElement.dataset.reduceMotion = attribute
  }

  expect(prefersReducedMotion()).toBe(expected)
})
