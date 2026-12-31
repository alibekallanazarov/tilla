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
import { userEvent } from 'vitest/browser'

import { useGoalStore } from '~/entities/goal'
import { useProgressStore } from '~/entities/progress'

import { GoalCreatePage } from './GoalCreatePage'

// Экран, с которого открывают форму.
function GoalsScreen() {
  return (
    <>
      <h1>Goals</h1>
      <Link to="/goals/new">New goal</Link>
    </>
  )
}

// Пути как в приложении: экран читает параметры поиска через getRouteApi('/goals/new'). Форма открыта из списка
// целей: «Назад» возвращает на него по истории.
async function renderCreatePage() {
  const rootRoute = createRootRoute()
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: ['/goals'] }),
    routeTree: rootRoute.addChildren([
      createRoute({ component: GoalsScreen, getParentRoute: () => rootRoute, path: '/goals' }),
      createRoute({ component: GoalCreatePage, getParentRoute: () => rootRoute, path: '/goals/new' }),
    ]),
  })

  // Toast.Provider — как в RootLayout: тост после сохранения был бы виден.
  const screen = await render(
    <>
      <RouterProvider router={router} />
      <Toast.Provider />
    </>,
  )
  await screen.getByRole('link', { name: 'New goal' }).click()

  return screen
}

beforeEach(() => {
  toast.clear()
  useGoalStore.getState().reset()
  useProgressStore.getState().reset()
})

// Введённое живёт только в открытой форме: уход без сохранения не создаёт цель, не начисляет XP за неё
// и не оставляет черновика.
test('leaves nothing behind when the form is closed with Back', async () => {
  const screen = await renderCreatePage()
  await screen.getByRole('textbox', { name: 'Название' }).fill('Отпуск')
  await screen.getByRole('textbox', { name: 'Сумма цели, сум' }).fill('1000000')

  await screen.getByRole('button', { name: 'Назад' }).click()

  await expect.element(screen.getByRole('heading', { name: 'Goals' })).toBeVisible()
  expect(useGoalStore.getState().goals).toStrictEqual([])
  expect(useProgressStore.getState().xp).toBe(0)

  await screen.getByRole('link', { name: 'New goal' }).click()

  await expect.element(screen.getByRole('textbox', { name: 'Название' })).toHaveValue('')
  await expect.element(screen.getByRole('textbox', { name: 'Сумма цели, сум' })).toHaveValue('')
})

// Новая цель видна карточкой на экране целей, куда возвращается форма: тост с отменой не нужен.
test('returns to the goals without a toast after the goal is created', async () => {
  const screen = await renderCreatePage()
  await screen.getByRole('textbox', { name: 'Название' }).fill('Отпуск')
  // Название иконки скрыто визуально, поэтому она выбирается с клавиатуры.
  screen.getByRole('radio', { name: 'Путешествие' }).element().focus()
  await userEvent.keyboard(' ')
  await screen.getByRole('textbox', { name: 'Сумма цели, сум' }).fill('1000000')

  await screen.getByRole('button', { name: 'Создать цель' }).click()

  await expect.element(screen.getByRole('heading', { name: 'Goals' })).toBeVisible()
  expect(useGoalStore.getState().goals).toMatchObject([{ icon: 'travel', target: 1_000_000, title: 'Отпуск' }])
  // Тост появился бы со следующей отрисовкой после возврата: проверка ждёт её.
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  expect(screen.getByRole('alertdialog').query()).toBeNull()
})
