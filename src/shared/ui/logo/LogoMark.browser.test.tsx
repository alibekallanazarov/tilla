import { afterEach, expect, test } from 'vitest'
import { render } from 'vitest-browser-react'
import { commands } from 'vitest/browser'

import { LogoMark } from './LogoMark'

// Цвета клиента Telegram, которые связывает SDK: кнопка и текст на ней.
const BUTTON = 'rgb(82, 136, 193)'
const BUTTON_TEXT = 'rgb(255, 255, 255)'

afterEach(() => {
  document.documentElement.removeAttribute('data-telegram')
  document.documentElement.removeAttribute('style')
})

// Цвет переменной темы, каким его вычисляет браузер.
function colorOf(variable: string): string {
  const probe = document.createElement('span')
  probe.style.color = `var(${variable})`
  document.body.append(probe)
  const { color } = getComputedStyle(probe)
  probe.remove()

  return color
}

async function renderLogoParts() {
  const screen = await render(<LogoMark />)
  const [coin, portal] = [...screen.container.querySelectorAll('circle, path')].map(
    (part) => getComputedStyle(part).fill,
  )

  return { coin, portal }
}

// Цвет CSS в записи #rrggbb, как в favicon.svg: палитра задана в oklch, в sRGB её переводит холст.
function toHex(color = ''): string {
  const context = document.createElement('canvas').getContext('2d')
  if (!context) {
    return ''
  }

  context.fillStyle = color
  context.fillRect(0, 0, 1, 1)
  const [red = 0, green = 0, blue = 0] = context.getImageData(0, 0, 1, 1).data

  return `#${[red, green, blue].map((channel) => channel.toString(16).padStart(2, '0')).join('')}`
}

// В палитре приложения знак золотой, даже когда цвета клиента связаны.
test('keeps the app colors outside the Telegram theme', async () => {
  document.documentElement.style.setProperty('--tg-theme-button-color', BUTTON)
  document.documentElement.style.setProperty('--tg-theme-button-text-color', BUTTON_TEXT)

  const { coin, portal } = await renderLogoParts()

  expect(coin).not.toBe(BUTTON)
  expect(portal).not.toBe(BUTTON_TEXT)
})

// У знака свои переменные цвета (--color-brand в index.css): с акцентом палитры их связывает только это равенство.
test('paints the coin in the accent of the palette and the portal in the text color on it', async () => {
  await expect(renderLogoParts()).resolves.toEqual({
    coin: colorOf('--accent'),
    portal: colorOf('--accent-foreground'),
  })
})

// Значок вкладки — отдельный файл с цветами в #rrggbb: смена акцента или контура знака его не меняет.
// Файл читает сервер тестов: по адресу /favicon.svg у Vitest свой значок.
test('draws the same sign in the same colors as the favicon', async () => {
  const favicon = new DOMParser().parseFromString(await commands.readFile('public/favicon.svg'), 'image/svg+xml')
  const outlineOf = (path: Element | null) => path?.getAttribute('d')?.replaceAll(/\s+/g, '')

  const screen = await render(<LogoMark />)
  const [coin, portal] = [...screen.container.querySelectorAll('circle, path')]

  expect(favicon.querySelector('circle')?.getAttribute('fill')).toBe(toHex(coin && getComputedStyle(coin).fill))
  expect(favicon.querySelector('path')?.getAttribute('fill')).toBe(toHex(portal && getComputedStyle(portal).fill))
  expect(outlineOf(favicon.querySelector('path'))).toBe(outlineOf(portal ?? null))
})

// В теме Telegram монета — цвет кнопки клиента, портал — текст на ней.
test('follows the Telegram button colors in the Telegram theme', async () => {
  document.documentElement.toggleAttribute('data-telegram', true)
  document.documentElement.style.setProperty('--tg-theme-button-color', BUTTON)
  document.documentElement.style.setProperty('--tg-theme-button-text-color', BUTTON_TEXT)

  await expect(renderLogoParts()).resolves.toEqual({ coin: BUTTON, portal: BUTTON_TEXT })
})
