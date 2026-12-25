import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router'
import { expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'

import { routeTree } from './generatedRouteTree'

// Дерево маршрутов приложения: параметры проверяет validateSearch маршрута (см. debtCreateRoute.browser.test.tsx).
test.for([
  { heading: 'Октябрь 2026', name: 'the month from the search params', search: '?month=2026-10' },
  { heading: 'Декабрь 2026', name: 'the current month without search params', search: '' },
  { heading: 'Декабрь 2026', name: 'the current month instead of an invalid one', search: '?month=2026-13' },
])('budget shows $name', async ({ heading, search }) => {
  vi.setSystemTime(new Date(2026, 11, 15))
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: [`/budget${search}`] }),
    routeTree,
  })

  const screen = await render(<RouterProvider router={router} />)

  await expect.element(screen.getByRole('heading', { level: 1 })).toHaveTextContent(heading)
})
