import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'

import { useDebtStore, type Debt } from '~/entities/debt'
import { useTransactionStore } from '~/entities/transaction'

import { useCalculatorStore } from '../model/store'
import { InstallmentCalculator } from './InstallmentCalculator'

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

// Вывод о нагрузке отличается от значения слайдера по тексту: у значения тоже role="status".
const DSTI_STATUS = { hasText: 'дохода' }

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
      createRoute({ component: InstallmentCalculator, getParentRoute: () => rootRoute, path: '/' }),
    ]),
  })

  return render(<RouterProvider router={router} />)
}

// 6 млн за наличные или 12 платежей по 650 тыс.: 7,8 млн в рассрочку, наценка 1,8 млн, 51,4 % годовых.
test('shows the yearly rate, the total and the markup of the installment', async () => {
  const screen = await renderCalculator()

  await expect.element(screen.getByText('51,4 %')).toBeVisible()
  await expect.element(screen.getByText('7 800 000 сум')).toBeVisible()
  await expect.element(screen.getByText('1 800 000 сум')).toBeVisible()
  await expect.element(screen.getByText('30 % от цены')).toBeVisible()
  await expect.element(screen.getByText('Сравните эту ставку со ставкой кредита.', { exact: false })).toBeVisible()
})

// 12 платежей по 500 тыс. — ровно цена, по 400 тыс. — меньше её: платы за деньги нет, ставка не называется.
test.for(['500000', '400000'])('says there is no overpayment for a payment of %s', async (payment) => {
  const screen = await renderCalculator()

  await screen.getByRole('textbox', { name: 'Платёж в месяц, сум' }).fill(payment)

  await expect.element(screen.getByText('Переплаты нет')).toBeVisible()
  await expect.element(screen.getByText('Сумма в рассрочку не больше цены за наличные.')).toBeVisible()
  await expect.element(screen.getByText('Наценка')).not.toBeInTheDocument()
})

// 12 платежей по 650 тыс. при цене 6,5 млн: наценка 1,3 млн, 20 % цены.
test('recalculates the markup when the price changes', async () => {
  const screen = await renderCalculator()

  await screen.getByRole('textbox', { name: 'Цена за наличные, сум' }).fill('6500000')

  await expect.element(screen.getByText('1 300 000 сум')).toBeVisible()
  await expect.element(screen.getByText('20 % от цены')).toBeVisible()
})

// За один месяц платёж 1,1 млн при цене 1 млн: 10 % в месяц, 120 % годовых.
test('counts the rate of a one-month installment set from the keyboard', async () => {
  useCalculatorStore.getState().update('installment', { payment: 1_100_000, price: 1_000_000 })
  const screen = await renderCalculator()
  const term = screen.getByRole('slider', { name: 'Срок' })

  // Слайдер срока идёт сразу за полем платежа; Home ставит минимум, 1 месяц.
  await screen.getByRole('textbox', { name: 'Платёж в месяц, сум' }).click()
  await userEvent.tab()
  await expect.element(term).toHaveFocus()
  await userEvent.keyboard('{Home}')

  await expect.element(term).toHaveAttribute('aria-valuetext', '1 месяц')
  await expect.element(screen.getByText('120 %')).toBeVisible()
  await expect.element(screen.getByText('10 % от цены')).toBeVisible()
})

// 12 платежей по 300 тыс. при цене 1 млн: наценка 2,6 млн, больше самой цены.
test('shows a rate above 100% when the markup exceeds the price', async () => {
  useCalculatorStore.getState().update('installment', { payment: 300_000, price: 1_000_000 })
  const screen = await renderCalculator()

  await expect.element(screen.getByText('342,3 %')).toBeVisible()
  await expect.element(screen.getByText('260 % от цены')).toBeVisible()
})

// 12 платежей по 501 тыс. при цене 6 млн: наценка 12 тыс., 0,2 % цены. «1 %» завысил бы её в пять раз.
test('shows a small markup without rounding it up to one percent', async () => {
  useCalculatorStore.getState().update('installment', { payment: 501_000 })
  const screen = await renderCalculator()

  await expect.element(screen.getByText('12 000 сум')).toBeVisible()
  await expect.element(screen.getByText('0,2 % от цены')).toBeVisible()
})

// Доход по умолчанию 8 млн: платёж 650 тыс. — 8 %.
test('counts the installment payment in the debt load', async () => {
  const screen = await renderCalculator()

  const status = screen.getByRole('status').filter(DSTI_STATUS)
  await expect.element(status).toBeVisible()
  expect(dstiText(status.element())).toBe(
    'Платёж рассрочки занимает 8 % дохода. Норма Центрального банка: не больше 50 %.',
  )
})

