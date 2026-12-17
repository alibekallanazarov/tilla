import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'

import { getLessons } from '~/entities/lesson'
import { useProgressStore, XP } from '~/entities/progress'

import { LessonQuiz } from './LessonQuiz'

// Подмена SDK: урок в клиенте Telegram с нативной кнопкой Main. Её касания приходят вне событий React,
// поэтому два касания подряд доходят до обработчика раньше перерисовки.
const sdk = vi.hoisted(() => {
  const clicks: { listener?: () => void } = {}

  return {
    clicks,
    hapticFeedback: { notificationOccurred: { ifAvailable: vi.fn() } },
    isTMA: vi.fn(() => true),
    mainButton: {
      onClick: vi.fn((listener: () => void) => {
        clicks.listener = listener

        return () => {
          delete clicks.listener
        }
      }),
      setParams: Object.assign(vi.fn(), { isAvailable: vi.fn(() => true) }),
    },
    retrieveLaunchParams: vi.fn(() => ({})),
  }
})

vi.mock(import('@tma.js/sdk-react'), () => sdk as unknown as typeof import('@tma.js/sdk-react'))

const [lesson] = getLessons('ru')
const quiz = lesson?.quiz ?? []

function pressMainButtonTwice(): void {
  const { listener } = sdk.clicks
  listener?.()
  listener?.()
}

function QuizScreen() {
  return lesson ? <LessonQuiz lesson={lesson} onDone={vi.fn()} onOpenLesson={vi.fn()} /> : null
}

beforeEach(() => {
  useProgressStore.getState().reset()
})

test('handles a double press of the Main button as one step', async () => {
  const router = createRouter({ history: createMemoryHistory(), routeTree: createRootRoute({ component: QuizScreen }) })
  const screen = await render(<RouterProvider router={router} />)
  await expect.element(screen.getByRole('heading', { level: 1 })).toBeVisible()

  sdk.clicks.listener?.()

  for (const [index, question] of quiz.entries()) {
    await expect.element(screen.getByText(`Вопрос ${String(index + 1)} из ${String(quiz.length)}`)).toBeVisible()

    await screen.getByRole('button', { name: question.options[question.correctIndex] }).click()
    pressMainButtonTwice()
  }

  // Ни один вопрос не пропущен, а второй completeLesson не заменил награду нулём.
  await expect.element(screen.getByText(`+${String(XP.lessonCompleted + XP.perfectQuiz)} XP`)).toBeVisible()
  expect(useProgressStore.getState().lessonScores[lesson?.id ?? '']).toBe(quiz.length)
})
