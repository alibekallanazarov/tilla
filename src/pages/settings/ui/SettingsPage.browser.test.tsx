import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'

import { isTelegramEnv, openExternalLink } from '~/shared/lib/telegram'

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

test('shows the theme choice inside Telegram', async () => {
  vi.mocked(isTelegramEnv).mockReturnValue(true)
  const screen = await renderSettings()

  await expect.element(screen.getByRole('radiogroup', { name: 'Тема' })).toBeVisible()
})

test.for(['cbu.uz', 'lex.uz', 'stat.uz'])('opens the site of a source (%s)', async (site) => {
  vi.mocked(openExternalLink).mockReturnValue()
  const screen = await renderSettings()

  await screen.getByRole('link', { name: site }).click()

  expect(openExternalLink).toHaveBeenCalledExactlyOnceWith(`https://${site}`)
})

// Вне Telegram выбирать не из чего: там всегда палитра приложения.
test('hides the theme choice outside Telegram', async () => {
  vi.mocked(isTelegramEnv).mockReturnValue(false)
  const screen = await renderSettings()

  await expect.element(screen.getByRole('heading', { level: 1, name: 'Настройки' })).toBeVisible()
  await expect.element(screen.getByRole('radiogroup', { name: 'Тема' })).not.toBeInTheDocument()
})
