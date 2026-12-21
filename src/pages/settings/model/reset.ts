import { useDebtStore } from '~/entities/debt'
import { useGoalStore } from '~/entities/goal'
import { useProgressStore } from '~/entities/progress'
import { useTransactionStore } from '~/entities/transaction'

import { useLanguageStore, useThemeStore } from '~/shared/config'

// Удаляет все данные пользователя; выбранные язык и тема остаются.
// clearStorage удаляет и сохранённую запись: стор, который не смог её прочитать (DeviceStorage не ответил), сам
// в хранилище не пишет, и без удаления данные после сброса не сохранялись бы. Записи языка и темы тоже
// удаляются и сразу пишутся заново из памяти: иначе после сбоя чтения выбор не сохранялся бы, а предупреждение
// о сбое оставалось бы до перезапуска.
export function resetUserData(): void {
  const { locale } = useLanguageStore.getState()
  const { theme } = useThemeStore.getState()

  for (const store of [useDebtStore, useGoalStore, useProgressStore, useTransactionStore]) {
    store.persist.clearStorage()
    store.getState().reset()
  }

  for (const store of [useLanguageStore, useThemeStore]) {
    store.persist.clearStorage()
  }

  useLanguageStore.setState({ locale })
  useThemeStore.setState({ theme })
}
