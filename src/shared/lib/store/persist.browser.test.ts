import { beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest'
import { z } from 'zod'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

import { keyValueStorage, StorageTimeoutError } from '~/shared/lib/telegram'

import { getStorageFailure, retryFailedWrites, safePersist, subscribeToStorageFailure } from './persist'

const STORAGE_KEY = 'tilla-test-items'

interface ItemsState {
  add: (item: string) => void
  items: string[]
  reset: () => void
}

const createItemsStore = (name: string) =>
  create<ItemsState>()(
    persist(
      (set) => ({
        add: (item) => {
          set((state) => ({ items: [...state.items, item] }))
        },
        items: [],
        reset: () => {
          set({ items: [] })
        },
      }),
      safePersist({
        name,
        partialize: (state) => ({ items: state.items }),
        schema: z.object({ items: z.array(z.string()) }),
        version: 1,
      }),
    ),
  )

const useItemsStore = createItemsStore(STORAGE_KEY)

describe('safePersist', () => {
  beforeEach(() => {
    useItemsStore.getState().reset()
  })

  test('restores the saved state', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ state: { items: ['a'] }, version: 1 }))

    await useItemsStore.persist.rehydrate()

    expect(useItemsStore.getState().items).toStrictEqual(['a'])
  })

  // Миграций нет: увеличение version отбрасывает сохранённые данные (AGENTS.md, «Данные»), запись сразу
  // заменяется текущей версией, а ошибки в консоли нет.
  test('drops data saved with another version and replaces the record', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ state: { items: ['a'] }, version: 0 }))
    const error = vi.spyOn(console, 'error')

    await useItemsStore.persist.rehydrate()

    expect(useItemsStore.getState().items).toStrictEqual([])
    expect(localStorage.getItem(STORAGE_KEY)).toBe(JSON.stringify({ state: { items: [] }, version: 1 }))
    expect(error).not.toHaveBeenCalled()
  })

  test('starts empty when the saved record has a wrong shape, and saves new changes', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ state: { items: 'broken' }, version: 1 }))

    await useItemsStore.persist.rehydrate()
    useItemsStore.getState().add('new')

    expect(useItemsStore.getState().items).toStrictEqual(['new'])
    expect(localStorage.getItem(STORAGE_KEY)).toContain('new')
  })

  // Повреждённый JSON уже не прочитать: он отбрасывается, как запись не по схеме, и не мешает сохранять.
  test('starts empty when the saved record is not JSON, and saves new changes', async () => {
    localStorage.setItem(STORAGE_KEY, '{not json')
    vi.spyOn(console, 'error').mockImplementation(() => undefined)

    await useItemsStore.persist.rehydrate()
    useItemsStore.getState().add('new')

    expect(getStorageFailure()).toBeUndefined()
    expect(localStorage.getItem(STORAGE_KEY)).toContain('new')
  })

  // Сбой чтения временный (DeviceStorage не ответил): данные ещё можно прочитать при следующем запуске.
  test('does not overwrite saved data when reading storage fails', async () => {
    const stored = JSON.stringify({ state: { items: [] }, version: 1 })
    localStorage.setItem(STORAGE_KEY, stored)
    vi.spyOn(keyValueStorage, 'getItem').mockRejectedValueOnce(new Error('DeviceStorage did not answer'))
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    // Стор после сбоя не пишет до удаления записи: она удаляется, чтобы следующие тесты сохраняли данные.
    onTestFinished(() => {
      useItemsStore.persist.clearStorage()
    })
    await useItemsStore.persist.rehydrate()

    useItemsStore.getState().add('new')

    expect(localStorage.getItem(STORAGE_KEY)).toBe(stored)
    expect(getStorageFailure()).toBe('read')
  })

  // Сбой узнаётся по отсутствию состояния, а не по причине: отказ без причины (reject(undefined)) иначе
  // сошёл бы за успех, и стор молча перестал бы сохранять без предупреждения.
  test('warns about a read failure that has no reason', async () => {
    vi.spyOn(keyValueStorage, 'getItem').mockRejectedValueOnce(undefined)
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    onTestFinished(() => {
      useItemsStore.persist.clearStorage()
    })

    await useItemsStore.persist.rehydrate()

    expect(getStorageFailure()).toBe('read')
  })

  // Стор, который не прочитал запись, ничего не сохраняет: о нём предупреждают, даже если раньше не записался другой.
  test('warns about a read failure before a write failure of another store', async () => {
    const useOtherStore = createItemsStore('tilla-test-other-items')
    await useItemsStore.persist.rehydrate()
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    vi.spyOn(keyValueStorage, 'setItem').mockRejectedValueOnce(new Error('Client error'))
    vi.spyOn(keyValueStorage, 'getItem').mockRejectedValueOnce(new Error('DeviceStorage did not answer'))
    onTestFinished(() => {
      useOtherStore.persist.clearStorage()
    })

    useItemsStore.getState().add('new')
    await expect.poll(getStorageFailure).toBe('write')
    await useOtherStore.persist.rehydrate()

    expect(getStorageFailure()).toBe('read')
  })

  // Медленная первая запись сохранилась уже после отказа второй: последние изменения не записаны, и предупреждение
  // остаётся.
  test('keeps the warning when only an outdated write saves after all', async () => {
    await useItemsStore.persist.rehydrate()
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    let answer: () => void = () => undefined
    const request = new Promise<void>((resolve) => {
      answer = resolve
    })
    const setItem = vi
      .spyOn(keyValueStorage, 'setItem')
      .mockRejectedValueOnce(new StorageTimeoutError(request))
      .mockRejectedValueOnce(new Error('Client error'))
    const { add } = useItemsStore.getState()

    add('first')
    await expect.poll(getStorageFailure).toBe('write')
    add('second')
    await expect.poll(() => setItem.mock.settledResults.length).toBe(2)

    answer()
    await new Promise((resolve) => setTimeout(resolve))

    expect(getStorageFailure()).toBe('write')
  })

  // DeviceStorage не обещает выполнять запросы по порядку: запись после сброса ждёт удаления,
  // иначе удаление, выполненное позже, стёрло бы новые данные.
  test('writes after the record is removed, not before', async () => {
    await useItemsStore.persist.rehydrate()
    const calls: string[] = []
    let finishRemoval: () => void = () => undefined
    vi.spyOn(keyValueStorage, 'removeItem').mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finishRemoval = () => {
            calls.push('remove')
            resolve()
          }
        }),
    )
    vi.spyOn(keyValueStorage, 'setItem').mockImplementation(() => {
      calls.push('set')
    })

    useItemsStore.persist.clearStorage()
    useItemsStore.getState().add('new')
    expect(calls).toStrictEqual([])

    finishRemoval()

    await expect.poll(() => calls).toStrictEqual(['remove', 'set'])
  })

  // Медленная запись (больше 3 секунд) всё же сохранилась: предупреждение о сбое снимается.
  test('clears the warning when a slow write saves after all', async () => {
    await useItemsStore.persist.rehydrate()
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    let answer: () => void = () => undefined
    const request = new Promise<void>((resolve) => {
      answer = resolve
    })
    vi.spyOn(keyValueStorage, 'setItem').mockRejectedValueOnce(new StorageTimeoutError(request))

    useItemsStore.getState().add('new')
    await expect.poll(getStorageFailure).toBe('write')

    answer()

    await expect.poll(getStorageFailure).toBeUndefined()
  })

  // DeviceStorage не обещает выполнять запросы по порядку: следующая запись ждёт ответа на текущую.
  // Ожидающую запись заменяет более новая: в хранилище нужно только последнее состояние.
  test('sends one write at a time and skips a stale one', async () => {
    await useItemsStore.persist.rehydrate()
    let finishWrite: () => void = () => undefined
    const setItem = vi.spyOn(keyValueStorage, 'setItem').mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finishWrite = resolve
        }),
    )
    const { add } = useItemsStore.getState()

    add('first')
    add('second')
    add('third')
    expect(setItem).toHaveBeenCalledOnce()

    finishWrite()

    await expect.poll(() => localStorage.getItem(STORAGE_KEY)).toContain('third')
    expect(setItem).toHaveBeenCalledTimes(2)
  })

  // Отказ прежней записи ничего не теряет: следом идёт более новая. «Повторить» здесь записал бы старое состояние.
  test('does not warn about a failed write that a newer one replaces', async () => {
    await useItemsStore.persist.rehydrate()
    const report = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    let finishWrite: () => void = () => undefined
    const setItem = vi
      .spyOn(keyValueStorage, 'setItem')
      .mockRejectedValueOnce(new Error('Client error'))
      .mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            finishWrite = resolve
          }),
      )
    const { add } = useItemsStore.getState()

    add('first')
    add('second')
    await expect.poll(() => setItem.mock.calls.length).toBe(2)

    expect(report).toHaveBeenCalledOnce()
    expect(getStorageFailure()).toBeUndefined()
    finishWrite()
  })

  // Очередь не заканчивается вместе с первой записью: третья ждёт вторую, иначе прежнее состояние могло бы лечь
  // поверх нового.
  test('waits for the queued write too', async () => {
    await useItemsStore.persist.rehydrate()
    const finishWrites: (() => void)[] = []
    const setItem = vi.spyOn(keyValueStorage, 'setItem').mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          finishWrites.push(resolve)
        }),
    )
    const { add } = useItemsStore.getState()

    add('first')
    add('second')
    finishWrites[0]?.()
    await expect.poll(() => setItem.mock.calls.length).toBe(2)
    await new Promise((resolve) => setTimeout(resolve))

    add('third')
    await new Promise((resolve) => setTimeout(resolve))
    expect(setItem).toHaveBeenCalledTimes(2)

    finishWrites[1]?.()
    await expect.poll(() => setItem.mock.calls.length).toBe(3)
    finishWrites[2]?.()
  })

  // Иначе запись, выполненная после удаления, вернула бы данные, которые пользователь сбросил.
  test('removes the record after the write in progress', async () => {
    await useItemsStore.persist.rehydrate()
    const calls: string[] = []
    let finishWrite: () => void = () => undefined
    vi.spyOn(keyValueStorage, 'setItem').mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finishWrite = () => {
            calls.push('set')
            resolve()
          }
        }),
    )
    vi.spyOn(keyValueStorage, 'removeItem').mockImplementation(() => {
      calls.push('remove')
    })

    useItemsStore.getState().add('new')
    useItemsStore.persist.clearStorage()
    expect(calls).toStrictEqual([])

    finishWrite()

    await expect.poll(() => calls).toStrictEqual(['set', 'remove'])
  })

  // После сбоя записи стор изменился: «Повторить» не должен записать прежнее состояние поверх нового.
  test('does not let retry overwrite a newer write with the failed one', async () => {
    await useItemsStore.persist.rehydrate()
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    vi.spyOn(keyValueStorage, 'setItem').mockRejectedValueOnce(new Error('Client error'))
    const { add } = useItemsStore.getState()

    add('first')
    await expect.poll(getStorageFailure).toBe('write')

    add('second')
    void retryFailedWrites()

    await expect.poll(getStorageFailure).toBeUndefined()
    expect(localStorage.getItem(STORAGE_KEY)).toContain('second')
  })

  // Не записались два стора: предупреждение одно на оба, и «Повторить» пишет последнее состояние каждого,
  // а не только первого.
  test('retries the failed writes of every store', async () => {
    const otherKey = 'tilla-test-other-items'
    const useOtherStore = createItemsStore(otherKey)
    await useItemsStore.persist.rehydrate()
    await useOtherStore.persist.rehydrate()
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const setItem = vi
      .spyOn(keyValueStorage, 'setItem')
      .mockRejectedValueOnce(new Error('Client error'))
      .mockRejectedValueOnce(new Error('Client error'))
    onTestFinished(() => {
      useOtherStore.persist.clearStorage()
    })
    useItemsStore.getState().add('first')
    useOtherStore.getState().add('second')
    await expect.poll(() => setItem.mock.settledResults.length).toBe(2)
    expect(getStorageFailure()).toBe('write')
    expect(localStorage.getItem(otherKey)).toBeNull()

    void retryFailedWrites()

    await expect.poll(getStorageFailure).toBeUndefined()
    expect(localStorage.getItem(STORAGE_KEY)).toBe(JSON.stringify({ state: { items: ['first'] }, version: 1 }))
    expect(localStorage.getItem(otherKey)).toBe(JSON.stringify({ state: { items: ['second'] }, version: 1 }))
  })

  // Один стор не прочитал запись, другой не записался и после «Повторить»: предупреждение говорит о записи, пока
  // она не пройдёт. Ни новый неудачный повтор, ни новое несохранённое изменение не возвращают текст о чтении даже
  // на мгновение: несохранённое осталось, и скринридер озвучил бы подменённый текст.
  test('keeps warning about the write that retry did not save until it is saved', async () => {
    const useOtherStore = createItemsStore('tilla-test-other-items')
    await useItemsStore.persist.rehydrate()
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    vi.spyOn(keyValueStorage, 'getItem').mockRejectedValueOnce(new Error('DeviceStorage did not answer'))
    onTestFinished(() => {
      useOtherStore.persist.clearStorage()
    })
    await useOtherStore.persist.rehydrate()
    // Клиент отклоняет запись, два повтора и запись следующего изменения.
    const setItem = vi.spyOn(keyValueStorage, 'setItem')
    for (let attempt = 0; attempt < 4; attempt += 1) {
      setItem.mockRejectedValueOnce(new Error('Client error'))
    }
    useItemsStore.getState().add('first')
    await expect.poll(() => setItem.mock.settledResults).toHaveLength(1)
    await retryFailedWrites()
    expect(getStorageFailure()).toBe('write')
    const shown: unknown[] = []
    onTestFinished(
      subscribeToStorageFailure(() => {
        shown.push(getStorageFailure())
      }),
    )

    await retryFailedWrites()
    useItemsStore.getState().add('second')
    await expect.poll(() => setItem.mock.settledResults).toHaveLength(4)

    expect(shown).toStrictEqual([])
    expect(getStorageFailure()).toBe('write')

    useItemsStore.getState().add('third')

    await expect.poll(getStorageFailure).toBe('read')
  })

  // localStorage переполнен: он отказывает сразу, и неудачный повтор снова ждёт следующего нажатия. Отказов
  // ограниченное число, чтобы повторы без остановки завалили проверку, а не подвесили её.
  test('writes once per retry when localStorage keeps failing', async () => {
    await useItemsStore.persist.rehydrate()
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const setItem = vi.spyOn(keyValueStorage, 'setItem')
    for (let attempt = 0; attempt < 10; attempt += 1) {
      setItem.mockImplementationOnce(() => {
        throw new DOMException('Quota exceeded', 'QuotaExceededError')
      })
    }

    useItemsStore.getState().add('new')
    void retryFailedWrites()

    expect(setItem).toHaveBeenCalledTimes(2)
    expect(getStorageFailure()).toBe('write')
  })
})
