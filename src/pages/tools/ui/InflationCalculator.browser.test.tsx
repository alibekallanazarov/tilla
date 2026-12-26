import { beforeEach, expect, test } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'

import { useCalculatorStore } from '../model/store'
import { InflationCalculator } from './InflationCalculator'

beforeEach(() => {
  useCalculatorStore.getState().reset()
})

// Суммы форматируются с неразрывными пробелами: текст сверяется по цифрам.
function digitsOf(text: null | string): string {
  return (text ?? '').replaceAll(/\s/g, '')
}

test('shows what today’s amount will be worth after inflation', async () => {
  const screen = await render(<InflationCalculator />)
  const worth = screen.getByText('будут стоить как', { exact: false })

  // 10 млн при инфляции 7 % через 10 лет: 10 000 000 / 1,07¹⁰ ≈ 5 083 493.
  await expect
    .poll(() => digitsOf(worth.element().textContent))
    .toBe('10000000сумчерез10летбудутстоитькак5083493сумсегодня')

  await screen.getByRole('textbox', { name: 'Сумма сегодня, сум' }).fill('20000000')

  await expect
    .poll(() => digitsOf(worth.element().textContent))
    .toBe('20000000сумчерез10летбудутстоитькак10166986сумсегодня')
})

test('recalculates the worth when the term is changed from the keyboard', async () => {
  const screen = await render(<InflationCalculator />)
  const worth = screen.getByText('будут стоить как', { exact: false })

  // Срок идёт за суммой и инфляцией; End ставит максимум, 30 лет.
  await screen.getByRole('textbox', { name: 'Сумма сегодня, сум' }).click()
  await userEvent.tab()
  await userEvent.tab()
  await expect.element(screen.getByRole('slider', { name: 'Срок' })).toHaveFocus()

  await userEvent.keyboard('{End}')

  // 10 млн через 30 лет при инфляции 7 %: 10 000 000 / 1,07³⁰ ≈ 1 313 671.
  await expect
    .poll(() => digitsOf(worth.element().textContent))
    .toBe('10000000сумчерез30летбудутстоитькак1313671сумсегодня')
})

test('recalculates the worth when the inflation is changed from the keyboard', async () => {
  const screen = await render(<InflationCalculator />)
  const worth = screen.getByText('будут стоить как', { exact: false })

  // Инфляция идёт сразу за суммой; стрелка добавляет один шаг, 0,5 %.
  await screen.getByRole('textbox', { name: 'Сумма сегодня, сум' }).click()
  await userEvent.tab()
  await expect.element(screen.getByRole('slider', { name: 'Инфляция в год' })).toHaveFocus()

  await userEvent.keyboard('{ArrowRight}')

  // 10 млн через 10 лет при инфляции 7,5 %: 10 000 000 / 1,075¹⁰ ≈ 4 851 939.
  await expect
    .poll(() => digitsOf(worth.element().textContent))
    .toBe('10000000сумчерез10летбудутстоитькак4851939сумсегодня')
})

// 5 083 493 из 10 000 000. Процент отделён неразрывным пробелом.
test('shows the share of the purchasing power that is kept', async () => {
  const screen = await render(<InflationCalculator />)

  await expect
    .element(screen.getByRole('progressbar', { name: 'Сохранённая покупательная способность' }))
    .toHaveAttribute('aria-valuetext', '51\u00a0%')
})
