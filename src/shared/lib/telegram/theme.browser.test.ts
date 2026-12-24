import { emitEvent, mockTelegramEnv } from '@tma.js/sdk-react'
import { expect, test } from 'vitest'

import { initTelegram, setTelegramTheme } from './index'

// Настоящий SDK, подменён только клиент: порядок, в котором SDK сообщает о новой теме, подмена SDK не повторяет.
const DARK_THEME = {
  bg_color: '#17212b',
  button_color: '#5288c1',
  button_text_color: '#ffffff',
  hint_color: '#708499',
  link_color: '#6ab3f3',
  secondary_bg_color: '#232e3c',
  text_color: '#f5f5f5',
} as const
const LIGHT_THEME = {
  bg_color: '#ffffff',
  button_color: '#40a7e3',
  button_text_color: '#ffffff',
  hint_color: '#999999',
  link_color: '#168acd',
  secondary_bg_color: '#f1f1f1',
  text_color: '#000000',
} as const

test('follows the theme of the client as soon as it changes', async () => {
  const calls = new Map<string, unknown>()
  mockTelegramEnv({
    launchParams: new URLSearchParams({
      tgWebAppPlatform: 'android',
      tgWebAppThemeParams: JSON.stringify(DARK_THEME),
      tgWebAppVersion: '9.0',
    }),
    onEvent: ({ name, params }) => {
      calls.set(name, params)
    },
  })
  initTelegram()
  setTelegramTheme('telegram')
  expect(document.documentElement.dataset.theme).toBe('dark')

  emitEvent('theme_changed', { theme_params: LIGHT_THEME })

  await expect.poll(() => document.documentElement.dataset.theme).toBe('light')
  expect(calls.get('web_app_set_background_color')).toEqual({ color: LIGHT_THEME.secondary_bg_color })
  expect(calls.get('web_app_setup_main_button')).toMatchObject({ color: LIGHT_THEME.button_color })
})
