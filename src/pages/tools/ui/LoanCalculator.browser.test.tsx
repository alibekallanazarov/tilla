import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'

import { useDebtStore, type Debt } from '~/entities/debt'
import { useTransactionStore } from '~/entities/transaction'

import { useCalculatorStore } from '../model/store'
import { LoanCalculator } from './LoanCalculator'

beforeEach(() => {
  vi.setSystemTime(new Date(2026, 11, 15))
  useCalculatorStore.getState().reset()
  useDebtStore.getState().reset()
  useTransactionStore.getState().reset()
})

function addDebt(debt: Partial<Omit<Debt, 'id'>> = {}): void {
  useDebtStore.getState().addDebt({
    endMonth: '2027-12',
    lender: 'Банк',
    payment: 2_000_000,
    paymentDay: 20,
    rate: 24,
    type: 'credit',
    ...debt,
  })
}

// Кредит по умолчанию (50 млн под 24 % на 24 месяца), добавленный в долги: аннуитет 2 643 555 с января 2027.
const ADDED_LOAN = {
  endMonth: '2028-12',
  payment: 2_643_555,
  rate: 24,
  startMonth: '2027-01',
  type: 'credit',
} as const

function addIncome(amount: number, date = '2026-12-05'): void {
  useTransactionStore.getState().addTransaction({ amount, categoryId: 'salary', date, note: '', type: 'income' })
}

function DebtsScreen() {
  return <h1>Debts</h1>
}

// Суммы форматируются с неразрывными пробелами: суммы в таблице сверяются по цифрам.
function digitsOf(text: null | string): string {
  return (text ?? '').replaceAll(/\s/g, '')
}

// Текст вывода о нагрузке: проценты отделены неразрывным пробелом.
function dstiText(element: Element): string {
  return element.textContent.replaceAll(/\s/gu, ' ')
}

// Строка текущих платежей — ссылка на список долгов: калькулятор рендерится внутри роутера.
async function renderCalculator() {
  const rootRoute = createRootRoute()
  const router = createRouter({
    history: createMemoryHistory(),
    routeTree: rootRoute.addChildren([
      createRoute({ component: LoanCalculator, getParentRoute: () => rootRoute, path: '/' }),
      createRoute({ component: DebtsScreen, getParentRoute: () => rootRoute, path: '/debts' }),
    ]),
  })

  return render(<RouterProvider router={router} />)
}

// 50 млн под 24 % на 24 месяца. Аннуитет: 24 платежа по 2 643 554,86 — это 63 445 317, из них 13 445 317 сверх
// кредита. Убывающие платежи: проценты 1 млн в первый месяц и на 41 667 меньше в каждый следующий, всего 12,5 млн.
test('shows the monthly payment, the overpayment and the total of the loan', async () => {
  const screen = await renderCalculator()

  const payment = screen.getByText('Ежемесячный платёж', { exact: false }).element().closest('.card')
  await expect.poll(() => digitsOf(payment?.querySelector('p.font-display')?.textContent ?? '')).toBe('2643555сум')
  expect([...(payment?.querySelectorAll('dl > div') ?? [])].map((row) => digitsOf(row.textContent))).toStrictEqual([
    'Переплата13445317сум',
    'Всеговыплат63445317сум',
  ])
  const overpayment = screen.getByRole('rowgroup').filter({ hasText: 'Переплата' })
  expect(digitsOf(overpayment.element().textContent)).toBe('Переплата1344531712500000')
  // Последний убывающий платёж: 2 083 333 долга и 2 % от них.
  const lastPayment = screen.getByRole('rowgroup').filter({ hasText: 'Последний платёж' })
  expect(digitsOf(lastPayment.element().textContent)).toBe('Последнийплатёж26435552125000')
})

test('recalculates both schedules when the loan amount changes', async () => {
  const screen = await renderCalculator()
  const firstPayment = screen.getByRole('rowgroup').filter({ hasText: 'Первый платёж' })

  await expect.poll(() => digitsOf(firstPayment.element().textContent)).toBe('Первыйплатёж26435553083333')

  await screen.getByRole('textbox', { name: 'Сумма кредита, сум' }).fill('1000000')

  // 1 млн под 24 % на 24 месяца: аннуитет 52 871, первый дифференцированный платёж 61 667.
  await expect.poll(() => digitsOf(firstPayment.element().textContent)).toBe('Первыйплатёж5287161667')
})

