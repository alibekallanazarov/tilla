import { useGoalStore } from '~/entities/goal'
import { useProgressStore } from '~/entities/progress'
import { useTransactionStore } from '~/entities/transaction'

import { useLanguageStore } from '~/shared/config'

// Удаляет все данные пользователя; выбранный язык остаётся.
// clearStorage удаляет и сохранённую запись: стор, который не смог её прочитать (DeviceStorage не ответил), сам
// в хранилище не пишет, и без удаления данные после сброса не сохранялись бы. Запись языка тоже удаляется
// и сразу пишется заново из памяти: иначе после сбоя чтения язык не сохранялся бы, а предупреждение о сбое
// оставалось бы до перезапуска.
export function resetUserData(): void {
  const { locale } = useLanguageStore.getState()

  for (const store of [useTransactionStore, useGoalStore, useProgressStore, useLanguageStore]) {
    store.persist.clearStorage()
  }

  useTransactionStore.getState().reset()
  useGoalStore.getState().reset()
  useProgressStore.getState().reset()
  useLanguageStore.setState({ locale })
}
