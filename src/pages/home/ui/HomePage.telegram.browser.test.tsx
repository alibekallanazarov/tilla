import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'

import { HomePage } from './HomePage'

// Подмена SDK: главный экран в клиенте Telegram с нативным пунктом «Настройки».
const sdk = vi.hoisted(() => ({
  isTMA: vi.fn(() => true),
  retrieveLaunchParams: vi.fn(() => ({ tgWebAppData: { user: { first_name: 'Азиз' } } })),
  settingsButton: { show: { isAvailable: vi.fn(() => true) } },
}))

vi.mock(import('@tma.js/sdk-react'), () => sdk as unknown as typeof import('@tma.js/sdk-react'))

test('greets the Telegram user by name', async () => {
  vi.setSystemTime(new Date(2026, 11, 15, 10))
  const router = createRouter({ history: createMemoryHistory(), routeTree: createRootRoute({ component: HomePage }) })
  const screen = await render(<RouterProvider router={router} />)

  await expect.element(screen.getByRole('heading', { level: 1, name: 'Азиз' })).toBeVisible()
  await expect.element(screen.getByText('Доброе утро,')).toBeVisible()
  // Настройки открывает пункт меню Telegram, своей ссылки нет.
  await expect.element(screen.getByRole('link', { name: 'Настройки' })).not.toBeInTheDocument()
})
