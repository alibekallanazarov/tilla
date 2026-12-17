import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { expect, test } from 'vitest'
import { render } from 'vitest-browser-react'

import { LessonPage } from './LessonPage'

function HomeScreen() {
  return <h1>Home</h1>
}

test('tells that a missing lesson is not found and leads home', async () => {
  // Путь как в приложении: экран читает параметр через getRouteApi('/learn/$lessonId').
  const rootRoute = createRootRoute()
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: ['/learn/missing'] }),
    routeTree: rootRoute.addChildren([
      createRoute({ component: HomeScreen, getParentRoute: () => rootRoute, path: '/' }),
      createRoute({ component: LessonPage, getParentRoute: () => rootRoute, path: '/learn/$lessonId' }),
    ]),
  })
  const screen = await render(<RouterProvider router={router} />)

  await expect.element(screen.getByRole('heading', { level: 1, name: 'Страница не найдена' })).toBeVisible()

  await screen.getByRole('link', { name: 'На главную' }).click()

  await expect.element(screen.getByRole('heading', { name: 'Home' })).toBeVisible()
})
