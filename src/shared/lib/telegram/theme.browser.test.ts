import { emitEvent, mockTelegramEnv } from '@tma.js/sdk-react'
import { beforeAll, expect, test } from 'vitest'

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
// Цвета секций, вторичного текста и разделителей: клиент присылает их с Mini Apps 6.10 и 7.6.
const SECTION_COLORS = {
  section_bg_color: '#1e2c3a',
  section_separator_color: '#0d1620',
  subtitle_text_color: '#8b9bab',
} as const

// Что приложение передало клиенту: последние параметры каждого метода.
const calls = new Map<string, unknown>()

// Приложение запускается в клиенте один раз на файл, как при настоящем запуске: повторный вызов SDK отклоняет
// (переменные CSS темы уже связаны).
beforeAll(() => {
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
})

// Цвет переменной темы, каким его вычисляет браузер: rgb(…) у цветов клиента, oklch(…) у палитры приложения.
function colorOf(variable: string): string {
  const probe = document.createElement('span')
  probe.style.color = `var(${variable})`
  document.body.append(probe)
  const { color } = getComputedStyle(probe)
  probe.remove()

  return color
}

// Цвет клиента (#rrggbb) в записи, в которой его возвращает getComputedStyle.
function rgb(hex: string): string {
  const channels = [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16))

  return `rgb(${channels.join(', ')})`
}

test('follows the theme of the client as soon as it changes', async () => {
  setTelegramTheme('telegram')
  expect(document.documentElement.dataset.theme).toBe('dark')

  emitEvent('theme_changed', { theme_params: LIGHT_THEME })

  await expect.poll(() => document.documentElement.dataset.theme).toBe('light')
  expect(calls.get('web_app_set_background_color')).toEqual({ color: LIGHT_THEME.secondary_bg_color })
  expect(calls.get('web_app_setup_main_button')).toMatchObject({ color: LIGHT_THEME.button_color })
})

// Блок :root[data-telegram] в src/app/styles/index.css читает переменные --tg-theme-*, которые ставит SDK. Тема
// приходит событием: SDK помнит тему прежнего теста. Он дополняет тему, а не заменяет её, поэтому цвета секций
// приходят здесь же, после проверки запасных цветов.
test('takes the neutral colors and the accent from the client theme and keeps the status colors', async () => {
  const statusColors = () => ['--danger', '--success', '--warning'].map((variable) => colorOf(variable))
  emitEvent('theme_changed', { theme_params: DARK_THEME })
  await expect.poll(() => document.documentElement.dataset.theme).toBe('dark')
  setTelegramTheme('app')
  const appStatusColors = statusColors()

  setTelegramTheme('telegram')

  expect({
    accent: colorOf('--accent'),
    accentText: colorOf('--accent-foreground'),
    background: colorOf('--background'),
    link: colorOf('--link'),
    overlay: colorOf('--overlay'),
    placeholder: colorOf('--field-placeholder'),
    secondaryText: colorOf('--muted'),
    section: colorOf('--surface'),
    text: colorOf('--foreground'),
  }).toEqual({
    accent: rgb(DARK_THEME.button_color),
    accentText: rgb(DARK_THEME.button_text_color),
    background: rgb(DARK_THEME.secondary_bg_color),
    link: rgb(DARK_THEME.link_color),
    overlay: rgb(DARK_THEME.bg_color),
    placeholder: rgb(DARK_THEME.hint_color),
    secondaryText: rgb(DARK_THEME.hint_color),
    section: rgb(DARK_THEME.bg_color),
    text: rgb(DARK_THEME.text_color),
  })
  // Три разных цвета палитры: без переменной пробник взял бы цвет текста страницы, и равенство ничего бы не значило.
  expect(new Set(appStatusColors).size).toBe(3)
  expect(statusColors()).toEqual(appStatusColors)

  emitEvent('theme_changed', { theme_params: { ...DARK_THEME, ...SECTION_COLORS } })

  await expect.poll(() => colorOf('--surface')).toBe(rgb(SECTION_COLORS.section_bg_color))
  expect(colorOf('--muted')).toBe(rgb(SECTION_COLORS.subtitle_text_color))
  expect(colorOf('--separator')).toBe(rgb(SECTION_COLORS.section_separator_color))
  expect(colorOf('--overlay')).toBe(rgb(DARK_THEME.bg_color))
})
