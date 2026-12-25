import { afterEach, expect, test } from 'vitest'
import { render } from 'vitest-browser-react'

import { Confetti } from './Confetti'

// Залп идёт 1,8 с, частицы стартуют с задержкой до 0,3 с.
const FALL_TIMEOUT_MS = 4000

// Экран длиннее окна и появляется с анимацией, как экраны в RootLayout.
async function renderOnScreen() {
  const screen = await render(
    <div className="h-[200vh] motion-safe:animate-screen-in">
      <Confetti />
    </div>,
  )

  return () => screen.container.querySelector('[aria-hidden]')
}

afterEach(() => {
  delete document.documentElement.dataset.reduceMotion
})

test('stays away when motion is reduced', async () => {
  document.documentElement.dataset.reduceMotion = 'true'

  const getLayer = await renderOnScreen()

  expect(getLayer()).toBeNull()
})

test('falls within the viewport, not the whole screen', async () => {
  const getLayer = await renderOnScreen()

  // После анимации появления экран не должен становиться контейнером слоя: тогда слой вырос бы до 200vh.
  await expect.poll(() => getLayer()?.getBoundingClientRect().height).toBe(window.innerHeight)
})

test('disappears after the pieces fall', async () => {
  const getLayer = await renderOnScreen()

  expect(getLayer()).not.toBeNull()
  await expect.poll(getLayer, { timeout: FALL_TIMEOUT_MS }).toBeNull()
})