test('recalculates the payments when the rate is changed from the keyboard', async () => {
  const screen = await renderCalculator()
  const firstPayment = screen.getByRole('rowgroup').filter({ hasText: 'Первый платёж' })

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
  const screen = await renderCalculator()
  const hint = screen.getByText('Досрочное погашение выгоднее всего', { exact: false })

  // Проценты первого месяца — 1 млн из платежа 2 643 555.
  await expect.element(hint).toMatchTextContent('В первом аннуитетном платеже 38 % уходит на проценты.')

  await screen.getByRole('textbox', { name: 'Сумма кредита, сум' }).click()
  await userEvent.tab()
  await expect.element(screen.getByRole('slider', { name: 'Ставка, годовых' })).toHaveFocus()

  await userEvent.keyboard('{Home}')

  await expect.element(hint).not.toBeInTheDocument()
})

test('names both payment rows in full', async () => {
  const screen = await renderCalculator()

  await expect.element(screen.getByText('Первый платёж')).toBeVisible()
  await expect.element(screen.getByText('Последний платёж')).toBeVisible()
})

// Видимый срок сокращён («24 мес.»), а скринридер читает его полностью.
test('announces the term in full words', async () => {
  const screen = await renderCalculator()

  await expect.element(screen.getByRole('slider', { name: 'Срок' })).toHaveAttribute('aria-valuetext', '24 месяца')
})

test('warns when the payment takes more than half of the income', async () => {
  const screen = await renderCalculator()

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
  useCalculatorStore.getState().update('loan', { months })
  useCalculatorStore.getState().setIncome(income)
  const screen = await renderCalculator()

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
  const screen = await renderCalculator()

  await screen.getByRole('textbox', { name: 'Ваш доход в месяц, сум' }).fill(income)

  await expect.element(screen.getByText('Норма Центрального банка: не больше 50', { exact: false })).toBeVisible()
  await expect.element(screen.getByText('Первый убывающий платёж занимает', { exact: false })).toBeVisible()
})

// Доход по умолчанию 8 млн: 33 % по аннуитету и 38,5 % по первому убывающему платежу.
test('does not warn about the differentiated payment within the norm', async () => {
  const screen = await renderCalculator()

  await expect.element(screen.getByText('Норма Центрального банка: не больше 50', { exact: false })).toBeVisible()
  await expect.element(screen.getByText('Первый убывающий платёж занимает', { exact: false })).not.toBeInTheDocument()
})

test('takes the income of this month from the budget', async () => {
  addIncome(5_000_000)
  addIncome(3_000_000, '2026-11-05')
  const screen = await renderCalculator()

  await expect.element(screen.getByRole('textbox', { name: 'Ваш доход в месяц, сум' })).toHaveValue('5 000 000')
  await expect.element(screen.getByText('Доход этого месяца из бюджета.')).toBeVisible()
})

// Доход из бюджета ниже минимума поля берётся как есть, выше максимума — максимум поля: поле не показывает
// ошибку без ввода.
test.for([
  [500_000, '500 000'],
  [2_000_000_000, '1 000 000 000'],
] as const)('shows the budget income %i without an error', async ([budgetIncome, shown]) => {
  addIncome(budgetIncome)
  const screen = await renderCalculator()
  const income = screen.getByRole('textbox', { name: 'Ваш доход в месяц, сум' })

  await expect.element(income).toHaveValue(shown)
  await expect.element(income).not.toHaveAttribute('aria-invalid', 'true')
})

// Доля долгов та же, что на главном экране: 400 тыс. из 500 тыс. — 80 %.
test('counts the debt load from a budget income below the field minimum', async () => {
  addIncome(500_000)
  addDebt({ payment: 400_000 })
  const screen = await renderCalculator()

  const status = screen.getByRole('status').filter({ hasText: 'Остальные долги' })
  await expect.poll(() => dstiText(status.element())).toContain('Остальные долги уже занимают 80 % дохода')
})

test('shows the new budget income while the calculator stays open', async () => {
  addIncome(5_000_000)
  const screen = await renderCalculator()
  const income = screen.getByRole('textbox', { name: 'Ваш доход в месяц, сум' })

  await expect.element(income).toHaveValue('5 000 000')

  addIncome(1_000_000)

  await expect.element(income).toHaveValue('6 000 000')
})

test('asks to record the income when the budget has none this month', async () => {
  const screen = await renderCalculator()
  const income = screen.getByRole('textbox', { name: 'Ваш доход в месяц, сум' })

  await expect.element(income).toHaveValue('8 000 000')
  await expect.element(screen.getByText('Запишите доход в бюджете, и он появится здесь.')).toBeVisible()

  await income.fill('9000000')

  await expect.element(screen.getByText('Запишите доход в бюджете, и он появится здесь.')).not.toBeInTheDocument()
})

