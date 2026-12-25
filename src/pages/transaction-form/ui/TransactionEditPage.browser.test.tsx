import { Toast, toast } from '@heroui/react'
import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { beforeEach, expect, test } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'

import { useProgressStore, XP } from '~/entities/progress'
import { useTransactionStore } from '~/entities/transaction'

import { TransactionEditPage } from './TransactionEditPage'

function addLunch(): string {
  useTransactionStore
    .getState()
    .addTransaction({ amount: 90_000, categoryId: 'cafe', date: '2026-12-07', note: 'Обед', type: 'expense' })

  return useTransactionStore.getState().transactions[0]?.id ?? ''
}

function BudgetScreen() {
  return <h1>Budget</h1>
}

function HomeScreen() {
  return <h1>Home</h1>
}

// Пути как в приложении: экран читает параметр через getRouteApi('/transactions/$transactionId').
// fromBudget: экран открыт из бюджета, а тот — с главной, и лишний шаг назад увёл бы на главную.
async function renderEditPage(transactionId: string, { fromBudget = false } = {}) {
  const rootRoute = createRootRoute()
  const editPath = `/transactions/${transactionId}`
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: [fromBudget ? '/' : editPath] }),
    routeTree: rootRoute.addChildren([
      createRoute({ component: HomeScreen, getParentRoute: () => rootRoute, path: '/' }),
      createRoute({ component: BudgetScreen, getParentRoute: () => rootRoute, path: '/budget' }),
      createRoute({
        component: TransactionEditPage,
        getParentRoute: () => rootRoute,
        path: '/transactions/$transactionId',
      }),
    ]),
  })

  // Toast.Provider — как в RootLayout: после удаления тост предлагает отмену.
  const screen = await render(
    <>
      <RouterProvider router={router} />
      <Toast.Provider />
    </>,
  )

  if (fromBudget) {
    router.history.push('/budget')
    router.history.push(editPath)
    await expect.element(screen.getByRole('heading', { level: 1, name: 'Операция' })).toBeVisible()
  }

  return { ...screen, router }
}

beforeEach(() => {
  toast.clear()
  useProgressStore.getState().reset()
  useTransactionStore.getState().reset()
})

// XP за операцию остаются: пополнения цели XP не дают, и отличить их от записанных вручную нельзя.
test('deletes the transaction at once, keeps its XP and returns to the budget', async () => {
  useProgressStore.getState().addXp(XP.transaction)
  const screen = await renderEditPage(addLunch())

  await screen.getByRole('button', { name: 'Удалить операцию' }).click()

  await expect.element(screen.getByRole('heading', { name: 'Budget' })).toBeVisible()
  await expect.element(screen.getByText('Операция удалена')).toBeVisible()
  expect(useTransactionStore.getState().transactions).toStrictEqual([])
  expect(useProgressStore.getState().xp).toBe(XP.transaction)
})

test('deletes the transaction from the keyboard', async () => {
  const screen = await renderEditPage(addLunch())
  const remove = screen.getByRole('button', { name: 'Удалить операцию' })

  // От комментария до удаления четыре шага: списки дня, месяца и года даты, удаление.
  await screen.getByRole('textbox', { name: 'Комментарий' }).click()
  await userEvent.keyboard('{Tab}'.repeat(4))
  await expect.element(remove).toHaveFocus()

  await userEvent.keyboard('{Enter}')

  await expect.element(screen.getByRole('heading', { name: 'Budget' })).toBeVisible()
  expect(useTransactionStore.getState().transactions).toStrictEqual([])
})

