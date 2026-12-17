import { beforeEach, expect, test } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'

import { useCalculatorStore } from '../model/store'
import { LoanCalculator } from './LoanCalculator'

beforeEach(() => {
  useCalculatorStore.getState().reset()
})

// Суммы форматируются с неразрывными пробелами: строка таблицы сверяется по цифрам.
function digitsOf(text: null | string): string {
  return (text ?? '').replaceAll(/\s/g, '')
}

test('recalculates both schedules when the loan amount changes', async () => {
  const screen = await render(<LoanCalculator />)
  const firstPayment = screen.getByRole('row', { exact: false, name: 'Первый платёж' })

  await expect.poll(() => digitsOf(firstPayment.element().textContent)).toBe('Первыйплатёж26435553083333')

  await screen.getByRole('textbox', { name: 'Сумма кредита, сум' }).fill('1000000')

  // 1 млн под 24 % на 24 месяца: аннуитет 52 871, первый дифференцированный платёж 61 667.
  await expect.poll(() => digitsOf(firstPayment.element().textContent)).toBe('Первыйплатёж5287161667')
})

test('recalculates the payments when the rate is changed from the keyboard', async () => {
  const screen = await render(<LoanCalculator />)
  const firstPayment = screen.getByRole('row', { exact: false, name: 'Первый платёж' })

  // Слайдер ставки идёт сразу за суммой кредита; Home ставит минимум, 0 %.
  await screen.getByRole('textbox', { name: 'Сумма кредита, сум' }).click()
  await userEvent.tab()
  await expect.element(screen.getByRole('slider', { name: 'Ставка, годовых' })).toHaveFocus()

  await userEvent.keyboard('{Home}')

  // Без процентов оба графика делят 50 млн поровну на 24 месяца: 2 083 333.
  await expect.poll(() => digitsOf(firstPayment.element().textContent)).toBe('Первыйплатёж20833332083333')
})

// Без процентов досрочное погашение ничего не экономит: совет о нём был бы неверным.
test('shows the early repayment hint only when the loan has interest', async () => {
  const screen = await render(<LoanCalculator />)
  const hint = screen.getByText('Досрочное погашение выгоднее всего', { exact: false })

  await expect.element(hint).toBeVisible()

  await screen.getByRole('textbox', { name: 'Сумма кредита, сум' }).click()
  await userEvent.tab()
  await expect.element(screen.getByRole('slider', { name: 'Ставка, годовых' })).toHaveFocus()

  await userEvent.keyboard('{Home}')

  await expect.element(hint).not.toBeInTheDocument()
})

test('names both payment rows in full', async () => {
  const screen = await render(<LoanCalculator />)

  await expect.element(screen.getByRole('rowheader', { name: 'Первый платёж' })).toBeVisible()
  await expect.element(screen.getByRole('rowheader', { name: 'Последний платёж' })).toBeVisible()
})

// Видимый срок сокращён («24 мес.»), а скринридер читает его полностью.
test('announces the term in full words', async () => {
  const screen = await render(<LoanCalculator />)

  await expect.element(screen.getByRole('slider', { name: 'Срок' })).toHaveAttribute('aria-valuetext', '24 месяца')
})

test('warns when the payment takes more than half of the income', async () => {
  const screen = await render(<LoanCalculator />)

  await expect.element(screen.getByText('Норма Центрального банка: не больше 50', { exact: false })).toBeVisible()

  await screen.getByRole('textbox', { name: 'Ваш доход в месяц, сум' }).fill('4000000')

  await expect.element(screen.getByText('Это выше нормы Центрального банка', { exact: false })).toBeVisible()
})

// На максимальном сроке совет «увеличьте срок» невыполним: остаётся уменьшить сумму (или выбрать аннуитет).
// 50 млн под 24 % на 240 месяцев: аннуитет около 1 009 тыс., первый убывающий платёж 1 208 333.
test.for([
  [24, 1_000_000, 'Банк может отказать: уменьшите сумму или увеличьте срок.'],
  [240, 1_000_000, 'Банк может отказать: уменьшите сумму.'],
  [24, 6_000_000, 'Банк может отказать: выберите аннуитет, уменьшите сумму или увеличьте срок.'],
  // 46 % по аннуитету, 55 % по первому убывающему платежу.
  [240, 2_200_000, 'Банк может отказать: выберите аннуитет или уменьшите сумму.'],
] as const)('suggests only what can be changed at a %i-month term (income %i)', async ([months, income, advice]) => {
  useCalculatorStore.getState().update('loan', { income, months })
  const screen = await render(<LoanCalculator />)

  const status = screen.getByRole('status').filter({ hasText: 'платёж занимает' })
  // Совет сверяется целым предложением: «…уменьшите сумму.» не совпадает с «…уменьшите сумму или увеличьте срок.».
  await expect.element(status).toMatchTextContent(advice)
})

// 50 млн под 24 % на 24 месяца: аннуитет 2 643 555, первый убывающий платёж 3 083 333.
test.for([
  // 2 643 555 / 5 250 000 = 50,4 %: на экране 50 %, это ещё норма.
  '5250000',
  // 44 % по аннуитету, но 51 % по первому убывающему платежу.
  '6000000',
])('warns about the first differentiated payment when only it is above the norm (income %s)', async (income) => {
  const screen = await render(<LoanCalculator />)

  await screen.getByRole('textbox', { name: 'Ваш доход в месяц, сум' }).fill(income)

  await expect.element(screen.getByText('Норма Центрального банка: не больше 50', { exact: false })).toBeVisible()
  await expect.element(screen.getByText('Первый убывающий платёж занимает', { exact: false })).toBeVisible()
})

// Доход по умолчанию 8 млн: 33 % по аннуитету и 38,5 % по первому убывающему платежу.
test('does not warn about the differentiated payment within the norm', async () => {
  const screen = await render(<LoanCalculator />)

  await expect.element(screen.getByText('Норма Центрального банка: не больше 50', { exact: false })).toBeVisible()
  await expect.element(screen.getByText('Первый убывающий платёж занимает', { exact: false })).not.toBeInTheDocument()
})
