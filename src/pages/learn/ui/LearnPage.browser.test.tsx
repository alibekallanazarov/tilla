import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { beforeEach, expect, test } from 'vitest'
import { render } from 'vitest-browser-react'

import { useDebtStore } from '~/entities/debt'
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

// Цвет плитки урока: следующий урок в акценте, остальные непройденные нейтральные.
function tileColorOf(link: Element): string {
  const tile = link.firstElementChild

  return tile ? getComputedStyle(tile).backgroundColor : ''
}

beforeEach(() => {
  useDebtStore.getState().reset()
  useProgressStore.getState().reset()
})

test('counts only passed lessons as completed', async () => {
  // Первый урок сдан (2 из 3), второй провален (0 из 3).
  useProgressStore.setState({ lessonScores: { budget: 2, emergency: 0 } })
  const screen = await renderLearnPage()

  await expect.element(screen.getByText('Пройдено 1 из 12 уроков')).toBeVisible()
  const emergencyLesson = screen.getByRole('link', { exact: false, name: 'Подушка безопасности' })
  await expect.element(emergencyLesson).toMatchTextContent('0 из 3')
})

test('shows no lessons completed before the first attempt', async () => {
  const screen = await renderLearnPage()

  await expect.element(screen.getByText('Пройдено 0 из 12 уроков')).toBeVisible()
})

// Урок по данным выделяется на своём месте: порядок списка от данных не зависит.
test('marks the lesson suggested by the recorded debt without moving it', async () => {
  const screen = await renderLearnPage()
  const budget = screen.getByRole('link', { exact: false, name: 'Бюджет и правило 50/30/20' })
  const microloan = screen.getByRole('link', { exact: false, name: 'Микрозайм: цена и условия' })
  await expect.element(budget).toBeVisible()
  const titles = screen
    .getByRole('listitem')
    .elements()
    .map((item) => item.textContent)
  const nextColor = tileColorOf(budget.element())
  const otherColor = tileColorOf(microloan.element())
  expect(nextColor).not.toBe(otherColor)

  useDebtStore.getState().addDebt({
    endMonth: '2099-12',
    lender: 'Банк',
    payment: 500_000,
    paymentDay: 20,
    rate: 48,
    type: 'microloan',
  })

  await expect.poll(() => tileColorOf(microloan.element())).toBe(nextColor)
  expect(tileColorOf(budget.element())).toBe(otherColor)
  expect(
    screen
      .getByRole('listitem')
      .elements()
      .map((item) => item.textContent),
  ).toStrictEqual(titles)
})
