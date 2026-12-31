import { Toast, toast } from '@heroui/react'
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Link,
  RouterProvider,
} from '@tanstack/react-router'
import { beforeEach, expect, test } from 'vitest'
import { render } from 'vitest-browser-react'

import { useProgressStore } from '~/entities/progress'
import { useTransactionStore } from '~/entities/transaction'

import { TransactionCreatePage } from './TransactionCreatePage'

// Экран, с которого открывают форму.
function BudgetScreen() {
  return (
    <>
      <h1>Budget</h1>
      <Link to="/transactions/new">New operation</Link>
    </>
  )
}

// Пути как в приложении: экран читает параметры поиска через getRouteApi('/transactions/new'). Форма открыта
// из бюджета: «Назад» возвращает на него по истории.
async function renderCreatePage() {
  const rootRoute = createRootRoute()
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: ['/budget'] }),
    routeTree: rootRoute.addChildren([
      createRoute({ component: BudgetScreen, getParentRoute: () => rootRoute, path: '/budget' }),
      createRoute({ component: TransactionCreatePage, getParentRoute: () => rootRoute, path: '/transactions/new' }),
    ]),
  })

  // Toast.Provider — как в RootLayout: сохранённая операция показала бы тост с отменой.
  const screen = await render(
    <>
      <RouterProvider router={router} />
      <Toast.Provider />
    </>,
  )
  await screen.getByRole('link', { name: 'New operation' }).click()

  return screen
}

beforeEach(() => {
  toast.clear()
  useProgressStore.getState().reset()
  useTransactionStore.getState().reset()
})

// Введённое живёт только в открытой форме: уход без сохранения не записывает операцию, не начисляет XP
// и не оставляет черновика.
test('leaves nothing behind when the form is closed with Back', async () => {
  const screen = await renderCreatePage()
  await screen.getByRole('textbox', { name: 'Сумма, сум' }).fill('125000')
  await screen.getByRole('textbox', { name: 'Комментарий' }).fill('Обед')

  await screen.getByRole('button', { name: 'Назад' }).click()

  await expect.element(screen.getByRole('heading', { name: 'Budget' })).toBeVisible()
  expect(useTransactionStore.getState().transactions).toStrictEqual([])
  expect(useProgressStore.getState().xp).toBe(0)
  await expect.element(screen.getByRole('button', { name: 'Отменить' })).not.toBeInTheDocument()

  await screen.getByRole('link', { name: 'New operation' }).click()

  await expect.element(screen.getByRole('textbox', { name: 'Сумма, сум' })).toHaveValue('')
  await expect.element(screen.getByRole('textbox', { name: 'Комментарий' })).toHaveValue('')
})
