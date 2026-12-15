import { expect, test } from 'vitest'
import { render } from 'vitest-browser-react'

import { GrowthChart } from './GrowthChart'

// Подпись оси с единицей отличает деления от подписей годов под графиком.
function formatAxis(value: number) {
  return `${String(Math.round(value))} сум`
}

test.for([
  { balance: 338, expected: ['400 сум', '200 сум', '0 сум'], name: 'rounds the top up to a value with a whole half' },
  // Без денег верх оси был бы 1, а его половина 0,5 после округления — тоже «1».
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
