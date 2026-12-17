import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router'
import { expect, test } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'

import { TabBar } from './TabBar'

const SCREENS = [
  { path: '/', title: 'Home' },
  { path: '/budget', title: 'Budget' },
  { path: '/goals', title: 'Goals' },
  { path: '/tools', title: 'Tools' },
  { path: '/learn', title: 'Learn' },
] as const

function Layout() {
  return (
    <>
      <Outlet />
      <TabBar />
    </>
  )
}

// Пути вкладок как в приложении: Link типизирован по его дереву маршрутов.
async function renderTabBar(initialEntry: string) {
  const rootRoute = createRootRoute({ component: Layout })
  const routeTree = rootRoute.addChildren(
    SCREENS.map(({ path, title }) =>
      createRoute({ component: () => <h1>{title}</h1>, getParentRoute: () => rootRoute, path }),
    ),
  )
  const router = createRouter({ history: createMemoryHistory({ initialEntries: [initialEntry] }), routeTree })

  return render(<RouterProvider router={router} />)
}

test('marks only the open tab as current', async () => {
  const screen = await renderTabBar('/budget')

  await expect.element(screen.getByRole('link', { name: 'Бюджет' })).toHaveAttribute('aria-current', 'page')
  await expect.element(screen.getByRole('link', { name: 'Главная' })).not.toHaveAttribute('aria-current')
})

test('keeps the tab current whatever its search params', async () => {
  const screen = await renderTabBar('/budget?month=2026-01')

  await expect.element(screen.getByRole('link', { name: 'Бюджет' })).toHaveAttribute('aria-current', 'page')
})

test('opens tabs by click and from the keyboard', async () => {
  const screen = await renderTabBar('/')

  await screen.getByRole('link', { name: 'Цели' }).click()
  await expect.element(screen.getByRole('heading', { name: 'Goals' })).toBeVisible()
  await expect.element(screen.getByRole('link', { name: 'Цели' })).toHaveAttribute('aria-current', 'page')

  await userEvent.tab()
  await expect.element(screen.getByRole('link', { name: 'Расчёты' })).toHaveFocus()

  await userEvent.keyboard('{Enter}')

  await expect.element(screen.getByRole('heading', { name: 'Tools' })).toBeVisible()
})
