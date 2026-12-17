import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { beforeEach, expect, test } from 'vitest'
import { render } from 'vitest-browser-react'

import { useGoalStore } from '~/entities/goal'

import { GoalEditPage } from './GoalEditPage'

function HomeScreen() {
  return <h1>Home</h1>
}

// Пути как в приложении: экран читает параметр через getRouteApi('/goals/$goalId/edit').
async function renderEditPage(goalId: string) {
  const rootRoute = createRootRoute()
  const goalRoute = createRoute({ getParentRoute: () => rootRoute, path: '/goals/$goalId' })
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: [`/goals/${goalId}/edit`] }),
    routeTree: rootRoute.addChildren([
      createRoute({ component: HomeScreen, getParentRoute: () => rootRoute, path: '/' }),
      goalRoute.addChildren([createRoute({ component: GoalEditPage, getParentRoute: () => goalRoute, path: 'edit' })]),
    ]),
  })

  return render(<RouterProvider router={router} />)
}

beforeEach(() => {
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
