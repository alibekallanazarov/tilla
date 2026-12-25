import { beforeEach, expect, test } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'

import { useCalculatorStore } from '../model/store'
import { CompoundCalculator } from './CompoundCalculator'

beforeEach(() => {
  useCalculatorStore.getState().reset()
})

// Суммы форматируются с неразрывными пробелами: строка сверяется по цифрам.
function digitsOf(element: Element | null | undefined): string {
  return element?.textContent.replaceAll(/\s/gu, '') ?? ''
}

// Без пополнений 5 млн под 24 % годовых за год с ежемесячной капитализацией: 5 000 000 × 1,02¹² = 6 341 209.
test('shows the final balance, own money and the interest', async () => {
  useCalculatorStore.getState().update('compound', { monthly: 0, period: 1, rate: 24 })
  const screen = await render(<CompoundCalculator />)

  const result = screen.getByText('Через 1 год').element().closest('.card')
  await expect.poll(() => digitsOf(result?.querySelector('p.font-display'))).toBe('6341209сум')
  expect([...(result?.querySelectorAll('dl > div') ?? [])].map(digitsOf)).toStrictEqual([
    'Вложено5000000сум',
    'Проценты+1341209сум',
  ])
  // Правило 72: 72 / 24.
  expect(digitsOf(screen.getByText('удваиваются', { exact: false }).element())).toBe(
    'Правило72:приставке24%деньгиудваиваютсяпримерноза3года',
  )
})

test('counts own contributions from the starting amount and monthly top-ups', async () => {
  const screen = await render(<CompoundCalculator />)

  // 5 млн сразу и 1 млн в месяц 10 лет: 5 000 000 + 120 × 1 000 000. Локатор нормализует неразрывные пробелы.
  await expect.element(screen.getByText('125 000 000 сум', { exact: true })).toBeVisible()

  await screen.getByRole('textbox', { name: 'Пополнение в месяц, сум' }).fill('0')

  await expect.element(screen.getByText('5 000 000 сум', { exact: true })).toBeVisible()
})

test('says money does not grow at a zero rate', async () => {
  const screen = await render(<CompoundCalculator />)
  const rate = screen.getByRole('slider', { name: 'Ставка по вкладу, годовых' })

  await screen.getByRole('textbox', { name: 'Пополнение в месяц, сум' }).click()
  await userEvent.tab()
  await userEvent.keyboard('{Home}')

  await expect.element(rate).toHaveFocus()
  await expect.element(screen.getByText('деньги не растут', { exact: false })).toBeVisible()
  await expect.element(screen.getByText('удваиваются', { exact: false })).not.toBeInTheDocument()
})
