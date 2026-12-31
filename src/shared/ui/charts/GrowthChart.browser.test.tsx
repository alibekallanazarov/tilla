import { expect, test } from 'vitest'
import { render } from 'vitest-browser-react'

import { createNumberFormatters } from '~/shared/lib/format'

import { GrowthChart } from './GrowthChart'

// Подпись оси с единицей отличает деления от подписей годов под графиком.
function formatAxis(value: number) {
  return `${String(Math.round(value))} сум`
}

test.for([
  { balance: 338, expected: ['400 сум', '200 сум', '0 сум'], name: 'rounds the top up to a value with a whole half' },
  // Вклад в несколько сумов: у верха 3 половина 1,5 подписалась бы как «2», у верха 15 — 7,5 как «8».
  { balance: 3, expected: ['4 сум', '2 сум', '0 сум'], name: 'keeps the half whole when the top is 3 sums' },
  { balance: 15, expected: ['16 сум', '8 сум', '0 сум'], name: 'keeps the half whole when the top is 15 sums' },
  // Без денег верх оси условный, и его делениям нечего показывать.
  { balance: 0, expected: ['0 сум'], name: 'shows only zero when there is no money' },
])('$name', async ({ balance, expected }) => {
  const points = [0, 1, 2].map((year) => ({ balance, contributed: balance, year }))

  const screen = await render(<GrowthChart formatAxis={formatAxis} label="График" points={points} />)

  await expect.element(screen.getByRole('img', { name: 'График' })).toBeVisible()
  const labels = screen
    .getByText(/ сум$/)
    .elements()
    .map((element) => element.textContent)
  expect(labels).toStrictEqual(expected)
})

// Подписи сокращены до десятых, как в приложении: у верха 2,5 млрд половина 1,25 подписалась бы неверно, «1,3».
test('labels the middle of the axis exactly', async () => {
  const points = [0, 1].map((year) => ({ balance: 2_100_000_000, contributed: 0, year }))
  const { compact } = createNumberFormatters('ru', {
    currency: 'сум',
    units: { billion: 'млрд', million: 'млн', thousand: 'тыс.', trillion: 'трлн' },
  })

  const screen = await render(<GrowthChart formatAxis={compact} label="График" points={points} />)

  await expect.element(screen.getByText('3 млрд')).toBeVisible()
  await expect.element(screen.getByText('1,5 млрд')).toBeVisible()
})

// Кратный год рядом с последним не подписан: «20» и «21» на узком экране слились бы в «2021».
test.for([
  { expected: ['0', '2', '4', '6', '8', '10'], lastYear: 10 },
  { expected: ['0', '4', '8', '12', '17'], lastYear: 17 },
  { expected: ['0', '5', '10', '15', '21'], lastYear: 21 },
])('keeps the year labels apart for $lastYear years', async ({ expected, lastYear }) => {
  const points = Array.from({ length: lastYear + 1 }, (_, year) => ({ balance: 100, contributed: 100, year }))

  const screen = await render(<GrowthChart formatAxis={formatAxis} label="График" points={points} />)

  await expect.element(screen.getByRole('img', { name: 'График' })).toBeVisible()
  const years = screen
    .getByText(/^\d+$/)
    .elements()
    .map((element) => element.textContent)
  expect(years).toStrictEqual(expected)
})
