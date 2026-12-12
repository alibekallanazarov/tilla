import { describe, expect, test } from 'vitest'

import { CATEGORIES, getCategory } from './categories'
import { CATEGORY_IDS } from './categoryIds'

describe('getCategory', () => {
  // Без своей записи категория молча показалась бы как «Другое» в расходах.
  test.for(CATEGORY_IDS)('finds its own category for %s', (id) => {
    expect(getCategory(id).id).toBe(id)
  })

  test('has a category for every id and no extra ones', () => {
    const byName = (a: string, b: string) => a.localeCompare(b)
    expect(CATEGORIES.map((c) => c.id).toSorted(byName)).toEqual([...CATEGORY_IDS].toSorted(byName))
  })
})
