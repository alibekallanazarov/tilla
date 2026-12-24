import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router'
import { expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'

import { routeTree } from './generatedRouteTree'

// Подмена SDK: формы в клиенте Telegram с нативной кнопкой Main. Своей кнопки у формы там нет.
const sdk = vi.hoisted(() => {
  // Метод SDK с проверками доступности (fn.ifAvailable(), fn.isAvailable()).
  const sdkMethod = (isAvailable: boolean) =>
    Object.assign(vi.fn(), { ifAvailable: vi.fn(), isAvailable: vi.fn(() => isAvailable) })

  return {
    backButton: { show: sdkMethod(false) },
    // DeviceStorage недоступен: сторы пишут в localStorage.
    deviceStorage: { getItem: sdkMethod(false) },
    hapticFeedback: { notificationOccurred: sdkMethod(false) },
    isTMA: vi.fn(() => true),
    mainButton: {
      onClick: vi.fn<(listener: () => void) => () => void>(() => () => undefined),
      setParams: sdkMethod(true),
    },
    retrieveLaunchParams: vi.fn(() => ({})),
    settingsButton: { show: sdkMethod(false) },
  }
})

vi.mock(import('@tma.js/sdk-react'), () => sdk as unknown as typeof import('@tma.js/sdk-react'))

// Пустая форма не сохраняется: ошибка поля показывает, что кнопка её отправила. Дерево маршрутов приложения: одна
// подмена SDK на все формы.
test.for([
  { field: 'Кому должны', path: '/debts/new' },
  { field: 'Название', path: '/goals/new' },
  { field: 'Сумма, сум', path: '/transactions/new' },
])('submits the form with the Main button of Telegram ($path)', async ({ field, path }) => {
  const router = createRouter({ history: createMemoryHistory({ initialEntries: [path] }), routeTree })
  const screen = await render(<RouterProvider router={router} />)
  const input = screen.getByRole('textbox', { name: field })
  await expect.element(input).not.toHaveAttribute('aria-invalid', 'true')

  sdk.mainButton.onClick.mock.lastCall?.[0]()

  await expect.element(input).toHaveAttribute('aria-invalid', 'true')
})
