import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Link,
  RouterProvider,
} from '@tanstack/react-router'
import { beforeEach, expect, onTestFinished, test } from 'vitest'
import { render } from 'vitest-browser-react'

import { getLessons } from '~/entities/lesson'
import { useProgressStore } from '~/entities/progress'

import { LessonPage } from './LessonPage'

const [lesson] = getLessons('ru')

function HomeScreen() {
  return <h1>Home</h1>
}

function LessonsScreen() {
  return (
    <>
      <h1>Lessons</h1>
      <Link params={{ lessonId: lesson?.id ?? '' }} to="/learn/$lessonId">
        Open lesson
      </Link>
    </>
  )
}

// Путь как в приложении: экран читает параметр через getRouteApi('/learn/$lessonId'). Урок открыт из списка уроков.
function renderLessonPage(lessonId: string) {
  const rootRoute = createRootRoute()
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: ['/learn', `/learn/${lessonId}`] }),
    routeTree: rootRoute.addChildren([
      createRoute({ component: HomeScreen, getParentRoute: () => rootRoute, path: '/' }),
      createRoute({ component: LessonsScreen, getParentRoute: () => rootRoute, path: '/learn' }),
      createRoute({ component: LessonPage, getParentRoute: () => rootRoute, path: '/learn/$lessonId' }),
    ]),
  })

  return render(<RouterProvider router={router} />)
}

beforeEach(() => {
  useProgressStore.getState().reset()
})

test('tells that a missing lesson is not found and leads home', async () => {
  const screen = await renderLessonPage('missing')

  await expect.element(screen.getByRole('heading', { level: 1, name: 'Страница не найдена' })).toBeVisible()

  await screen.getByRole('link', { name: 'На главную' }).click()

  await expect.element(screen.getByRole('heading', { name: 'Home' })).toBeVisible()
})

// Результат записывается только на итоге: урок, брошенный на вопросе, не засчитан и открывается с текста.
test('records nothing when the lesson is left on a question', async () => {
  // Без анимации появления вопроса: клик ждал бы её конца.
  document.documentElement.dataset.reduceMotion = 'true'
  onTestFinished(() => {
    delete document.documentElement.dataset.reduceMotion
  })
  const [question] = lesson?.quiz ?? []
  const screen = await renderLessonPage(lesson?.id ?? '')
  await screen.getByRole('button', { name: 'Пройти тест' }).click()
  await screen.getByRole('button', { name: question?.options[question.correctIndex] }).click()
  await expect.element(screen.getByRole('status')).toBeVisible()

  await screen.getByRole('button', { name: 'Назад' }).click()

  await expect.element(screen.getByRole('heading', { name: 'Lessons' })).toBeVisible()
  const { lessonScores, xp } = useProgressStore.getState()
  expect({ lessonScores, xp }).toStrictEqual({ lessonScores: {}, xp: 0 })

  await screen.getByRole('link', { name: 'Open lesson' }).click()

  await expect.element(screen.getByRole('button', { name: 'Пройти тест' })).toBeVisible()
  await expect.element(screen.getByText('Вопрос 1 из', { exact: false })).not.toBeInTheDocument()
})
