import { beforeEach, describe, expect, test, vi } from 'vitest'

import { useDebtStore } from '~/entities/debt'
import { useGoalStore } from '~/entities/goal'
import { useProgressStore } from '~/entities/progress'
import { useTransactionStore } from '~/entities/transaction'

import { useLanguageStore, useThemeStore } from '~/shared/config'
import { getStorageFailure } from '~/shared/lib/store'
import { keyValueStorage } from '~/shared/lib/telegram'

import { resetUserData } from './reset'

// Чтение не удалось, как при молчании DeviceStorage: стор после этого не пишет, пока запись не удалят.
function failNextRead(): void {
  vi.spyOn(keyValueStorage, 'getItem').mockRejectedValueOnce(new Error('DeviceStorage did not answer'))
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
}

const DATA_STORES = [
  { name: 'tilla-debts', store: useDebtStore },
  { name: 'tilla-goals', store: useGoalStore },
  { name: 'tilla-progress', store: useProgressStore },
  { name: 'tilla-transactions', store: useTransactionStore },
]

describe('resetUserData', () => {
  // Сторы читают пустое хранилище, как при запуске приложения: после этого они пишут в него.
  beforeEach(async () => {
    await Promise.all(
      [useDebtStore, useGoalStore, useLanguageStore, useProgressStore, useThemeStore, useTransactionStore].map(
        (store) => store.persist.rehydrate(),
      ),
    )
    useDebtStore.getState().reset()
    useGoalStore.getState().reset()
    useLanguageStore.setState({ locale: null })
    useThemeStore.setState({ theme: 'app' })
    useProgressStore.getState().reset()
    useTransactionStore.getState().reset()
  })

  test('clears user data but keeps the language and the theme', () => {
    useLanguageStore.getState().setLocale('uz')
    useThemeStore.getState().setTheme('telegram')
    useTransactionStore
      .getState()
      .addTransaction({ amount: 1, categoryId: 'salary', date: '2026-12-01', note: '', type: 'income' })
    useGoalStore.getState().addGoal({ deadline: '2027-01', icon: 'reserve', saved: 0, target: 1, title: 'A' })
    useProgressStore.getState().addXp(10)
    useDebtStore.getState().addDebt({
      endMonth: '2027-01',
      lender: 'B',
      payment: 1,
      paymentDay: 1,
      rate: 0,
      type: 'credit',
    })

    resetUserData()

    expect(useDebtStore.getState().debts).toEqual([])
    expect(localStorage.getItem('tilla-debts')).not.toContain('"lender":"B"')
    expect(useTransactionStore.getState().transactions).toEqual([])
    expect(useGoalStore.getState().goals).toEqual([])
    expect(useProgressStore.getState().xp).toBe(0)
    expect(useLanguageStore.getState().locale).toBe('uz')
    expect(useThemeStore.getState().theme).toBe('telegram')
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

  // Язык и тема не удаляются, но их записи тоже могли не прочитаться: после сброса выбор снова сохраняется.
  test('saves the language again when its record could not be read', async () => {
    failNextRead()
    await useLanguageStore.persist.rehydrate()
    useLanguageStore.getState().setLocale('uz')

    resetUserData()

    expect(getStorageFailure()).toBeUndefined()
    expect(useLanguageStore.getState().locale).toBe('uz')
    expect(localStorage.getItem('tilla-language')).toContain('"locale":"uz"')
  })

  test('saves the theme again when its record could not be read', async () => {
    failNextRead()
    await useThemeStore.persist.rehydrate()
    useThemeStore.getState().setTheme('telegram')

    resetUserData()

    expect(getStorageFailure()).toBeUndefined()
    expect(useThemeStore.getState().theme).toBe('telegram')
    expect(localStorage.getItem('tilla-theme')).toContain('"theme":"telegram"')
  })
})
