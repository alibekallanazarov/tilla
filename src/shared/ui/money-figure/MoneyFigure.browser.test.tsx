import { expect, onTestFinished, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { page } from 'vitest/browser'

import { MoneyFigure } from './MoneyFigure'

// Сумма в карточке на экране 320px: 256px — ширина содержимого карточки.
async function renderInNarrowCard(value: number) {
  await page.viewport(320, 640)
  onTestFinished(async () => {
    // Размер окна тестов по умолчанию.
    await page.viewport(414, 896)
  })
  const screen = await render(<MoneyFigure value={value} />)
  screen.container.style.width = '256px'
  await document.fonts.ready

  return screen
}

// Четвёрка — самая широкая цифра шрифта.
test.for([4_444_444_444, 44_444_444_444, 444_444_444_444, 4_444_444_444_444])(
  'fits %d in a card on a narrow screen',
  async (value) => {
    const screen = await renderInNarrowCard(value)

    const figure = screen.container.querySelector('p')
    expect(figure?.textContent).toContain('444')
    expect(figure?.scrollWidth).toBe(figure?.clientWidth)
  },
)

// Сумма упала с 13 цифр до 4: число считает вниз, и пока на экране ещё длинное число, оно набрано мелким кеглем.
test('fits the long sum it still shows while counting down to a short one', async () => {
  const screen = await renderInNarrowCard(4_444_444_444_444)
  // Кадры остановлены: видно первое состояние анимации.
  vi.useFakeTimers({ toFake: ['cancelAnimationFrame', 'performance', 'requestAnimationFrame'] })

  await screen.rerender(<MoneyFigure value={4444} />)

  const figure = screen.container.querySelector('p')
  expect(figure?.textContent).toMatch(/444\s444\s444/u)
  expect(figure?.scrollWidth).toBe(figure?.clientWidth)
})
