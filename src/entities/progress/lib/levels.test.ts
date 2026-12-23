import { expect, test } from 'vitest'

import { getLevel } from './levels'

test('computes level from XP', () => {
  expect(getLevel(0)).toStrictEqual({ current: 0, level: 1, needed: 100, progress: 0, titleIndex: 0 })
  expect(getLevel(140)).toStrictEqual({ current: 40, level: 2, needed: 200, progress: 0.2, titleIndex: 1 })
  expect(getLevel(100_000).titleIndex).toBe(5)
})

test.for([
  { current: 99, level: 1, xp: 99 },
  { current: 0, level: 2, xp: 100 },
])('starts the next level exactly at its threshold (XP $xp)', ({ current, level, xp }) => {
  expect(getLevel(xp)).toMatchObject({ current, level })
})

test('treats negative XP as the start of the first level', () => {
  expect(getLevel(-50)).toMatchObject({ current: 0, level: 1 })
})
