import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { expect, test } from 'vitest'
import { render } from 'vitest-browser-react'

import { SettingsPage } from './SettingsPage'

// Вне Telegram выбирать не из чего: там всегда палитра приложения.
test('hides the theme choice outside Telegram', async () => {
  const router = createRouter({
    history: createMemoryHistory(),
    routeTree: createRootRoute({ component: SettingsPage }),
  })
  const screen = await render(<RouterProvider router={router} />)

  await expect.element(screen.getByRole('heading', { level: 1, name: 'Настройки' })).toBeVisible()
  await expect.element(screen.getByRole('radiogroup', { name: 'Тема' })).not.toBeInTheDocument()
})