test('returns the deleted transaction to its place in the list when deletion is undone', async () => {
  // Новая операция встаёт в начало списка: обед оказывается между зарплатой и арендой.
  useTransactionStore
    .getState()
    .addTransaction({ amount: 2_000_000, categoryId: 'rent', date: '2026-12-02', note: '', type: 'expense' })
  const lunchId = addLunch()
  useTransactionStore
    .getState()
    .addTransaction({ amount: 5_000_000, categoryId: 'salary', date: '2026-12-01', note: '', type: 'income' })
  const screen = await renderEditPage(lunchId)

  await screen.getByRole('button', { name: 'Удалить операцию' }).click()
  await screen.getByRole('button', { name: 'Отменить' }).click()

  await expect
    .poll(() => useTransactionStore.getState().transactions.map((tx) => tx.categoryId))
    .toStrictEqual(['salary', 'cafe', 'rent'])
  expect(useTransactionStore.getState().transactions[1]?.id).toBe(lunchId)
})

// Двойное касание: второе нажатие приходит, пока экран ещё не закрылся. Иначе две отмены вернули бы операцию дважды.
test('deletes the transaction once when the button is pressed twice', async () => {
  // Экран открыт из бюджета: лишний шаг назад увёл бы на главную.
  const screen = await renderEditPage(addLunch(), { fromBudget: true })
  const remove = screen.getByRole('button', { name: 'Удалить операцию' }).element()

  for (let tap = 0; tap < 2; tap++) {
    remove.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  }

  const undo = screen.getByRole('button', { name: 'Отменить' })
  await expect.element(undo.first()).toBeVisible()
  expect(undo.elements()).toHaveLength(1)

  await undo.click()

  await expect.poll(() => useTransactionStore.getState().transactions).toHaveLength(1)
  // Бюджет виден и между двумя шагами назад: проверяется экран, на котором переходы закончились.
  await expect.element(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Budget')
})

// «Сохранить» (например, кнопка Main Telegram) и «Удалить» до ухода с экрана: назад — только один шаг,
// а отмена удаления возвращает операцию с сохранённой правкой.
test('leaves the screen once when saving and deleting at the same time', async () => {
  const screen = await renderEditPage(addLunch(), { fromBudget: true })
  await screen.getByRole('textbox', { name: 'Сумма, сум' }).fill('75000')

  for (const name of ['Сохранить', 'Удалить операцию']) {
    screen
      .getByRole('button', { name })
      .element()
      .dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  }

  // Операция удаляется после ухода с экрана; к этому времени сохранение уже завершилось.
  await expect.poll(() => useTransactionStore.getState().transactions).toStrictEqual([])
  await expect.element(screen.getByRole('heading', { name: 'Budget' })).toBeVisible()
  const undo = screen.getByRole('button', { name: 'Отменить' })
  await expect.element(undo.first()).toBeVisible()
  expect(undo.elements()).toHaveLength(1)

  await undo.click()

  await expect.poll(() => useTransactionStore.getState().transactions.map((tx) => tx.amount)).toStrictEqual([75_000])
  await expect.element(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Budget')
})

// Нажатие «Удалить» во время другого перехода (ссылка, кнопка «Назад» Telegram) не удаляет операцию после него.
test('does not delete the transaction when another navigation is already in progress', async () => {
  const screen = await renderEditPage(addLunch(), { fromBudget: true })
  const remove = screen.getByRole('button', { name: 'Удалить операцию' }).element() as HTMLButtonElement

  screen.router.history.back()
  remove.click()

  await expect.element(screen.getByRole('heading', { name: 'Budget' })).toBeVisible()
  expect(useTransactionStore.getState().transactions).toHaveLength(1)
  await expect.element(screen.getByText('Операция удалена')).not.toBeInTheDocument()
})

test('tells that a missing transaction may have been deleted and leads home', async () => {
  const screen = await renderEditPage('missing')

  await expect.element(screen.getByRole('heading', { level: 1, name: 'Операция не найдена' })).toBeVisible()
  await expect.element(screen.getByText('Возможно, её удалили.')).toBeVisible()

  await screen.getByRole('link', { name: 'На главную' }).click()

  await expect.element(screen.getByRole('heading', { name: 'Home' })).toBeVisible()
})
