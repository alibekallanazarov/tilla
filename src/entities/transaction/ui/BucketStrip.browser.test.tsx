import { expect, test } from 'vitest'
import { render } from 'vitest-browser-react'

import type { MonthSummary } from '../lib/stats'
import { BucketStrip } from './BucketStrip'

// Доля от дохода и сумма каждой строки в порядке списка: необходимое, желания, сбережения, остаток.
// Суммы содержат неразрывные пробелы, поэтому сверяется textContent.
async function renderedBuckets(input: Pick<MonthSummary, 'balance' | 'buckets' | 'income'>) {
  const screen = await render(<BucketStrip isDetailed summary={summary(input)} />)
  const definitions = screen.getByRole('definition')

  await expect.element(definitions.first()).toBeVisible()

  return definitions.elements().map((dd) => [...dd.children].map((line) => line.textContent.replaceAll(/\s/gu, ' ')))
}

function summary(input: Pick<MonthSummary, 'balance' | 'buckets' | 'income'>): MonthSummary {
  return { ...input, byCategory: [], expenses: input.buckets.needs + input.buckets.wants + input.buckets.savings }
}

test('shows the unspent balance apart from savings', async () => {
  const buckets = await renderedBuckets({
    balance: 250_000,
    buckets: { needs: 600_000, savings: 50_000, wants: 100_000 },
    income: 1_000_000,
  })

  expect(buckets).toStrictEqual([
    ['60 % / 50 %', '600 000 сум'],
    ['10 % / 30 %', '100 000 сум'],
    ['5 % / 20 %', '50 000 сум'],
    ['25 %', '250 000 сум'],
  ])
})

test('shows only shares without details', async () => {
  const buckets = { needs: 500_000, savings: 200_000, wants: 300_000 }
  const screen = await render(<BucketStrip summary={summary({ balance: 0, buckets, income: 1_000_000 })} />)

  const definitions = screen.getByRole('definition')
  await expect.element(definitions.first()).toBeVisible()

  expect(definitions.elements().map((dd) => dd.textContent.replaceAll(/\s/gu, ' '))).toStrictEqual([
    '50 % / 50 %',
    '30 % / 30 %',
    '20 % / 20 %',
  ])
  await expect.element(screen.getByText('Жильё, еда', { exact: false })).not.toBeInTheDocument()
})

// Платёж по любому долгу, и по рассрочке, — категория «Долги» из необходимого: подсказка называет её так же.
test('names the debts among the needs', async () => {
  const buckets = { needs: 500_000, savings: 200_000, wants: 300_000 }
  const screen = await render(<BucketStrip isDetailed summary={summary({ balance: 0, buckets, income: 1_000_000 })} />)

  await expect.element(screen.getByText('Жильё, еда, коммуналка, долги')).toBeVisible()
})

test('does not take an overspent balance from savings', async () => {
  const buckets = await renderedBuckets({
    balance: -250_000,
    buckets: { needs: 900_000, savings: 50_000, wants: 300_000 },
    income: 1_000_000,
  })

  expect(buckets).toStrictEqual([
    ['90 % / 50 %', '900 000 сум'],
    ['30 % / 30 %', '300 000 сум'],
    ['5 % / 20 %', '50 000 сум'],
  ])
})

test('asks for income when the month has none', async () => {
  const screen = await render(
    <BucketStrip
      summary={summary({ balance: -100_000, buckets: { needs: 100_000, savings: 0, wants: 0 }, income: 0 })}
    />,
  )

  await expect
    .element(screen.getByText('Добавьте доход за этот месяц, чтобы сравнить расходы с правилом 50/30/20.'))
    .toBeVisible()
  await expect.element(screen.getByRole('definition')).not.toBeInTheDocument()
})
