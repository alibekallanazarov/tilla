import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'

import { ErrorPage } from './ErrorPage'

const error = new Error('Failed to load')

function LoaderData() {
  return <p>Loaded</p>
}

// ErrorPage у корневого маршрута, как в приложении (src/app/routes/__root.tsx): ошибка дочернего маршрута
// поднимается к нему. Первая загрузка падает, следующие успешны: так проверяется, что повтор загружает данные заново.
async function renderFailingRoute() {
  const loader = vi.fn<() => Promise<string>>(() => Promise.resolve('Loaded')).mockRejectedValueOnce(error)
  const rootRoute = createRootRoute({ errorComponent: ErrorPage })
  const indexRoute = createRoute({ component: LoaderData, getParentRoute: () => rootRoute, loader, path: '/' })
  const router = createRouter({
    history: createMemoryHistory(),
    routeTree: rootRoute.addChildren([indexRoute]),
  })

  return render(<RouterProvider router={router} />)
}

// Пойманную ошибку React выводит в консоль; в выводе тестов она не нужна.
beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

test('shows the error page and reloads the route on retry', async () => {
  const screen = await renderFailingRoute()

  await expect.element(screen.getByRole('heading', { level: 1, name: 'Не удалось открыть экран' })).toBeVisible()

  await screen.getByRole('button', { name: 'Повторить' }).click()

  await expect.element(screen.getByText('Loaded')).toBeVisible()
})

test('retries from the keyboard', async () => {
  const screen = await renderFailingRoute()
  const retryButton = screen.getByRole('button', { name: 'Повторить' })
  await expect.element(retryButton).toBeVisible()

  await userEvent.tab()
  await expect.element(retryButton).toHaveFocus()

  await userEvent.keyboard('{Enter}')

  await expect.element(screen.getByText('Loaded')).toBeVisible()
})

test('announces the error without the retry button', async () => {
  const screen = await renderFailingRoute()
  const alert = screen.getByRole('alert')

  await expect.element(alert.getByRole('heading', { level: 1, name: 'Не удалось открыть экран' })).toBeVisible()
  // Кнопка вне alert: роль alert только для текста.
  await expect.element(alert.getByRole('button')).not.toBeInTheDocument()
})

// Текст ошибки нужен разработчику: страница его не показывает, а в консоль его выводит React (onCaughtError).
test('logs the error to the console and does not show its message', async () => {
  const screen = await renderFailingRoute()

  await expect.element(screen.getByRole('heading', { level: 1 })).toBeVisible()
  await expect.element(screen.getByText('Failed to load')).not.toBeInTheDocument()
  expect(vi.mocked(console.error).mock.calls.flat()).toContain(error)
})
