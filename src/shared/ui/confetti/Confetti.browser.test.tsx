import { afterEach, expect, test } from 'vitest'
import { render } from 'vitest-browser-react'

import { Confetti } from './Confetti'

// Залп идёт 1,8 с, частицы стартуют с задержкой до 0,3 с.
const FALL_TIMEOUT_MS = 4000

function centerOf(element: Element) {
  const { height, width, x, y } = element.getBoundingClientRect()

  return { x: x + width / 2, y: y + height / 2 }
}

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

// Частица повёрнута на случайный угол, и этот поворот не должен менять направление падения.
test('drops every piece straight down', async () => {
  const getLayer = await renderOnScreen()
  const pieces = [...(getLayer()?.children ?? [])]

  expect(pieces).not.toHaveLength(0)
  for (const piece of pieces) {
    const start = centerOf(piece)
    for (const animation of piece.getAnimations()) {
      animation.finish()
    }
    const end = centerOf(piece)

    expect(end.x).toBeCloseTo(start.x, 0)
    expect(end.y).toBeGreaterThan(window.innerHeight)
  }
})

test('disappears after the pieces fall', async () => {
  const getLayer = await renderOnScreen()

  expect(getLayer()).not.toBeNull()
  await expect.poll(getLayer, { timeout: FALL_TIMEOUT_MS }).toBeNull()
})
