import { expect, test, vi } from 'vitest'

import { getTelegramFirstName, getTelegramLanguageCode, initTelegram, isTelegramEnv } from './index'

// Отдельный файл: среда определяется при первом обращении и запоминается в модуле.
// Мост Telegram есть (isTMA отвечает true), а параметров запуска нет: SDK не может их прочитать.
const sdk = vi.hoisted(() => ({
  init: vi.fn(),
  isTMA: vi.fn(() => true),
  retrieveLaunchParams: vi.fn((): never => {
    throw new Error('Unable to retrieve launch parameters')
  }),
}))

vi.mock(import('@tma.js/sdk-react'), () => sdk as unknown as typeof import('@tma.js/sdk-react'))

test('starts in browser mode when the Telegram bridge has no launch parameters', () => {
  expect(isTelegramEnv()).toBe(false)
  expect(initTelegram()).toBe(false)
  expect(sdk.init).not.toHaveBeenCalled()
  expect(getTelegramFirstName()).toBeUndefined()
  expect(getTelegramLanguageCode()).toBeUndefined()
})
