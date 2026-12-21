import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { expect, test } from 'vitest'
import { render } from 'vitest-browser-react'

import { waitForNavigation } from './waitForNavigation'

function HomeScreen() {
  return <h1>Home</h1>
}

function SettingsScreen() {
  return <h1>Settings</h1>
}

test('resolves when the next screen is open', async () => {
  const rootRoute = createRootRoute()
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: ['/'] }),
    routeTree: rootRoute.addChildren([
      createRoute({ component: HomeScreen, getParentRoute: () => rootRoute, path: '/' }),
      createRoute({ component: SettingsScreen, getParentRoute: () => rootRoute, path: '/settings' }),
    ]),
  })
  const screen = await render(<RouterProvider router={router} />)
  await expect.element(screen.getByRole('heading', { name: 'Home' })).toBeVisible()

  const navigated = waitForNavigation(router)
  void router.navigate({ to: '/settings' })
  await navigated

  expect(router.state.location.pathname).toBe('/settings')
})
