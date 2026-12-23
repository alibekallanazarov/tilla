import { afterEach, expect, test, vi } from 'vitest'

import { useThemeStore } from '~/shared/config'
import {
  getTelegramLanguageCode,
  initTelegram,
  isLowPerformanceDevice,
  markAppReady,
  setTelegramTheme,
} from '~/shared/lib/telegram'

// Отдельный файл: модуль запуска выполняется один раз. Запуск идёт как в Telegram, хранилище — localStorage.
vi.mock(import('~/shared/lib/telegram'), { spy: true })

afterEach(() => {
  delete document.documentElement.dataset.reduceMotion
})

// Сохранённая тема применяется до первой отрисовки и ready(): иначе при запуске мелькала бы другая палитра.
// Языка в хранилище нет: он берётся из Telegram. На слабом устройстве анимаций меньше.
test('starts with the saved theme, the Telegram language and less motion on a slow device', async () => {
  const root = document.createElement('div')
  root.id = 'root'
  document.body.append(root)
  localStorage.setItem('tilla-theme', JSON.stringify({ state: { theme: 'telegram' }, version: 1 }))
  vi.mocked(initTelegram).mockReturnValue(true)
  vi.mocked(getTelegramLanguageCode).mockReturnValue('ru')
  vi.mocked(isLowPerformanceDevice).mockReturnValue(true)
  const order: string[] = []
  vi.mocked(setTelegramTheme).mockImplementation((theme) => {
    order.push(`theme ${theme}${root.querySelector('h1') ? ' after render' : ''}`)
  })
  vi.mocked(markAppReady).mockImplementation(() => {
    order.push('ready')
  })

  await import('./main')
  useThemeStore.getState().setTheme('app')

  expect(order).toEqual(['theme telegram', 'ready', 'theme app after render'])
  expect(document.documentElement.lang).toBe('ru')
  expect(document.documentElement.dataset.reduceMotion).toBe('true')
})
