import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Link,
  RouterProvider,
} from '@tanstack/react-router'
import { expect, test } from 'vitest'
import { render } from 'vitest-browser-react'

import { useGoBack } from './useGoBack'

function BudgetScreen() {
  const goBack = useGoBack('/')

  return (
    <>
      <h1>Budget</h1>
      <button onClick={goBack} type="button">
        Back
      </button>
    </>
  )
}

function HomeScreen() {
  return (
    <>
      <h1>Home</h1>
      <Link to="/settings">Open settings</Link>
    </>
  )
}

// Пути как в приложении: Link и useGoBack типизированы по его дереву маршрутов.
async function renderRouter(initialEntries: string[]) {
  const rootRoute = createRootRoute()
  const routeTree = rootRoute.addChildren([
    createRoute({ component: HomeScreen, getParentRoute: () => rootRoute, path: '/' }),
    createRoute({ component: BudgetScreen, getParentRoute: () => rootRoute, path: '/budget' }),
    createRoute({ component: SettingsScreen, getParentRoute: () => rootRoute, path: '/settings' }),
  ])
  const router = createRouter({ history: createMemoryHistory({ initialEntries }), routeTree })

  return render(<RouterProvider router={router} />)
}

function SettingsScreen() {
  const goBack = useGoBack('/budget')

  return (
    <>
      <h1>Settings</h1>
      <button onClick={goBack} type="button">
        Back
      </button>
    </>
  )
}

test('returns to the previous screen when there is history', async () => {
  const screen = await renderRouter(['/'])
  await screen.getByRole('link', { name: 'Open settings' }).click()
  await expect.element(screen.getByRole('heading', { name: 'Settings' })).toBeVisible()

  await screen.getByRole('button', { name: 'Back' }).click()

  await expect.element(screen.getByRole('heading', { name: 'Home' })).toBeVisible()
})

// Второе нажатие до конца перехода (двойное касание, «Назад» сразу после «Сохранить») не уводит дальше.
test('goes back only once while the previous screen is loading', async () => {
  const screen = await renderRouter(['/', '/budget', '/settings'])
  await expect.element(screen.getByRole('heading', { name: 'Settings' })).toBeVisible()
  const back = screen.getByRole('button', { name: 'Back' }).element() as HTMLButtonElement

  back.click()
  back.click()

  await expect.element(screen.getByRole('heading', { name: 'Budget' })).toBeVisible()

  // Следующий возврат после перехода снова работает.
  await screen.getByRole('button', { name: 'Back' }).click()

  await expect.element(screen.getByRole('heading', { name: 'Home' })).toBeVisible()
})

test('replaces the first screen with the fallback route', async () => {
  const screen = await renderRouter(['/settings'])

  await screen.getByRole('button', { name: 'Back' }).click()

  await expect.element(screen.getByRole('heading', { name: 'Budget' })).toBeVisible()

  // Экран заменён, а не добавлен в историю: «Назад» ведёт на его запасной маршрут, а не обратно в настройки.
  await screen.getByRole('button', { name: 'Back' }).click()

  await expect.element(screen.getByRole('heading', { name: 'Home' })).toBeVisible()
})
