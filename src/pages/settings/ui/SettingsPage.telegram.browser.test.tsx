import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'

import { SettingsPage } from './SettingsPage'

// Подмена SDK: экран настроек в клиенте Telegram.
const sdk = vi.hoisted(() => ({
  backButton: { show: { isAvailable: vi.fn(() => true) } },
  isTMA: vi.fn(() => true),
  openLink: Object.assign(vi.fn<(url: string) => void>(), { isAvailable: vi.fn(() => true) }),
  retrieveLaunchParams: vi.fn(() => ({})),
}))

vi.mock(import('@tma.js/sdk-react'), () => sdk as unknown as typeof import('@tma.js/sdk-react'))

function renderSettings() {
  const router = createRouter({
    history: createMemoryHistory(),
    routeTree: createRootRoute({ component: SettingsPage }),
  })

  return render(<RouterProvider router={router} />)
}

test('shows the theme choice inside Telegram', async () => {
  const screen = await renderSettings()

  await expect.element(screen.getByRole('radiogroup', { name: 'Тема' })).toBeVisible()
})

// Сайт открывается во внешнем браузере, а не поверх мини-приложения.
test.for(['cbu.uz', 'lex.uz', 'stat.uz'])('opens the site of a source in the external browser (%s)', async (site) => {
  const screen = await renderSettings()

  await screen.getByRole('link', { name: site }).click()

  expect(sdk.openLink).toHaveBeenCalledExactlyOnceWith(`https://${site}`)
})
