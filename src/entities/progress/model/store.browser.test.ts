import { beforeEach, describe, expect, test } from 'vitest'

import { useProgressStore } from './store'

const STORAGE_KEY = 'tilla-progress'

describe('progress store persistence', () => {
  beforeEach(() => {
    useProgressStore.getState().reset()
  })

  test('drops only invalid lesson scores and keeps XP', async () => {
    const state = { lessonScores: { budget: 3, credit: -1, savings: 'x' }, xp: 75 }
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ state, version: 1 }))

    await useProgressStore.persist.rehydrate()

    const { lessonScores, xp } = useProgressStore.getState()
    expect({ lessonScores, xp }).toStrictEqual({ lessonScores: { budget: 3 }, xp: 75 })
  })

  test('starts from zero when XP is invalid', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ state: { lessonScores: { budget: 3 }, xp: -5 }, version: 1 }))

    await useProgressStore.persist.rehydrate()

    const { lessonScores, xp } = useProgressStore.getState()
    expect({ lessonScores, xp }).toStrictEqual({ lessonScores: {}, xp: 0 })
  })
})
