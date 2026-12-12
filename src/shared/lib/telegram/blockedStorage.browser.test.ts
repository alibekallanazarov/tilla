import { expect, test, vi } from 'vitest'

import { keyValueStorage } from './index'

// Вне Telegram: SDK не подменяется, в браузере теста нет параметров запуска Telegram.
// Отдельный файл: среда определяется при первом обращении к хранилищу и запоминается в модуле,
// поэтому заблокированное хранилище должно встретиться раньше любого другого вызова.

// Чтение отвечает «записи нет», а отказ записи получает вызывающий код: safePersist сообщает о нём пользователю.
test('reads nothing and reports the failed write when the browser storage is blocked', async () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new DOMException('Access denied', 'SecurityError')
  })
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('Quota exceeded', 'QuotaExceededError')
  })

  // Первое обращение к хранилищу определяет и среду: SDK Telegram тоже читает запрещённое хранилище.
  expect(await keyValueStorage.getItem('key')).toBeNull()
  expect(() => keyValueStorage.setItem('key', 'value')).toThrow('Quota exceeded')
})