// 50 млн под 24 % на 24 месяца: аннуитет 2 643 555. С долгом 2 млн в месяц при доходе 8 млн — 58 %.
test('adds the payments of current debts to the new payment', async () => {
  addDebt()
  const screen = await renderCalculator()

  const debts = screen.getByRole('link', { exact: false, name: 'Текущие платежи по долгам' })
  await expect.element(debts).toBeVisible()
  expect(dstiText(debts.element())).toBe('Текущие платежи по долгам2 000 000 сум')
  const status = screen.getByRole('status').filter({ hasText: 'долги займут' })
  await expect.element(status).toBeVisible()
  expect(dstiText(status.element())).toBe(
    'Вместе с аннуитетным платежом долги займут 58 % дохода. ' +
      'Это выше нормы Центрального банка в 50 %. Банк может отказать: уменьшите сумму или увеличьте срок.',
  )
})

// С долгом 1 млн: 46 % по аннуитету, 51 % по первому убывающему платежу (3 083 333).
test('adds the payments of current debts to the first differentiated payment', async () => {
  addDebt({ payment: 1_000_000 })
  const screen = await renderCalculator()

  const status = screen.getByRole('status').filter({ hasText: 'долги займут' })
  await expect.element(status).toBeVisible()
  expect(dstiText(status.element())).toBe(
    'Вместе с аннуитетным платежом долги займут 46 % дохода. Норма Центрального банка: не больше 50 %. ' +
      'Вместе с первым убывающим платежом долги займут 51 % дохода, это выше нормы. ' +
      'Банк может отказать: выберите аннуитет, уменьшите сумму или увеличьте срок.',
  )
})

// Сумма сложилась из записанных долгов: строка ведёт к ним, в том числе с клавиатуры.
test('opens the debts from the row of their payments', async () => {
  addDebt()
  const screen = await renderCalculator()
  const debts = screen.getByRole('link', { exact: false, name: 'Текущие платежи по долгам' })

  await expect.element(debts).toBeVisible()
  debts.element().focus()
  await userEvent.keyboard('{Enter}')

  await expect.element(screen.getByRole('heading', { name: 'Debts' })).toBeVisible()
})

// Долги сами выше нормы: сумма и срок нового кредита нагрузку в неё не вернут, совет — сначала выплатить их.
// 4,5 млн из 8 млн — 56 %.
test('advises to pay off the debts when they alone are above the norm', async () => {
  addDebt({ payment: 4_500_000 })
  const screen = await renderCalculator()

  const status = screen.getByRole('status').filter({ hasText: 'долги займут' })
  await expect.element(status).toBeVisible()
  expect(dstiText(status.element())).toBe(
    'Вместе с аннуитетным платежом долги займут 89 % дохода. Остальные долги уже занимают 56 % дохода, ' +
      'это выше нормы Центрального банка в 50 %. Банк может отказать: сначала выплатите их.',
  )
})

// Записан и сам расчёт: все записанные долги занимают 89 %, а 56 % — доля долгов без него.
test('does not count the loan added to the debts among the other debts', async () => {
  addDebt(ADDED_LOAN)
  addDebt({ payment: 4_500_000 })
  const screen = await renderCalculator()

  const status = screen.getByRole('status').filter({ hasText: 'долги займут' })
  await expect.element(status).toBeVisible()
  expect(dstiText(status.element())).toContain(
    'Вместе с аннуитетным платежом долги займут 89 % дохода. Остальные долги уже занимают 56 % дохода',
  )
})

// 50 млн на 24 месяца с января 2027: под 24 % аннуитет 2 643 554,86, без процентов — 2 083 333,33.
test.for([
  [24, '/debts/new?endMonth=2028-12&payment=2643555&rate=24&startMonth=2027-01&type=credit'],
  [0, '/debts/new?endMonth=2028-12&payment=2083333&rate=0&startMonth=2027-01&type=credit'],
] as const)('passes the loan at a %i%% rate to the new debt form', async ([rate, href]) => {
  useCalculatorStore.getState().update('loan', { rate })
  const screen = await renderCalculator()

  await expect.element(screen.getByRole('link', { name: 'Добавить в долги' })).toHaveAttribute('href', href)
})

