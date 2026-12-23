import { beforeEach, describe, expect, test } from 'vitest'

import { isLessonPassed, useProgressStore, XP } from './store'

describe('isLessonPassed', () => {
  test.for([
    [0, 3, false],
    [1, 3, false],
    [2, 3, true],
    [1, 4, false],
    [2, 4, true],
    [4, 4, true],
  ] as const)('%i of %i correct → passed: %s', ([score, total, passed]) => {
    expect(isLessonPassed(score, total)).toBe(passed)
  })
})

describe('progress store', () => {
  beforeEach(() => {
    useProgressStore.getState().reset()
  })

  test('grants lesson XP only on improvement', () => {
    const { completeLesson } = useProgressStore.getState()

    expect(completeLesson('budget', 2, 3)).toBe(XP.lessonCompleted)
    expect(completeLesson('budget', 2, 3)).toBe(0)
    expect(completeLesson('budget', 3, 3)).toBe(XP.perfectQuiz)
    expect(useProgressStore.getState()).toMatchObject({
      lessonScores: { budget: 3 },
      xp: XP.lessonCompleted + XP.perfectQuiz,
    })
  })

  // Иначе урок снова стал бы непройденным, а его награду можно было бы получать без конца.
  test('keeps the best score after a worse retry', () => {
    const { completeLesson } = useProgressStore.getState()
    completeLesson('budget', 3, 3)

    expect(completeLesson('budget', 1, 3)).toBe(0)
    expect(completeLesson('budget', 3, 3)).toBe(0)
    expect(useProgressStore.getState()).toMatchObject({
      lessonScores: { budget: 3 },
      xp: XP.lessonCompleted + XP.perfectQuiz,
    })
  })

  test('grants the lesson reward with the first passing score, not for a failed quiz', () => {
    const { completeLesson } = useProgressStore.getState()

    expect(completeLesson('budget', 0, 3)).toBe(0)
    expect(completeLesson('budget', 1, 3)).toBe(0)
    expect(completeLesson('budget', 2, 3)).toBe(XP.lessonCompleted)
    expect(useProgressStore.getState()).toMatchObject({ lessonScores: { budget: 2 }, xp: XP.lessonCompleted })
  })

  // Отрицательный XP не прошёл бы схему сохранённых данных.
  test('never takes XP below zero', () => {
    const { addXp } = useProgressStore.getState()
    addXp(5)

    addXp(-XP.goalCreated)

    expect(useProgressStore.getState().xp).toBe(0)
  })
})
