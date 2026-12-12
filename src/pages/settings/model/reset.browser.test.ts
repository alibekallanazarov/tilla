import { beforeEach, describe, expect, test, vi } from 'vitest'

import { useGoalStore } from '~/entities/goal'
import { useProgressStore } from '~/entities/progress'
import { useTransactionStore } from '~/entities/transaction'

import { useLanguageStore } from '~/shared/config'
import { getStorageFailure } from '~/shared/lib/store'
import { keyValueStorage } from '~/shared/lib/telegram'

import { resetUserData } from './reset'

// Чтение не удалось, как при молчании DeviceStorage: стор после этого не пишет, пока запись не удалят.
function failNextRead(): void {
  vi.spyOn(keyValueStorage, 'getItem').mockRejectedValueOnce(new Error('DeviceStorage did not answer'))
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
}

const DATA_STORES = [
  { name: 'tilla-goals', store: useGoalStore },
  { name: 'tilla-progress', store: useProgressStore },
  { name: 'tilla-transactions', store: useTransactionStore },
]

describe('resetUserData', () => {
  // Сторы читают пустое хранилище, как при запуске приложения: после этого они пишут в него.
  beforeEach(async () => {
    await Promise.all(
      [useGoalStore, useLanguageStore, useProgressStore, useTransactionStore].map((store) => store.persist.rehydrate()),
    )
    useGoalStore.getState().reset()
    useLanguageStore.setState({ locale: null })
    useProgressStore.getState().reset()
    useTransactionStore.getState().reset()
  })

  test('clears user data but keeps the language', () => {
    useLanguageStore.getState().setLocale('uz')
    useTransactionStore
      .getState()
      .addTransaction({ amount: 1, categoryId: 'salary', date: '2026-12-01', note: '', type: 'income' })
    useGoalStore.getState().addGoal({ deadline: '2027-01', icon: 'reserve', saved: 0, target: 1, title: 'A' })
    useProgressStore.getState().addXp(10)

    resetUserData()

    expect(useTransactionStore.getState().transactions).toEqual([])
    expect(useGoalStore.getState().goals).toEqual([])
    expect(useProgressStore.getState().xp).toBe(0)
    expect(useLanguageStore.getState().locale).toBe('uz')
    expect(localStorage.getItem('tilla-transactions')).not.toContain('salary')
    expect(localStorage.getItem('tilla-goals')).not.toContain('"title":"A"')
    expect(localStorage.getItem('tilla-progress')).toContain('"xp":0')
  })

  // Стор, который не прочитал запись, в хранилище не пишет: без сброса она мешала бы каждой загрузке.
  // После сброса новые данные снова сохраняются, а предупреждения о сбое нет.
  test.for(DATA_STORES)('removes the unreadable record of $name and saves again', async ({ name, store }) => {
    localStorage.setItem(name, '{"state":{},"version":1}')
    failNextRead()
    await store.persist.rehydrate()
    expect(getStorageFailure()).toBe('read')

    resetUserData()

    expect(getStorageFailure()).toBeUndefined()
    expect(localStorage.getItem(name)).toContain('"state"')
  })

  // Язык не удаляется, но его запись тоже могла не прочитаться: после сброса выбор языка снова сохраняется.
  test('saves the language again when its record could not be read', async () => {
    failNextRead()
    await useLanguageStore.persist.rehydrate()
    useLanguageStore.getState().setLocale('uz')

    resetUserData()

    expect(getStorageFailure()).toBeUndefined()
    expect(useLanguageStore.getState().locale).toBe('uz')
    expect(localStorage.getItem('tilla-language')).toContain('"locale":"uz"')
  })
})
