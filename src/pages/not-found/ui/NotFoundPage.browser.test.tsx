import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { expect, test } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'

import { NotFoundPage } from './NotFoundPage'

function HomeScreen() {
  return <h1>Home</h1>
}

test('leads from an unknown address to the home screen', async () => {
  const rootRoute = createRootRoute()
  const router = createRouter({
    defaultNotFoundComponent: NotFoundPage,
    history: createMemoryHistory({ initialEntries: ['/missing'] }),
    notFoundMode: 'root',
    routeTree: rootRoute.addChildren([
      createRoute({ component: HomeScreen, getParentRoute: () => rootRoute, path: '/' }),
    ]),
  })
  const screen = await render(<RouterProvider router={router} />)

  await expect.element(screen.getByRole('heading', { level: 1, name: 'Страница не найдена' })).toBeVisible()

  await userEvent.tab()
  await expect.element(screen.getByRole('link', { name: 'На главную' })).toHaveFocus()
  await userEvent.keyboard('{Enter}')

  await expect.element(screen.getByRole('heading', { name: 'Home' })).toBeVisible()
})
