import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router'
import { expect, test } from 'vitest'
import { render } from 'vitest-browser-react'

import { routeTree } from './generatedRouteTree'

// Дерево маршрутов приложения: параметры проверяет validateSearch маршрута (см. debtCreateRoute.browser.test.tsx).
function renderNewGoal(search: string) {
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: [`/goals/new${search}`] }),
    routeTree,
  })

  return render(<RouterProvider router={router} />)
}

// Совет на главной ведёт сюда с иконкой подушки: без неё цель не считалась бы подушкой безопасности.
test('new goal form starts with the icon and its name from the search params', async () => {
  const screen = await renderNewGoal('?icon=reserve')

  await expect.element(screen.getByRole('radio', { name: 'Подушка безопасности' })).toBeChecked()
  await expect.element(screen.getByRole('textbox', { name: 'Название' })).toHaveValue('Подушка безопасности')
})

test.for([
  { name: 'without search params', search: '' },
  { name: 'with an unknown icon', search: '?icon=boat' },
])('new goal form is empty $name', async ({ search }) => {
  const screen = await renderNewGoal(search)

  await expect.element(screen.getByRole('textbox', { name: 'Название' })).toHaveValue('')
  await expect.element(screen.getByRole('radio', { checked: true })).not.toBeInTheDocument()
})