// С долгом 2 млн в месяц: (2 000 000 + 650 000) / 8 000 000 — 33 %.
test('adds the payments of current debts to the installment payment', async () => {
  addDebt()
  const screen = await renderCalculator()

  const status = screen.getByRole('status').filter(DSTI_STATUS)
  await expect.element(status).toBeVisible()
  expect(dstiText(status.element())).toBe(
    'Вместе с платежом рассрочки долги займут 33 % дохода. Норма Центрального банка: не больше 50 %.',
  )
})

// Рассрочка по умолчанию (12 платежей по 650 тыс.) добавлена в долги: вывод тот же, что до добавления.
test('counts the installment added to the debts once', async () => {
  addDebt({ endMonth: '2027-12', payment: 650_000, rate: 51.4, startMonth: '2027-01', type: 'installment' })
  const screen = await renderCalculator()

  const status = screen.getByRole('status').filter(DSTI_STATUS)
  await expect.element(status).toBeVisible()
  expect(dstiText(status.element())).toBe(
    'Платёж рассрочки занимает 8 % дохода. Норма Центрального банка: не больше 50 %.',
  )
})

// Расчёт со ставкой выше 100 % (342,3 %) или без переплаты уходит в форму со ставкой 0, и долг сохраняется с ней:
// калькулятор узнаёт его и по такой ставке. Вывод тот же, что без долга: 300 тыс. из 8 млн — 4 %, 500 тыс. — 6 %.
test.for([
  { name: 'at a rate above 100%', payment: 300_000, price: 1_000_000, share: '4 %' },
  { name: 'without overpayment', payment: 500_000, price: 6_000_000, share: '6 %' },
])('counts once an installment added without a rate ($name)', async ({ payment, price, share }) => {
  useCalculatorStore.getState().update('installment', { payment, price })
  addDebt({ endMonth: '2027-12', payment, rate: 0, startMonth: '2027-01', type: 'installment' })
  const screen = await renderCalculator()

  const status = screen.getByRole('status').filter(DSTI_STATUS)
  await expect.element(status).toBeVisible()
  expect(dstiText(status.element())).toBe(
    `Платёж рассрочки занимает ${share} дохода. Норма Центрального банка: не больше 50 %.`,
  )
})

// При доходе 1 млн платёж 650 тыс. — 65 %. Платёж вводят, а не считают из цены и срока: нагрузку снижает только
// меньший платёж, поэтому совет называет его, на любом сроке.
test.for([12, 36])('advises a smaller payment at a %i-month term', async (months) => {
  useCalculatorStore.getState().update('installment', { months })
  useCalculatorStore.getState().setIncome(1_000_000)
  const screen = await renderCalculator()

  const status = screen.getByRole('status').filter(DSTI_STATUS)
  await expect.element(status).toMatchTextContent('Платёж рассрочки занимает 65')
  await expect
    .element(status)
    .toMatchTextContent('Платёж может оказаться не по силам: выберите рассрочку с меньшим платежом.')
})

// Долги сами выше нормы: никакой новый платёж нагрузку в неё не вернёт. 4,5 млн из 8 млн — 56 %.
test('advises to pay off the debts when they alone are above the norm', async () => {
  addDebt({ payment: 4_500_000 })
  const screen = await renderCalculator()

  const status = screen.getByRole('status').filter(DSTI_STATUS)
  await expect.element(status).toBeVisible()
  expect(dstiText(status.element())).toBe(
    'Вместе с платежом рассрочки долги займут 64 % дохода. Остальные долги уже занимают 56 % дохода, ' +
      'это выше нормы Центрального банка в 50 %. Сначала выплатите их.',
  )
})

// Цена, платёж и срок с января 2027. Ставка 0, если она выше 100 % (342,3 %) или переплаты нет.
test.for([
  [6_000_000, 650_000, 12, '/debts/new?endMonth=2027-12&payment=650000&rate=51.4&startMonth=2027-01&type=installment'],
  [1_000_000, 300_000, 12, '/debts/new?endMonth=2027-12&payment=300000&rate=0&startMonth=2027-01&type=installment'],
  [6_000_000, 500_000, 12, '/debts/new?endMonth=2027-12&payment=500000&rate=0&startMonth=2027-01&type=installment'],
  // Не целое число лет: через конец года меняется и номер месяца.
  [1_000_000, 1_050_000, 1, '/debts/new?endMonth=2027-01&payment=1050000&rate=60&startMonth=2027-01&type=installment'],
] as const)(
  'passes the installment to the new debt form (price %i, payment %i, months %i)',
  async ([price, payment, months, href]) => {
    useCalculatorStore.getState().update('installment', { months, payment, price })
    const screen = await renderCalculator()

    await expect.element(screen.getByRole('link', { name: 'Добавить в долги' })).toHaveAttribute('href', href)
  },
)
