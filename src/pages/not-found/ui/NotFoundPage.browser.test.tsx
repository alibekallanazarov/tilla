import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { expect, test } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'

import { NotFoundPage } from './NotFoundPage'

function Home() {
  return <p>Home</p>
}

// NotFoundPage показывается в корне для неизвестного адреса, как в приложении (src/app/router/router.ts).
async function renderUnknownPath() {
  const rootRoute = createRootRoute()
  const indexRoute = createRoute({ component: Home, getParentRoute: () => rootRoute, path: '/' })
  const router = createRouter({
    defaultNotFoundComponent: NotFoundPage,
    history: createMemoryHistory({ initialEntries: ['/unknown'] }),
    notFoundMode: 'root',
    routeTree: rootRoute.addChildren([indexRoute]),
  })

  return render(<RouterProvider router={router} />)
}

test('goes to the home page by the link', async () => {
  const screen = await renderUnknownPath()

  await expect.element(screen.getByRole('heading', { level: 1, name: 'Страница не найдена' })).toBeVisible()

  await screen.getByRole('link', { name: 'На главную' }).click()

  await expect.element(screen.getByText('Home')).toBeVisible()
})

test('goes to the home page from the keyboard', async () => {
  const screen = await renderUnknownPath()
  const homeLink = screen.getByRole('link', { name: 'На главную' })
  await expect.element(homeLink).toBeVisible()

  await userEvent.tab()
  await expect.element(homeLink).toHaveFocus()

  await userEvent.keyboard('{Enter}')

  await expect.element(screen.getByText('Home')).toBeVisible()
})
