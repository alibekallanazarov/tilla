import { Toast, toast } from '@heroui/react'
import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { beforeEach, expect, test } from 'vitest'
import { render } from 'vitest-browser-react'

import { useGoalStore } from '~/entities/goal'

import { GoalEditPage } from './GoalEditPage'

// Экран цели, с которого открывают правку.
function GoalScreen() {
  return <h1>Goal</h1>
}

function HomeScreen() {
  return <h1>Home</h1>
}

// Пути как в приложении: экран читает параметр через getRouteApi('/goals/$goalId/edit'). Правка открыта с экрана
// цели: после сохранения форма возвращается на него по истории.
async function renderEditPage(goalId: string) {
  const rootRoute = createRootRoute()
  const goalRoute = createRoute({ getParentRoute: () => rootRoute, path: '/goals/$goalId' })
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: [`/goals/${goalId}`, `/goals/${goalId}/edit`] }),
    routeTree: rootRoute.addChildren([
      createRoute({ component: HomeScreen, getParentRoute: () => rootRoute, path: '/' }),
      goalRoute.addChildren([
        createRoute({ component: GoalScreen, getParentRoute: () => goalRoute, path: '/' }),
        createRoute({ component: GoalEditPage, getParentRoute: () => goalRoute, path: 'edit' }),
      ]),
    ]),
  })

  // Toast.Provider — как в RootLayout: тост после сохранения был бы виден.
  return render(
    <>
      <RouterProvider router={router} />
      <Toast.Provider />
    </>,
  )
}

beforeEach(() => {
  toast.clear()
  useGoalStore.getState().reset()
})

test('opens the form with the goal to edit', async () => {
  useGoalStore
    .getState()
    .addGoal({ deadline: '2027-12', icon: 'reserve', saved: 0, target: 1_000_000, title: 'Подушка' })
  const screen = await renderEditPage(useGoalStore.getState().goals[0]?.id ?? '')

  await expect.element(screen.getByRole('heading', { level: 1, name: 'Изменить цель' })).toBeVisible()
  await expect.element(screen.getByRole('textbox', { name: 'Название' })).toHaveValue('Подушка')
})

test('tells that a missing goal may have been deleted and leads home', async () => {
  const screen = await renderEditPage('missing')

  await expect.element(screen.getByRole('heading', { level: 1, name: 'Цель не найдена' })).toBeVisible()
  await expect.element(screen.getByText('Возможно, её удалили.')).toBeVisible()

  await screen.getByRole('link', { name: 'На главную' }).click()

  await expect.element(screen.getByRole('heading', { name: 'Home' })).toBeVisible()
})

// Правку видно на экране цели, на который возвращается форма: тост с отменой не нужен.
test('returns to the goal without a toast after the goal is saved', async () => {
  useGoalStore.getState().addGoal({ deadline: '2099-01', icon: 'phone', saved: 0, target: 100, title: 'Ноутбук' })
  const screen = await renderEditPage(useGoalStore.getState().goals[0]?.id ?? '')

  await screen.getByRole('textbox', { name: 'Сумма цели, сум' }).fill('250')
  await screen.getByRole('button', { name: 'Сохранить' }).click()

  await expect.element(screen.getByRole('heading', { exact: true, name: 'Goal' })).toBeVisible()
  expect(useGoalStore.getState().goals).toMatchObject([{ target: 250 }])
  // Тост появился бы со следующей отрисовкой после возврата: проверка ждёт её.
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  expect(screen.getByRole('alertdialog').query()).toBeNull()
})
