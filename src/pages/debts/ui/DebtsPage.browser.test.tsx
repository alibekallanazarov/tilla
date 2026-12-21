import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'

import { useDebtStore, type Debt } from '~/entities/debt'

import { DebtsPage } from './DebtsPage'

function addDebt(debt: Partial<Omit<Debt, 'id'>> = {}): void {
  useDebtStore.getState().addDebt({
    endMonth: '2027-12',
    lender: 'Банк',
    payment: 1_000_000,
    paymentDay: 20,
    rate: 24,
    type: 'credit',
    ...debt,
  })
}

function NewDebtScreen() {
  return <h1>New debt</h1>
}

async function renderDebtsPage() {
  const rootRoute = createRootRoute()
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: ['/debts'] }),
    routeTree: rootRoute.addChildren([
      createRoute({ component: DebtsPage, getParentRoute: () => rootRoute, path: '/debts' }),
      createRoute({ component: NewDebtScreen, getParentRoute: () => rootRoute, path: '/debts/new' }),
    ]),
  })

  return render(<RouterProvider router={router} />)
}

// Суммы и проценты с неразрывными пробелами: текст сверяется с обычными.
function textOf(element: Element): string {
  return element.textContent.replaceAll(/\s/gu, ' ')
}

beforeEach(() => {
  vi.setSystemTime(new Date(2026, 11, 15))
  useDebtStore.getState().reset()
})

test('offers to add the first debt when there are none', async () => {
  const screen = await renderDebtsPage()

  await expect.element(screen.getByRole('heading', { name: 'Долгов пока нет' })).toBeVisible()

  await screen.getByRole('link', { name: 'Добавить долг' }).click()

  await expect.element(screen.getByRole('heading', { name: 'New debt' })).toBeVisible()
})

// Сводку показывает главный экран, с которого сюда переходят.
test('does not repeat the summary of the home screen', async () => {
  addDebt()
  const screen = await renderDebtsPage()

  await expect.element(screen.getByRole('link', { name: /Банк/ })).toBeVisible()
  await expect.element(screen.getByText('Осталось выплатить')).not.toBeInTheDocument()
})

// Вид долга назван словом: иконка декоративная. У закончившегося долга платежа в месяц больше нет.
test('lists debts by the next payment with their type, ended ones last', async () => {
  addDebt({ endMonth: '2026-11', lender: 'Друг', type: 'personal' })
  addDebt({ lender: 'Январь', paymentDay: 10 })
  addDebt({ lender: 'Декабрь', paymentDay: 31, type: 'installment' })
  const screen = await renderDebtsPage()

  const links = screen.getByRole('link', { name: /Декабрь|Друг|Январь/ })
  await expect.element(links.first()).toBeVisible()
  expect(links.elements().map((link) => textOf(link))).toStrictEqual([
    'Декабрь1 000 000 сум в месяцРассрочка · Ближайший платёж: 31 дек.',
    'Январь1 000 000 сум в месяцКредит · Ближайший платёж: 10 янв.',
    'ДругЛичный долг · Платежи закончились',
  ])
})
