import type { z } from 'zod'
import type { PersistOptions, PersistStorage, StorageValue } from 'zustand/middleware'

import { keyValueStorage, StorageTimeoutError } from '~/shared/lib/telegram'

// Сбой хранилища: стор не прочитал запись ('read') или не смог её записать ('write').
export type StorageFailure = 'read' | 'write'

interface SafePersistConfig<State, Persisted> {
  // Ключ в хранилище: при его смене сохранённые данные теряются.
  name: string
  partialize: (state: State) => Persisted
  // Схема сохраняемой части: повреждённые или чужие данные отбрасываются, а не роняют приложение.
  schema: z.ZodType<Persisted>
  version: number
}

// Сбои по ключам сторов и подписчики на их изменение (useSyncExternalStore в RootLayout).
const failures = new Map<string, StorageFailure>()
const listeners = new Set<() => void>()
// Последняя несохранённая запись каждого стора: «Повторить» пишет её ещё раз.
const failedWrites = new Map<string, () => void>()

// Сбой, о котором нужно сказать пользователю. Несчитанная запись важнее: такой стор работает с пустым
// состоянием и ничего не сохраняет, пока его запись не удалят (clearStorage).
export function getStorageFailure(): StorageFailure | undefined {
  const values = [...failures.values()]

  return values.includes('read') ? 'read' : values[0]
}

// Пишет ещё раз записи, которые не сохранились. Обходится копия: localStorage отказывает сразу, неудачный повтор
// тут же возвращается в failedWrites, и обход самого Map не закончился бы.
export function retryFailedWrites(): void {
  for (const write of [...failedWrites.values()]) {
    write()
  }
}

