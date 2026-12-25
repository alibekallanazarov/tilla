import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'

import { getLessons } from '~/entities/lesson'
import { useProgressStore, XP } from '~/entities/progress'

import { LessonPage } from './LessonPage'
import { LessonQuiz } from './LessonQuiz'

// Подмена SDK: урок в клиенте Telegram с нативной кнопкой Main. Её касания приходят вне событий React,
// поэтому два касания подряд доходят до обработчика раньше перерисовки.
const sdk = vi.hoisted(() => {
  const clicks: { listener?: () => void } = {}

  return {
    backButton: { show: { isAvailable: vi.fn(() => true) } },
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
      setParams: Object.assign(vi.fn<(params: object) => void>(), { isAvailable: vi.fn(() => true) }),
    },
    retrieveLaunchParams: vi.fn(() => ({})),
  }
})

vi.mock(import('@tma.js/sdk-react'), () => sdk as unknown as typeof import('@tma.js/sdk-react'))

const [lesson, secondLesson] = getLessons('ru')
const quiz = lesson?.quiz ?? []

function pressMainButtonTwice(): void {
  const { listener } = sdk.clicks
  listener?.()
  listener?.()
}

function QuizScreen() {
  return lesson ? <LessonQuiz lesson={lesson} onDone={vi.fn()} onOpenLesson={vi.fn()} /> : null
}

// Открывает урок и начинает его тест кнопкой Main.
async function startQuiz() {
  const router = createRouter({ history: createMemoryHistory(), routeTree: createRootRoute({ component: QuizScreen }) })
  const screen = await render(<RouterProvider router={router} />)
  await expect.element(screen.getByRole('heading', { level: 1 })).toBeVisible()
  waitForStepPause()
  sdk.clicks.listener?.()

  return screen
}

// Время стоит на месте (подменён только Date): главное действие текста урока и итога ждёт паузу после смены шага.
function waitForStepPause(): void {
  vi.setSystemTime(Date.now() + 400)
}

beforeEach(() => {
  useProgressStore.getState().reset()
  vi.setSystemTime(new Date('2026-12-01T10:00:00'))
})

// «Назад» и главное действие показывает клиент: свои кнопки на экране повторяли бы нативные.
test('draws no buttons of its own next to the native Back and Main', async () => {
  const screen = await startQuiz()

  await screen.getByRole('button', { name: quiz[0]?.options[0] }).click()

  await expect.poll(() => sdk.mainButton.setParams.mock.lastCall?.[0]).toMatchObject({ text: 'Следующий вопрос' })
  await expect.element(screen.getByRole('button', { name: 'Следующий вопрос' })).not.toBeInTheDocument()
  await expect.element(screen.getByRole('button', { name: 'Назад' })).not.toBeInTheDocument()
})

test('handles a double press of the Main button as one step', async () => {
  const screen = await startQuiz()

  for (const [index, question] of quiz.entries()) {
    await expect.element(screen.getByText(`Вопрос ${String(index + 1)} из ${String(quiz.length)}`)).toBeVisible()

    await screen.getByRole('button', { name: question.options[question.correctIndex] }).click()
    pressMainButtonTwice()
  }

  // Ни один вопрос не пропущен, а второй completeLesson не заменил награду нулём.
  await expect.element(screen.getByText(`+${String(XP.lessonCompleted + XP.perfectQuiz)} XP`)).toBeVisible()
  expect(useProgressStore.getState().lessonScores[lesson?.id ?? '']).toBe(quiz.length)
})

// Кнопка Main одна на все экраны: второе касание «Следующий урок» приходит уже на «Пройти тест» нового урока.
test('opens the text of the next lesson on a double press of «Next lesson»', async () => {
  const rootRoute = createRootRoute()
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: [`/learn/${lesson?.id ?? ''}`] }),
    routeTree: rootRoute.addChildren([
      createRoute({ component: LessonPage, getParentRoute: () => rootRoute, path: '/learn/$lessonId' }),
    ]),
  })
  const screen = await render(<RouterProvider router={router} />)
  await expect.element(screen.getByRole('heading', { level: 1, name: lesson?.title })).toBeVisible()
  waitForStepPause()
  sdk.clicks.listener?.()

  for (const question of quiz) {
    await screen.getByRole('button', { name: question.options[question.correctIndex] }).click()
    sdk.clicks.listener?.()
  }

  await expect.element(screen.getByText('XP', { exact: false })).toBeVisible()
  waitForStepPause()
  sdk.clicks.listener?.()
  await expect.element(screen.getByRole('heading', { level: 1, name: secondLesson?.title })).toBeVisible()
  sdk.clicks.listener?.()

  // Сработавшее касание сменило бы текст урока вопросом при следующей перерисовке.
  await new Promise((resolve) => setTimeout(resolve, 100))
  await expect.element(screen.getByText('Вопрос 1 из', { exact: false })).not.toBeInTheDocument()

  waitForStepPause()
  sdk.clicks.listener?.()

  await expect.element(screen.getByText('Вопрос 1 из', { exact: false })).toBeVisible()
})

// Итог исчезает вместе с фокусом, а кнопка Main стоит вне страницы: фокус переходит на заголовок урока (WCAG 2.4.3).
test('moves focus to the lesson title when the lesson is read again', async () => {
  const screen = await startQuiz()

  for (const question of quiz) {
    await screen.getByRole('button', { name: question.options[question.correctIndex === 0 ? 1 : 0] }).click()
    sdk.clicks.listener?.()
  }

  await expect.element(screen.getByRole('heading', { level: 2, name: `0 из ${String(quiz.length)}` })).toHaveFocus()
  waitForStepPause()
  sdk.clicks.listener?.()

  await expect.element(screen.getByRole('heading', { level: 1, name: lesson?.title })).toHaveFocus()
})
