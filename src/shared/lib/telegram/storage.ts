import { deviceStorage } from '@tma.js/sdk-react'
import type { StateStorage } from 'zustand/middleware'

import { isTelegramEnv } from './environment'

// Запасной вариант для браузера; localStorage может бросить ошибку (приватный режим, отключённое хранилище, квота).
// Ошибку записи получает вызывающий код: safePersist (shared/lib/store) сообщает о ней пользователю.
const browserStorage: StateStorage = {
  getItem(name) {
    try {
      return window.localStorage.getItem(name)
    } catch {
      return null
    }
  },
  removeItem(name) {
    try {
      window.localStorage.removeItem(name)
    } catch {
      // Хранилище недоступно: удалять нечего.
    }
  },
  setItem(name, value) {
    window.localStorage.setItem(name, value)
  },
}

// SDK ждёт ответа клиента без ограничения по времени (опции timeout у DeviceStorage нет). Старту ждать нельзя
// (app/entrypoint/main.tsx ждёт чтения), а о записи без ответа пользователь должен узнать (safePersist).
const REQUEST_TIMEOUT_MS = 3000

// Клиент не ответил вовремя, но запрос не отменён и может ещё выполниться: safePersist ждёт его исхода,
// чтобы снять предупреждение о записи, которая всё же сохранилась.
export class StorageTimeoutError extends Error {
  readonly request: Promise<unknown>

  constructor(request: Promise<unknown>) {
    super('DeviceStorage did not answer')
    this.name = 'StorageTimeoutError'
    this.request = request
  }
}

// persist.clearStorage не возвращает промис удаления, поэтому отказ клиента иначе стал бы необработанной
// ошибкой. Ошибку записи, наоборот, получает safePersist (shared/lib/store).
function reportDeleteError(error: unknown): void {
  if (import.meta.env.DEV) {
    console.error(error)
  }
}

function withTimeout<T>(promise: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new StorageTimeoutError(promise))
    }, REQUEST_TIMEOUT_MS)
    promise.then(resolve, reject).finally(() => {
      clearTimeout(timer)
    })
  })
}

// DeviceStorage из Telegram (Bot API 9.0+): постоянное хранилище на устройстве, до 5 МБ на пользователя.
const telegramStorage: StateStorage = {
  // Запасное чтение из localStorage: там держал данные старый клиент (до Bot API 9.0).
  // Следующая запись перенесёт их сюда.
  getItem: async (name) => (await withTimeout(deviceStorage.getItem(name))) ?? browserStorage.getItem(name),
  // Удаляется и запасная копия: иначе, пока DeviceStorage пуст, чтение вернуло бы из localStorage удалённые данные.
  // Таймаут нужен и здесь: запись после сброса ждёт удаления (safePersist).
  removeItem: (name) => {
    browserStorage.removeItem(name)

    return withTimeout(deviceStorage.deleteItem(name)).catch(reportDeleteError)
  },
  setItem: (name, value) => withTimeout(deviceStorage.setItem(name, value)),
}

// Хранилище «ключ-значение» для `persist` из Zustand. Выбирается при каждом вызове,
// потому что SDK сообщает о доступности только после `initTelegram()`.
export const keyValueStorage: StateStorage = {
  getItem: (name) => resolve().getItem(name),
  removeItem: (name) => resolve().removeItem(name),
  setItem: (name, value) => resolve().setItem(name, value),
}

function resolve(): StateStorage {
  return isTelegramEnv() && deviceStorage.getItem.isAvailable() ? telegramStorage : browserStorage
}
