import { afterEach, expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'

import { AnimatedNumber } from './AnimatedNumber'

const format = (value: number): string => String(Math.round(value))

// Формат, который запоминает все показанные числа: промежуточное число живёт один кадр, и в DOM его не застать.
function trackShown() {
  const shown: number[] = []
  const track = (value: number): string => {
    shown.push(value)

    return format(value)
  }

  return { shown, track }
}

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

test('counts on from the shown number when the value changes midway', async () => {
  vi.useFakeTimers({ toFake: ['cancelAnimationFrame', 'performance', 'requestAnimationFrame'] })
  const { shown, track } = trackShown()
  const screen = await render(<AnimatedNumber durationMs={500} format={track} value={0} />)
  await screen.rerender(<AnimatedNumber durationMs={500} format={track} value={1000} />)
  vi.advanceTimersByTime(250)
  await expect.poll(() => shown.at(-1)).toBeGreaterThan(500)
  const midway = shown.at(-1)

  await screen.rerender(<AnimatedNumber durationMs={500} format={track} value={2000} />)
  const before = shown.length
  vi.advanceTimersByTime(32)

  await expect.poll(() => shown.length).toBeGreaterThan(before)
  expect(Math.min(...shown.slice(before))).toBeGreaterThanOrEqual(midway ?? Infinity)
})

// Кадр получает время своего начала, а оно бывает раньше смены значения: счёт от времени смены начинался бы
// с числа вне диапазона, иногда с минусом.
test('never shows a number outside the range it counts through', async () => {
  const requestFrame = window.requestAnimationFrame.bind(window)
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) =>
    requestFrame(() => {
      callback(performance.now() - 30)
    }),
  )
  const { shown, track } = trackShown()
  const screen = await render(<AnimatedNumber durationMs={100} format={track} value={100} />)

  await screen.rerender(<AnimatedNumber durationMs={100} format={track} value={1000} />)

  await expect.element(screen.getByText('1000')).toBeVisible()
  expect(Math.min(...shown)).toBeGreaterThanOrEqual(100)
  expect(Math.max(...shown)).toBeLessThanOrEqual(1000)
})
