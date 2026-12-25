import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router'
import { expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'

import { routeTree } from './generatedRouteTree'

// Дерево маршрутов приложения: параметры проверяет validateSearch маршрута (см. debtCreateRoute.browser.test.tsx).
test.for([
  { date: ['30', 'Ноябрь', '2026'], name: 'the date from the search params', search: '?date=2026-11-30' },
  { date: ['15', 'Декабрь', '2026'], name: 'today without search params', search: '' },
  { date: ['15', 'Декабрь', '2026'], name: 'today instead of an invalid date', search: '?date=2026-02-30' },
])('new operation form starts with $name', async ({ date, search }) => {
  vi.setSystemTime(new Date(2026, 11, 15))
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: [`/transactions/new${search}`] }),
    routeTree,
  })

  const screen = await render(<RouterProvider router={router} />)

  const lists = screen.getByRole('group', { name: 'Дата' }).getByRole('button')
  await expect.element(lists.first()).toBeVisible()
  expect(lists.elements().map((list) => list.textContent)).toStrictEqual(date)
})
