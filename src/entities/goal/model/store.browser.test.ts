import { beforeEach, describe, expect, test } from 'vitest'

import { useGoalStore } from './store'

const STORAGE_KEY = 'tilla-goals'

describe('goal store', () => {
  beforeEach(() => {
    useGoalStore.getState().reset()
  })

  test('never lets savings go negative', () => {
    useGoalStore.getState().addGoal({ deadline: '2027-06', icon: 'celebration', saved: 10, target: 100, title: 'Toʻy' })
    const [goal] = useGoalStore.getState().goals

    useGoalStore.getState().contribute(goal?.id ?? '', -50)

    expect(useGoalStore.getState().goals[0]?.saved).toBe(0)
  })

  test('changes only the selected goal', () => {
    const { addGoal } = useGoalStore.getState()
    addGoal({ deadline: '2027-06', icon: 'celebration', saved: 10, target: 100, title: 'Toʻy' })
    addGoal({ deadline: '2027-12', icon: 'reserve', saved: 20, target: 200, title: 'Zaxira' })
    const [first, second] = useGoalStore.getState().goals
    const firstId = first?.id ?? ''

    useGoalStore.getState().contribute(firstId, 5)
    useGoalStore.getState().updateGoal(firstId, { deadline: '2028-01', icon: 'gift', target: 150, title: 'Sovgʻa' })

    expect(useGoalStore.getState().goals[0]).toMatchObject({ saved: 15, target: 150, title: 'Sovgʻa' })
    expect(useGoalStore.getState().goals[1]).toStrictEqual(second)

    useGoalStore.getState().removeGoal(firstId)

    expect(useGoalStore.getState().goals).toStrictEqual([second])
  })

  test('drops only corrupted records and restores the valid ones', async () => {
    const valid = { deadline: '2027-06', icon: 'reserve', id: 'a', saved: 0, target: 100, title: 'Zaxira' }
    const corrupted = [
      { id: 1 },
      // Такого месяца нет.
      { ...valid, deadline: '2027-13', id: 'b' },
      { ...valid, id: 'c', target: 0 },
      { ...valid, id: 'd', saved: -1 },
      { ...valid, icon: '🚗', id: 'e' },
    ]
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ state: { goals: [...corrupted, valid] }, version: 1 }))

    await useGoalStore.persist.rehydrate()

    expect(useGoalStore.getState().goals).toStrictEqual([valid])
  })
})
