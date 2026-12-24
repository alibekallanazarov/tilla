import { expect, onTestFinished, test } from 'vitest'
import { render } from 'vitest-browser-react'
import { page } from 'vitest/browser'

import { MoneyFigure } from './MoneyFigure'

// 256px — ширина содержимого карточки на экране 320px. Четвёрка — самая широкая цифра шрифта.
test.for([4_444_444_444, 44_444_444_444, 444_444_444_444, 4_444_444_444_444])(
  'fits %d in a card on a narrow screen',
  async (value) => {
    await page.viewport(320, 640)
    onTestFinished(async () => {
      // Размер окна тестов по умолчанию.
      await page.viewport(414, 896)
    })

    const screen = await render(<MoneyFigure value={value} />)
    screen.container.style.width = '256px'
    await document.fonts.ready

    const figure = screen.container.querySelector('p')
    expect(figure?.textContent).toContain('444')
    expect(figure?.scrollWidth).toBe(figure?.clientWidth)
  },
)
