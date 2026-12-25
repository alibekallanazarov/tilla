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

// По корзинам считается правило 50/30/20: ошибка в одной категории незаметно сдвинула бы все доли.
test.for([
  {
    bucket: 'needs',
    ids: ['rent', 'utilities', 'food', 'transport', 'mobile', 'health', 'education', 'loan'],
  },
  { bucket: 'wants', ids: ['cafe', 'clothes', 'fun', 'celebrations', 'other-expense'] },
  { bucket: 'savings', ids: ['savings'] },
  // У доходов корзины нет.
  { bucket: undefined, ids: ['salary', 'side', 'remittance', 'gift', 'other-income'] },
])('puts $ids into the bucket "$bucket"', ({ bucket, ids }) => {
  expect(CATEGORIES.filter((c) => c.bucket === bucket).map((c) => c.id)).toStrictEqual(ids)
})
