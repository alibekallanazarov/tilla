import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { beforeEach, expect, test } from 'vitest'
import { render } from 'vitest-browser-react'

import { useDebtStore } from '~/entities/debt'
import { getLessons } from '~/entities/lesson'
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

// Следующий урок назван словами, а не только цветом плитки (WCAG 1.4.1). Урок по данным отмечается на своём
// месте: порядок списка от данных не зависит.
test('marks the lesson suggested by the recorded debt without moving it', async () => {
  const screen = await renderLearnPage()
  const budget = screen.getByRole('link', { exact: false, name: 'Бюджет и правило 50/30/20' })
  const microloan = screen.getByRole('link', { exact: false, name: 'Микрозайм: цена и условия' })
  await expect.element(budget).toBeVisible()
  const titlesOf = () =>
    screen
      .getByRole('listitem')
      .elements()
      .map((item) => item.querySelector('strong')?.textContent)
  const titles = titlesOf()
  await expect.element(budget).toMatchTextContent('Следующий урок')
  await expect.element(screen.getByText('Следующий урок')).toBeVisible()

  useDebtStore.getState().addDebt({
    endMonth: '2099-12',
    lender: 'Банк',
    payment: 500_000,
    paymentDay: 20,
    rate: 48,
    type: 'microloan',
  })

  await expect.element(microloan).toMatchTextContent('Следующий урок')
  await expect.element(budget).not.toMatchTextContent('Следующий урок')
  expect(titlesOf()).toStrictEqual(titles)
})

// Пройдены все уроки, каждый с зачётной половиной верных ответов: предлагать нечего, и ни одна строка не названа
// следующим уроком.
test('marks no lesson as next when every lesson is passed', async () => {
  for (const lesson of getLessons('ru')) {
    useProgressStore.getState().completeLesson(lesson.id, Math.ceil(lesson.quiz.length / 2), lesson.quiz.length)
  }

  const screen = await renderLearnPage()

  await expect.element(screen.getByText('Пройдено 12 из 12 уроков')).toBeVisible()
  expect(screen.getByRole('listitem').elements()).toHaveLength(12)
  await expect.element(screen.getByText('Следующий урок')).not.toBeInTheDocument()
})

// Разряды XP сгруппированы, как у сумм.
test('groups the digits of the collected XP', async () => {
  useProgressStore.getState().addXp(12_345)

  const screen = await renderLearnPage()

  await expect.element(screen.getByText('Пройдено 0 из 12 уроков')).toBeVisible()
  expect(screen.container.textContent).toContain('12\u00a0345 XP')
})
