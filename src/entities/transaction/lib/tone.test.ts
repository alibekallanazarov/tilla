import { describe, expect, test } from 'vitest'

import { CATEGORIES } from '../model/categories'
import { categoryTone } from './tone'

describe('categoryTone', () => {
  test.for(CATEGORIES.filter((category) => category.type === 'income'))('shows income $id as success', (category) => {
    expect(categoryTone(category)).toBe('success')
  })

  test.for([
    ['rent', 'default'],
    ['cafe', 'warning'],
    ['savings', 'success'],
  ] as const)('shows %s in its 50/30/20 tone %s', ([id, tone]) => {
    const category = CATEGORIES.find((item) => item.id === id)

    expect(category && categoryTone(category)).toBe(tone)
  })
})
