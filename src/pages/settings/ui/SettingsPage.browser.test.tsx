import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'

import { isTelegramEnv } from '~/shared/lib/telegram'

import { SettingsPage } from './SettingsPage'

vi.mock(import('~/shared/lib/telegram'), { spy: true })

async function renderSettings() {
  const rootRoute = createRootRoute()
  const settingsRoute = createRoute({ component: SettingsPage, getParentRoute: () => rootRoute, path: '/' })
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: ['/'] }),
    routeTree: rootRoute.addChildren([settingsRoute]),
  })

  return render(<RouterProvider router={router} />)
}

// Вне Telegram выбирать не из чего: там всегда палитра приложения.
test.for([
  { isTelegram: false, shown: 0 },
  { isTelegram: true, shown: 1 },
])('shows the theme choice only inside Telegram (inside: $isTelegram)', async ({ isTelegram, shown }) => {
  vi.mocked(isTelegramEnv).mockReturnValue(isTelegram)
  const screen = await renderSettings()

  await expect.element(screen.getByRole('heading', { level: 1, name: 'Настройки' })).toBeVisible()
  expect(screen.getByRole('radiogroup', { name: 'Тема' }).all()).toHaveLength(shown)
})
