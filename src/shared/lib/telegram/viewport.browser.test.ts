import { emitEvent, mockTelegramEnv } from '@tma.js/sdk-react'
import { beforeAll, expect, test } from 'vitest'

import { initTelegram, mountViewport } from './index'

// Настоящий SDK, подменён только клиент: имена переменных --tg-viewport-* задаёт SDK, и подмена SDK их не знает.
// Приложение запускается в клиенте один раз на файл, как при настоящем запуске: повторную привязку переменных
// SDK отклоняет.
beforeAll(async () => {
  mockTelegramEnv({
    launchParams: new URLSearchParams({
      tgWebAppPlatform: 'ios',
      tgWebAppThemeParams: JSON.stringify({ bg_color: '#ffffff' }),
      tgWebAppVersion: '9.0',
    }),
    // Ответы клиента на запросы viewport.mount(): безопасные области (Mini Apps 8.0) и размеры окна.
    onEvent: ({ name }) => {
      if (name === 'web_app_request_safe_area') {
        emitEvent('safe_area_changed', { bottom: 34, left: 0, right: 0, top: 47 })
      }

      if (name === 'web_app_request_content_safe_area') {
        emitEvent('content_safe_area_changed', { bottom: 0, left: 0, right: 0, top: 46 })
      }

      if (name === 'web_app_request_viewport') {
        emitEvent('viewport_changed', { height: 600, is_expanded: true, is_state_stable: true, width: 375 })
      }
    },
  })
  initTelegram()
  await mountViewport()
})

// Длина, какой её вычисляет браузер: отступ пробника с тем же выражением, что у экрана.
function lengthOf(expression: string): string {
  const probe = document.createElement('div')
  probe.style.paddingTop = expression
  document.body.append(probe)
  const { paddingTop } = getComputedStyle(probe)
  probe.remove()

  return paddingTop
}

// Сверху — вырез устройства и элементы управления Telegram вместе, снизу — безопасная область устройства.
test('pads the screen by the safe areas the client reports', () => {
  expect(lengthOf('var(--safe-top)')).toBe('93px')
  expect(lengthOf('var(--safe-bottom)')).toBe('34px')
})

test('follows the safe areas when the client changes them', async () => {
  emitEvent('content_safe_area_changed', { bottom: 0, left: 0, right: 0, top: 0 })
  emitEvent('safe_area_changed', { bottom: 0, left: 0, right: 0, top: 0 })

  await expect.poll(() => lengthOf('var(--safe-top)')).toBe('0px')
  expect(lengthOf('var(--safe-bottom)')).toBe('0px')
})