// Опции `persist` из Zustand, общие для всех сторов:
// DeviceStorage из Telegram (или localStorage), ручная гидрация на старте, слияние с проверкой через Zod.
// Своё хранилище вместо createJSONStorage: оно разбирает повреждённый JSON и сообщает о сбоях записи.
// https://zustand.docs.pmnd.rs/middlewares/persist
export function safePersist<State, Persisted>({
  name,
  partialize,
  schema,
  version,
}: SafePersistConfig<State, Persisted>): PersistOptions<State, Persisted> {
  // Запись выключена, пока хранилище не прочитано: после неудачного чтения (например, таймаут DeviceStorage)
  // пустое состояние в памяти не должно затереть сохранённые данные пользователя.
  let canWrite = false
  // Номер последней записи: в хранилище всегда целое состояние стора, поэтому важен исход только последней.
  let lastWrite = 0
  // Последний запрос к DeviceStorage, который ещё не завершился. Порядок запросов клиент не обещает, поэтому
  // запись и удаление ждут предыдущий: иначе удаление, выполненное позже, стёрло бы новые данные, а ранняя
  // запись — более позднюю. После таймаута запрос ещё может выполниться, тут порядок уже не гарантирован.
  // localStorage отвечает сразу, и его запросы выполняются без очереди.
  let pending: Promise<unknown> | undefined

  const enqueue = (request: () => unknown): unknown => {
    const result = pending ? pending.then(request) : request()

    if (result instanceof Promise) {
      const settled = result.then(ignore, ignore)
      pending = settled
      void settled.then(() => {
        if (pending === settled) {
          pending = undefined
        }
      })
    }

    return result
  }

  // persist не ждёт записи и не обрабатывает её ошибку: сбой отмечается здесь, а успешная запись его снимает.
  const write = (text: string): void => {
    // Новая запись заменяет несохранённую: повтор прежней записал бы устаревшее состояние поверх этой.
    failedWrites.delete(name)
    lastWrite += 1
    const writeId = lastWrite

    const onSuccess = () => {
      if (writeId === lastWrite) {
        failedWrites.delete(name)
        setFailure(name, undefined)
      }
    }

    const onError = (error: unknown) => {
      reportError(error)

      if (writeId === lastWrite) {
        failedWrites.set(name, () => {
          write(text)
        })
        setFailure(name, 'write')
      }

      // Клиент ответил позже таймаута: если запись прошла, предупреждение снимается.
      if (error instanceof StorageTimeoutError) {
        error.request.then(onSuccess, ignore)
      }
    }

    // Пока запись ждала очереди, стор изменился: её заменит более новая, ожидающая следом.
    const save = () => (writeId === lastWrite ? keyValueStorage.setItem(name, text) : undefined)

    // localStorage бросает ошибку сразу, DeviceStorage отклоняет промис.
    try {
      Promise.resolve(enqueue(save)).then(onSuccess, onError)
    } catch (error) {
      onError(error)
    }
  }

  const storage: PersistStorage<Persisted> = {
    getItem: (key) => {
      const text = keyValueStorage.getItem(key)

      // localStorage отвечает сразу, DeviceStorage — промисом.
      return typeof text === 'string' || text === null
        ? parseStored<Persisted>(text)
        : Promise.resolve(text).then(parseStored<Persisted>)
    },
    // Запись удалили (сброс всех данных): беречь больше нечего, и стор снова пишет в хранилище.
    // Иначе после сброса при сбое чтения новые данные не сохранялись бы до перезапуска.
    removeItem: (key) => {
      canWrite = true
      failedWrites.delete(key)
      setFailure(key, undefined)

      return enqueue(() => keyValueStorage.removeItem(key))
    },
    setItem: (_key, value) => {
      if (canWrite) {
        write(JSON.stringify(value))
      }
    },
  }

  return {
    // `persist` вызывает merge только после успешного чтения.
    merge: (persisted, current) => {
      canWrite = true
      const result = schema.safeParse(persisted)

      return result.success ? { ...current, ...result.data } : current
    },
    // Миграций нет: запись другой версии отбрасывается, и persist сразу пишет текущее состояние поверх неё.
    // Без migrate persist выводит console.error на каждом запуске, пока стор не изменится. Тип требует
    // Persisted, но результат получает только merge, а там undefined не проходит схему, как любые чужие данные.
    migrate: () => undefined as Persisted,
    name,
    onRehydrateStorage: () => {
      canWrite = false
      // Повтор прежней записи затёр бы то, что сейчас прочитается.
      failedWrites.delete(name)

      // persist передаёт состояние после успешного чтения и undefined вместе с причиной после сбоя
      // (zustand/middleware). Сбой узнаётся по состоянию: причина отказа сама может быть undefined.
      return (state, error) => {
        if (state !== undefined) {
          return
        }

        setFailure(name, 'read')
        reportError(error)
      }
    },
    partialize,
    // Гидрация запускается явно при старте приложения, после инициализации Telegram SDK.
    skipHydration: true,
    storage,
    version,
  }
}

export function subscribeToStorageFailure(listener: () => void): () => void {
  listeners.add(listener)

  return () => {
    listeners.delete(listener)
  }
}

// Исход запроса в очереди не важен: следующий выполняется и после отказа предыдущего.
function ignore(): void {
  // Исход не обрабатывается.
}

// Строка из хранилища → сохранённое значение. Повреждённый JSON — те же чужие данные, что и запись
// не по схеме: он отбрасывается, и стор дальше пишет в хранилище. Сбой чтения (таймаут DeviceStorage)
// временный, поэтому он, наоборот, запрещает запись: она затёрла бы данные, которые ещё можно прочитать.
function parseStored<Persisted>(text: null | string): null | StorageValue<Persisted> {
  if (text === null) {
    return null
  }

  try {
    return JSON.parse(text) as StorageValue<Persisted>
  } catch (error) {
    reportError(error)

    return null
  }
}

function reportError(error: unknown): void {
  if (import.meta.env.DEV) {
    console.error(error)
  }
}

function setFailure(name: string, failure: StorageFailure | undefined): void {
  if (failures.get(name) === failure) {
    return
  }

  if (failure) {
    failures.set(name, failure)
  } else {
    failures.delete(name)
  }

  for (const listener of listeners) {
    listener()
  }
}