// Добавленный кредит уже есть среди долгов: вывод тот же, что до добавления. С другой суммой это новый кредит:
// 40 млн — аннуитет 2 114 844, вместе с записанным 59 % от 8 млн.
test('counts the loan added to the debts once until its amount changes', async () => {
  addDebt(ADDED_LOAN)
  const screen = await renderCalculator()
  const status = screen.getByRole('status').filter({ hasText: 'дохода' })
  const debts = screen.getByRole('link', { exact: false, name: 'Текущие платежи по долгам' })

  await expect.element(debts).toBeVisible()
  expect(dstiText(debts.element())).toBe('Текущие платежи по долгам2 643 555 сум')
  expect(dstiText(status.element())).toBe(
    'Аннуитетный платёж занимает 33 % дохода. Норма Центрального банка: не больше 50 %.',
  )

  await screen.getByRole('textbox', { name: 'Сумма кредита, сум' }).fill('40000000')

  await expect
    .poll(() => dstiText(status.element()))
    .toContain('Вместе с аннуитетным платежом долги займут 59 % дохода.')
})

// Кредит добавлен, и с ним есть долг 1 млн: 46 % по аннуитету, 51 % по первому убывающему платежу (3 083 333),
// который заменяет аннуитетный, а не прибавляется к нему.
test('replaces the payment of the added loan with the first differentiated payment', async () => {
  addDebt({ payment: 1_000_000 })
  addDebt(ADDED_LOAN)
  const screen = await renderCalculator()

  const status = screen.getByRole('status').filter({ hasText: 'долги займут' })
  await expect.element(status).toBeVisible()
  expect(dstiText(status.element())).toBe(
    'Вместе с аннуитетным платежом долги займут 46 % дохода. Норма Центрального банка: не больше 50 %. ' +
      'Вместе с первым убывающим платежом долги займут 51 % дохода, это выше нормы. ' +
      'Банк может отказать: выберите аннуитет, уменьшите сумму или увеличьте срок.',
  )
})

// Выше нормы сам добавленный кредит, а не другие долги: совет о его сумме и сроке, как до добавления.
test('advises to change the added loan when only it is above the norm', async () => {
  addDebt(ADDED_LOAN)
  useCalculatorStore.getState().setIncome(4_000_000)
  const screen = await renderCalculator()

  const status = screen.getByRole('status').filter({ hasText: 'дохода' })
  await expect.element(status).toBeVisible()
  expect(dstiText(status.element())).toBe(
    'Аннуитетный платёж занимает 66 % дохода. Это выше нормы Центрального банка в 50 %. ' +
      'Банк может отказать: уменьшите сумму или увеличьте срок.',
  )
})

// Долг с другими условиями — не этот кредит: 2 643 555 дважды из 8 млн — 66 %.
test.for([
  ['kind', { type: 'microloan' }],
  ['payment', { payment: 2_643_556 }],
  ['first month', { startMonth: undefined }],
  ['last month', { endMonth: '2028-11' }],
  ['rate', { rate: 24.1 }],
] as const)('adds the payment to a debt with another %s', async ([, debt]) => {
  addDebt({ ...ADDED_LOAN, ...debt })
  const screen = await renderCalculator()

  const status = screen.getByRole('status').filter({ hasText: 'долги займут' })
  await expect.element(status).toBeVisible()
  expect(dstiText(status.element())).toContain('долги займут 66 % дохода')
})

// Платежей по долгу с прошедшим сроком больше нет: нагрузку он не увеличивает.
test('leaves out debts whose term has ended', async () => {
  addDebt({ endMonth: '2026-11' })
  const screen = await renderCalculator()

  await expect.element(screen.getByText('Аннуитетный платёж занимает 33', { exact: false })).toBeVisible()
  await expect.element(screen.getByText('Текущие платежи по долгам')).not.toBeInTheDocument()
})

// Калькулятор открыт в полночь: последний платёж был вчера, и нагрузка считается уже без него.
test('leaves out a debt whose term ended while the calculator was open', async () => {
  vi.setSystemTime(new Date(2026, 11, 31))
  addDebt({ endMonth: '2026-12', paymentDay: 31 })
  const screen = await renderCalculator()
  const debts = screen.getByText('Текущие платежи по долгам')
  await expect.element(debts).toBeVisible()

  vi.setSystemTime(new Date(2027, 0, 1))
  await screen.getByRole('textbox', { name: 'Сумма кредита, сум' }).fill('1000000')

  await expect.element(debts).not.toBeInTheDocument()
})
