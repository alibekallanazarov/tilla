import { Toast, toast } from '@heroui/react'
import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { page } from 'vitest/browser'

import { useDebtStore } from '~/entities/debt'

import { DebtCreatePage } from './DebtCreatePage'

function DebtsScreen() {
  return <h1>Debts</h1>
}

function HomeScreen() {
  return <h1>Home</h1>
}

// Форму открывают с экрана `from`: после сохранения она возвращается на него по истории. Пути как в приложении:
// у списка долгов индексный маршрут '/debts/'.
async function renderCreatePage(from: string) {
  const rootRoute = createRootRoute()
  const debtsRoute = createRoute({ getParentRoute: () => rootRoute, path: '/debts' })
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: [from, '/debts/new'] }),
    routeTree: rootRoute.addChildren([
      createRoute({ component: HomeScreen, getParentRoute: () => rootRoute, path: '/' }),
      debtsRoute.addChildren([
        createRoute({ component: DebtsScreen, getParentRoute: () => debtsRoute, path: '/' }),
        createRoute({ component: DebtCreatePage, getParentRoute: () => debtsRoute, path: '/new' }),
      ]),
      createRoute({ component: ToolsScreen, getParentRoute: () => rootRoute, path: '/tools' }),
    ]),
  })

  // Toast.Provider — как в RootLayout: на главном экране и в калькуляторе тост предлагает отменить создание.
  return render(
    <>
      <RouterProvider router={router} />
      <Toast.Provider />
    </>,
  )
}

// Заполняет обязательные поля и сохраняет долг.
async function submitDebt(): Promise<void> {
  await page.getByRole('textbox', { name: 'Кому должны' }).fill('Банк')
  await page.getByRole('textbox', { name: 'Платёж в месяц, сум' }).fill('1000000')
  await page.getByRole('button', { exact: false, name: 'День платежа' }).click()
  await page.getByRole('option', { exact: true, name: '10' }).click()
  await page.getByRole('button', { exact: false, name: 'Год' }).click()
  await page.getByRole('option', { exact: true, name: '2027' }).click()
  await page.getByRole('button', { name: 'Добавить долг' }).click()
}

function ToolsScreen() {
  return <h1>Tools</h1>
}

beforeEach(() => {
  vi.setSystemTime(new Date(2026, 11, 7))
  toast.clear()
  useDebtStore.getState().reset()
})

// На главном экране и в калькуляторе новый долг виден лишь по изменившимся суммам: тост называет результат и даёт
// его отменить.
test.for([
  { from: '/', heading: 'Home', name: 'home' },
  { from: '/tools', heading: 'Tools', name: 'to the calculators' },
])('returns $name and offers to undo the new debt', async ({ from, heading }) => {
  const screen = await renderCreatePage(from)

  await submitDebt()

  await expect.element(screen.getByRole('heading', { name: heading })).toBeVisible()
  await expect.element(screen.getByText('Долг добавлен')).toBeVisible()
  expect(useDebtStore.getState().debts).toHaveLength(1)

  await screen.getByRole('button', { name: 'Отменить' }).click()

  expect(useDebtStore.getState().debts).toStrictEqual([])
})

// В списке новый долг виден строкой: тост не нужен.
test('returns to the list without a toast', async () => {
  const screen = await renderCreatePage('/debts')

  await submitDebt()

  await expect.element(screen.getByRole('heading', { name: 'Debts' })).toBeVisible()
  expect(useDebtStore.getState().debts).toHaveLength(1)
  // Тост появился бы со следующей отрисовкой после возврата: проверка ждёт её.
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  expect(screen.getByRole('alertdialog').query()).toBeNull()
})
