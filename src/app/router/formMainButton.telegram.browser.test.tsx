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
  { action: 'Добавить долг', field: 'Кому должны', path: '/debts/new' },
  { action: 'Создать цель', field: 'Название', path: '/goals/new' },
  { action: 'Сохранить', field: 'Сумма, сум', path: '/transactions/new' },
])('submits the form only with the Main button of Telegram ($path)', async ({ action, field, path }) => {
  const router = createRouter({ history: createMemoryHistory({ initialEntries: [path] }), routeTree })
  const screen = await render(<RouterProvider router={router} />)
  const input = screen.getByRole('textbox', { name: field })
  await expect.element(input).not.toHaveAttribute('aria-invalid', 'true')
  expect(sdk.mainButton.setParams).toHaveBeenLastCalledWith(expect.objectContaining({ text: action }))
  await expect.element(screen.getByRole('button', { name: action })).not.toBeInTheDocument()

  sdk.mainButton.onClick.mock.lastCall?.[0]()

  await expect.element(input).toHaveAttribute('aria-invalid', 'true')
})
