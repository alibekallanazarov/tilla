import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { beforeEach, expect, test } from 'vitest'
import { render } from 'vitest-browser-react'

import { useProgressStore } from '~/entities/progress'

import { LearnPage } from './LearnPage'

// Строки уроков — ссылки роутера, поэтому экран рендерится внутри него.
function renderLearnPage() {
  const router = createRouter({
    history: createMemoryHistory(),
    routeTree: createRootRoute({ component: LearnPage }),
  })

  return render(<RouterProvider router={router} />)
}

beforeEach(() => {
  useProgressStore.getState().reset()
})

test('counts only passed lessons as completed', async () => {
  // Первый урок сдан (2 из 3), второй провален (0 из 3).
  useProgressStore.setState({ lessonScores: { budget: 2, emergency: 0 } })
  const screen = await renderLearnPage()

  await expect.element(screen.getByText('Пройдено 1 из 7 уроков')).toBeVisible()
  const emergencyLesson = screen.getByRole('link', { exact: false, name: 'Подушка безопасности' })

  await expect.element(emergencyLesson).toMatchTextContent('0 из 3')
})

test('shows no lessons completed before the first attempt', async () => {
  const screen = await renderLearnPage()

  await expect.element(screen.getByText('Пройдено 0 из 7 уроков')).toBeVisible()
})
