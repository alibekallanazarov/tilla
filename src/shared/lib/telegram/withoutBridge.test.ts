import { expect, test, vi } from 'vitest'

import { getTelegramFirstName, initTelegram, isTelegramEnv } from './index'

// Отдельный файл: среда определяется при первом обращении и запоминается в модуле.
// Параметры запуска есть (адрес мини-приложения открыли в обычной вкладке), а клиента Telegram рядом нет:
// init() не может отправить ему сообщение и бросает ошибку (UnknownEnvError в @tma.js/bridge).
const sdk = vi.hoisted(() => ({
  init: vi.fn((): never => {
    throw new Error('Unknown environment')
  }),
  isTMA: vi.fn(() => true),
  retrieveLaunchParams: vi.fn(() => ({ tgWebAppData: { user: { first_name: 'Aziz' } } })),
}))

vi.mock(import('@tma.js/sdk-react'), () => sdk as unknown as typeof import('@tma.js/sdk-react'))

test('starts in browser mode when there is no Telegram client to answer', () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)

  expect(initTelegram()).toBe(false)

  expect(sdk.init).toHaveBeenCalledOnce()
  expect(isTelegramEnv()).toBe(false)
  expect(getTelegramFirstName()).toBeUndefined()
})
