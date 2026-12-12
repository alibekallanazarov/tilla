import { afterEach, expect, test } from 'vitest'
import { render } from 'vitest-browser-react'

import { LogoMark } from './LogoMark'

// Цвета клиента Telegram, которые связывает SDK: кнопка и текст на ней.
const BUTTON = 'rgb(82, 136, 193)'
const BUTTON_TEXT = 'rgb(255, 255, 255)'

afterEach(() => {
  document.documentElement.removeAttribute('data-telegram')
  document.documentElement.removeAttribute('style')
})

async function renderLogoParts() {
  const screen = await render(<LogoMark />)
  const [coin, portal] = [...screen.container.querySelectorAll('circle, path')].map(
    (part) => getComputedStyle(part).fill,
  )

  return { coin, portal }
}

// В палитре приложения знак золотой, даже когда цвета клиента связаны.
test('keeps the app colors outside the Telegram theme', async () => {
  document.documentElement.style.setProperty('--tg-theme-button-color', BUTTON)
  document.documentElement.style.setProperty('--tg-theme-button-text-color', BUTTON_TEXT)

  const { coin, portal } = await renderLogoParts()

  expect(coin).not.toBe(BUTTON)
  expect(portal).not.toBe(BUTTON_TEXT)
})

// В теме Telegram монета — цвет кнопки клиента, портал — текст на ней.
test('follows the Telegram button colors in the Telegram theme', async () => {
  document.documentElement.toggleAttribute('data-telegram', true)
  document.documentElement.style.setProperty('--tg-theme-button-color', BUTTON)
  document.documentElement.style.setProperty('--tg-theme-button-text-color', BUTTON_TEXT)

  await expect(renderLogoParts()).resolves.toEqual({ coin: BUTTON, portal: BUTTON_TEXT })
})
