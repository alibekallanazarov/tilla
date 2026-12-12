import { expect, test, vi } from 'vitest'

import { useThemeStore } from '~/shared/config'
import { initTelegram, isLowPerformanceDevice, markAppReady, setTelegramTheme } from '~/shared/lib/telegram'

// Отдельный файл: модуль запуска выполняется один раз. Запуск идёт как в Telegram, хранилище — localStorage.
vi.mock(import('~/shared/lib/telegram'), { spy: true })

// Сохранённая тема применяется до первой отрисовки и ready(): иначе при запуске мелькала бы другая палитра.
test('applies the saved theme before the first screen and follows its change', async () => {
  const root = document.createElement('div')
  root.id = 'root'
  document.body.append(root)
  localStorage.setItem('tilla-theme', JSON.stringify({ state: { theme: 'telegram' }, version: 1 }))
  vi.mocked(initTelegram).mockReturnValue(true)
  vi.mocked(isLowPerformanceDevice).mockReturnValue(false)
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
})
