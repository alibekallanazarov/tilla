import type { z } from 'zod'
import type { PersistOptions, PersistStorage, StorageValue } from 'zustand/middleware'

import { keyValueStorage, StorageTimeoutError } from '~/shared/lib/telegram'

interface SafePersistConfig<State, Persisted> {
  // Ключ в хранилище: при его смене сохранённые данные теряются.
  name: string
  partialize: (state: State) => Persisted
  // Схема сохраняемой части: повреждённые или чужие данные отбрасываются, а не роняют приложение.
  schema: z.ZodType<Persisted>
  version: number
}

// Сбой хранилища: стор не прочитал запись ('read') или не смог её записать ('write').
type StorageFailure = 'read' | 'write'

// Сбой одного стора; 'retry' — запись не сохранилась и после нажатия «Повторить». Отметка остаётся, пока запись
// стора не пройдёт или её не удалят: новый отказ её не понижает.
type StoreFailure = 'retry' | StorageFailure

// Сбои по ключам сторов и подписчики на их изменение (useSyncExternalStore в RootLayout).
const failures = new Map<string, StoreFailure>()
const listeners = new Set<() => void>()
// Последняя несохранённая запись каждого стора: «Повторить» пишет её ещё раз.
const failedWrites = new Map<string, () => void>()

// Сбой, о котором нужно сказать пользователю. Несчитанная запись важнее несохранённой: такой стор работает с пустым
// состоянием и ничего не сохраняет, пока его запись не удалят (clearStorage). Важнее неё только запись, которая
// не сохранилась и после «Повторить»: из-за неё нажатие не перезапустило приложение, и с прежним текстом о чтении
// оно ничего не изменило бы на экране.
export function getStorageFailure(): StorageFailure | undefined {
  const values = new Set(failures.values())

  if (values.has('read') && !values.has('retry')) {
    return 'read'
  }

  return values.size > 0 ? 'write' : undefined
}

// Записи, исход которых ещё неизвестен: DeviceStorage отвечает не сразу.
const writesInProgress = new Set<Promise<void>>()

// Ждёт исхода всех записей, в том числе начатых за время ожидания.
const settleWrites = (): Promise<void> =>
  writesInProgress.size === 0 ? Promise.resolve() : Promise.all(writesInProgress).then(settleWrites)

// Пишет ещё раз записи, которые не сохранились, и сообщает, сохранилось ли всё: перезапуск до исхода записи
// оборвал бы её. Обходится копия: localStorage отказывает сразу, неудачный повтор тут же возвращается
// в failedWrites, и обход самого Map не закончился бы.
export function retryFailedWrites(): Promise<boolean> {
  for (const write of [...failedWrites.values()]) {
    write()
  }

  return settleWrites().then(() => {
    // Не сохранились и повторённые записи, и те, что ещё шли в момент нажатия и повторены не были.
    for (const name of failedWrites.keys()) {
      setFailure(name, 'retry')
    }

    return failedWrites.size === 0
  })
}

// Опции `persist` из Zustand, общие для всех сторов:
// DeviceStorage из Telegram (или localStorage), ручная гидрация на старте, слияние с проверкой через Zod.
// Своё хранилище вместо createJSONStorage: оно разбирает повреждённый JSON и сообщает о сбоях записи.
// https://zustand.docs.pmnd.rs/reference/middlewares/persist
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

        // После неудачного «Повторить» отказ не возвращает стор к 'write': иначе при сбое чтения у другого стора
        // предупреждение снова заговорило бы о чтении, хотя несохранённое осталось.
        if (failures.get(name) !== 'retry') {
          setFailure(name, 'write')
        }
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
      const outcome = Promise.resolve(enqueue(save)).then(onSuccess, onError)
      writesInProgress.add(outcome)
      void outcome.then(() => writesInProgress.delete(outcome))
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

function setFailure(name: string, failure: StoreFailure | undefined): void {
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
