import { Toast, toast } from '@heroui/react'
import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'

import { useDebtStore } from '~/entities/debt'

import { DebtEditPage } from './DebtEditPage'

function DebtScreen() {
  return <h1>Debt</h1>
}

function DebtsScreen() {
  return <h1>Debts</h1>
}

function HomeScreen() {
  return <h1>Home</h1>
}

// Пути как в приложении: экран читает параметр через getRouteApi('/debts/$debtId/edit'). Правка открыта с экрана
// долга, а тот — из списка.
async function renderEditPage(debtId: string) {
  const rootRoute = createRootRoute()
  const debtRoute = createRoute({ getParentRoute: () => rootRoute, path: '/debts/$debtId' })
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: ['/debts', `/debts/${debtId}`, `/debts/${debtId}/edit`] }),
    routeTree: rootRoute.addChildren([
      createRoute({ component: HomeScreen, getParentRoute: () => rootRoute, path: '/' }),
      createRoute({ component: DebtsScreen, getParentRoute: () => rootRoute, path: '/debts' }),
      debtRoute.addChildren([
        createRoute({ component: DebtScreen, getParentRoute: () => debtRoute, path: '/' }),
        createRoute({ component: DebtEditPage, getParentRoute: () => debtRoute, path: 'edit' }),
      ]),
    ]),
  })
  // Toast.Provider — как в RootLayout: тост после сохранения был бы виден.
  const screen = await render(
    <>
      <RouterProvider router={router} />
      <Toast.Provider />
    </>,
  )

  return { router, screen }
}

beforeEach(() => {
  vi.setSystemTime(new Date(2026, 11, 15))
  toast.clear()
  useDebtStore.getState().reset()
})

test('saves the changed debt instead of adding another and returns to its screen', async () => {
  const debt = {
    endMonth: '2027-11',
    lender: 'Банк',
    payment: 2_000_000,
    paymentDay: 20,
    rate: 24,
    type: 'credit',
  } as const
  const id = useDebtStore.getState().addDebt(debt)
  const { router, screen } = await renderEditPage(id)

  await expect.element(screen.getByRole('heading', { level: 1, name: 'Изменить долг' })).toBeVisible()
  await expect.element(screen.getByRole('textbox', { name: 'Кому должны' })).toHaveValue('Банк')
  await screen.getByRole('textbox', { name: 'Платёж в месяц, сум' }).fill('1500000')
  await screen.getByRole('button', { name: 'Сохранить' }).click()

  await expect.element(screen.getByRole('heading', { exact: true, name: 'Debt' })).toBeVisible()
  expect(useDebtStore.getState().debts).toStrictEqual([{ ...debt, id, payment: 1_500_000 }])

  // Возврат по истории, а не переход вперёд: «Назад» с экрана долга ведёт в список, а не снова в форму.
  router.history.back()

  await expect.element(screen.getByRole('heading', { name: 'Debts' })).toBeVisible()
})

// Правку видно на экране долга, на который возвращается форма: тост с отменой не нужен.
test('returns to the debt without a toast', async () => {
  const id = useDebtStore
    .getState()
    .addDebt({ endMonth: '2027-11', lender: 'Банк', payment: 2_000_000, paymentDay: 20, rate: 24, type: 'credit' })
  const { screen } = await renderEditPage(id)

  await screen.getByRole('textbox', { name: 'Платёж в месяц, сум' }).fill('1500000')
  await screen.getByRole('button', { name: 'Сохранить' }).click()

  await expect.element(screen.getByRole('heading', { exact: true, name: 'Debt' })).toBeVisible()
  expect(useDebtStore.getState().debts).toMatchObject([{ payment: 1_500_000 }])
  // Тост появился бы со следующей отрисовкой после возврата: проверка ждёт её.
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  expect(screen.getByRole('alertdialog').query()).toBeNull()
})

test('tells that a missing debt may have been deleted and leads home', async () => {
  const { screen } = await renderEditPage('missing')

  await expect.element(screen.getByRole('heading', { level: 1, name: 'Долг не найден' })).toBeVisible()
  await expect.element(screen.getByText('Возможно, его удалили.')).toBeVisible()

  await screen.getByRole('link', { name: 'На главную' }).click()

  await expect.element(screen.getByRole('heading', { name: 'Home' })).toBeVisible()
})
