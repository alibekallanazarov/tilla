import { afterEach, expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'

import { AnimatedNumber } from './AnimatedNumber'

const format = (value: number): string => String(Math.round(value))

afterEach(() => {
  delete document.documentElement.dataset.reduceMotion
})

test('shows the new value at once when motion is reduced', async () => {
  document.documentElement.dataset.reduceMotion = 'true'
  const screen = await render(<AnimatedNumber format={format} value={0} />)

  await screen.rerender(<AnimatedNumber format={format} value={1000} />)

  // Без анимации промежуточных значений нет: новое видно сразу после отрисовки.
  expect(screen.container.textContent).toBe('1000')
})

// Кадры и время анимации подменены: проверка не зависит от загрузки браузера, в котором идут тесты.
test('counts up to the new value through intermediate numbers', async () => {
  vi.useFakeTimers({ toFake: ['cancelAnimationFrame', 'performance', 'requestAnimationFrame'] })
  const screen = await render(<AnimatedNumber durationMs={500} format={format} value={0} />)

  await screen.rerender(<AnimatedNumber durationMs={500} format={format} value={1000} />)

  const shown = (): number => Number(screen.container.textContent)

  // На середине анимации видно промежуточное число; кадры дальше не идут, пока время стоит.
  vi.advanceTimersByTime(250)
  await expect.poll(shown).toSatisfy((value: number) => value > 0 && value < 1000)

  // Последний кадр после окончания времени анимации ставит точное значение.
  vi.advanceTimersByTime(300)
  await expect.element(screen.getByText('1000')).toBeVisible()
})
