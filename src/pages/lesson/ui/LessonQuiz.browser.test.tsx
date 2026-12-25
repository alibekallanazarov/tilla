import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { render, type RenderResult } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'

import { useDebtStore } from '~/entities/debt'
import { getLessons } from '~/entities/lesson'
import { useProgressStore, XP } from '~/entities/progress'

import { LessonQuiz } from './LessonQuiz'

const [lesson, secondLesson] = getLessons('ru')
const onDone = vi.fn()
const onOpenLesson = vi.fn()

// Отвечает на все вопросы и открывает итог. Верны первые correctCount ответов, без него — все.
async function answerQuiz(screen: RenderResult, correctCount = Infinity): Promise<void> {
  const quiz = lesson?.quiz ?? []

  for (const [index, { correctIndex, options }] of quiz.entries()) {
    const wrongIndex = correctIndex === 0 ? 1 : 0
    await screen.getByRole('button', { name: options[index < correctCount ? correctIndex : wrongIndex] }).click()
    await screen.getByRole('button', { name: nextButtonName(index, quiz.length) }).click()
  }
}

// Подпись главной кнопки после ответа: на последнем вопросе она ведёт к итогу.
function nextButtonName(index: number, total: number): string {
  return index === total - 1 ? 'Показать результат' : 'Следующий вопрос'
}

function QuizScreen() {
  return lesson ? <LessonQuiz lesson={lesson} onDone={onDone} onOpenLesson={onOpenLesson} /> : null
}

// Заголовок экрана урока возвращает назад через роутер, поэтому урок рендерится внутри него.
function renderQuiz() {
  const router = createRouter({
    history: createMemoryHistory(),
    routeTree: createRootRoute({ component: QuizScreen }),
  })

  return render(<RouterProvider router={router} />)
}

// Время стоит на месте (подменён только Date): кнопки итога и текста урока нажимаются после паузы, которую
// LessonQuiz выдерживает после смены шага.
function waitForStepPause(): void {
  vi.setSystemTime(Date.now() + 400)
}

beforeEach(() => {
  // Без анимации появления вопроса: каждый клик ждал бы её конца.
  document.documentElement.dataset.reduceMotion = 'true'
  useDebtStore.getState().reset()
  useProgressStore.getState().reset()
  vi.setSystemTime(new Date('2026-12-01T10:00:00'))
})

afterEach(() => {
  delete document.documentElement.dataset.reduceMotion
})

test('ignores the second press of a double press on «Result»', async () => {
  const screen = await renderQuiz()

  await screen.getByRole('button', { name: 'Пройти тест' }).click()
  await answerQuiz(screen)

  // Второе касание приходит уже на главную кнопку итога.
  await screen.getByRole('button', { name: 'Следующий урок' }).click()

  await expect.element(screen.getByText(`+${String(XP.lessonCompleted + XP.perfectQuiz)} XP`)).toBeVisible()
  expect(onOpenLesson).not.toHaveBeenCalled()

  waitForStepPause()
  await screen.getByRole('button', { name: 'Следующий урок' }).click()

  expect(onOpenLesson).toHaveBeenCalledOnce()
})

// Телефон сверил время с сетью и перевёл часы назад: пауза не растягивается до прежнего времени.
test('leads to the next lesson when the clock goes back on the result', async () => {
  const screen = await renderQuiz()
  await screen.getByRole('button', { name: 'Пройти тест' }).click()
  await answerQuiz(screen)

  vi.setSystemTime(new Date('2026-12-01T09:55:00'))
  await screen.getByRole('button', { name: 'Следующий урок' }).click()

  expect(onOpenLesson).toHaveBeenCalledOnce()
})

test('walks through reading, quiz and result, granting XP for a perfect score', async () => {
  const quiz = lesson?.quiz ?? []
  const screen = await renderQuiz()
  await expect.element(screen.getByText(lesson?.keyTakeaway ?? '')).toBeVisible()

  await screen.getByRole('button', { name: 'Пройти тест' }).click()

  for (const [index, question] of quiz.entries()) {
    await expect.element(screen.getByText(`Вопрос ${String(index + 1)} из ${String(quiz.length)}`)).toBeVisible()

    await screen.getByRole('button', { name: question.options[question.correctIndex] }).click()

    const explanation = screen.getByRole('status')
    await expect.element(explanation).toMatchTextContent('Верно.')
    // Варианты ответа уже отключены: фокус должен остаться на экране, на пояснении.
    await expect.element(explanation).toHaveFocus()

    await screen.getByRole('button', { name: nextButtonName(index, quiz.length) }).click()
  }

  await expect.element(screen.getByText(`+${String(XP.lessonCompleted + XP.perfectQuiz)} XP`)).toBeVisible()

  waitForStepPause()
  await screen.getByRole('button', { name: 'Следующий урок' }).click()

  expect(onOpenLesson).toHaveBeenCalledExactlyOnceWith(secondLesson?.id)
  expect(useProgressStore.getState().lessonScores[lesson?.id ?? '']).toBe(quiz.length)

  await screen.getByRole('button', { name: 'К урокам' }).click()

  expect(onDone).toHaveBeenCalledOnce()
})

// Зачёт — не меньше половины верных ответов, а не все: итог ведёт дальше, а не просит перечитать урок.
test('leads to the next lesson after a pass with a mistake', async () => {
  const screen = await renderQuiz()

  await screen.getByRole('button', { name: 'Пройти тест' }).click()
  await answerQuiz(screen, 2)

  await expect.element(screen.getByRole('heading', { level: 2, name: '2 из 3' })).toBeVisible()
  await expect.element(screen.getByText(`+${String(XP.lessonCompleted)} XP`)).toBeVisible()
  await expect.element(screen.getByRole('button', { name: 'Перечитать урок' })).not.toBeInTheDocument()

  waitForStepPause()
  await screen.getByRole('button', { name: 'Следующий урок' }).click()

  expect(onOpenLesson).toHaveBeenCalledExactlyOnceWith(secondLesson?.id)
})

test('leads to the lesson suggested by the recorded debt', async () => {
  useDebtStore.getState().addDebt({
    endMonth: '2027-11',
    lender: 'Банк',
    payment: 500_000,
    paymentDay: 20,
    rate: 48,
    type: 'microloan',
  })
  const screen = await renderQuiz()

  await screen.getByRole('button', { name: 'Пройти тест' }).click()
  await answerQuiz(screen)

  waitForStepPause()
  await screen.getByRole('button', { name: 'Следующий урок' }).click()

  expect(onOpenLesson).toHaveBeenCalledExactlyOnceWith('microloan')
})

test('finishes with a single action when every other lesson is passed', async () => {
  for (const other of getLessons('ru').slice(1)) {
    useProgressStore.getState().completeLesson(other.id, other.quiz.length, other.quiz.length)
  }

  const screen = await renderQuiz()

  await screen.getByRole('button', { name: 'Пройти тест' }).click()
  await answerQuiz(screen)

  waitForStepPause()
  // Кнопка называет место, куда ведёт; второй такой кнопки нет (локатор строгий: две кнопки дали бы ошибку).
  const toLessons = screen.getByRole('button', { name: 'К урокам' })
  await expect.element(toLessons).toBeVisible()

  await toLessons.click()

  expect(onDone).toHaveBeenCalledOnce()
})

test('marks wrong answers and grants no XP for a failed quiz', async () => {
  const quiz = lesson?.quiz ?? []
  const screen = await renderQuiz()

  await screen.getByRole('button', { name: 'Пройти тест' }).click()

  for (const [index, question] of quiz.entries()) {
    const wrongIndex = question.correctIndex === 0 ? 1 : 0
    await screen.getByRole('button', { name: question.options[wrongIndex] }).click()

    await expect
      .element(screen.getByRole('status'))
      .toMatchTextContent(`Неверно. Верный ответ: ${question.options[question.correctIndex] ?? ''}.`)
    // Верный вариант назван скрытым текстом, а не только цветом.
    await expect
      .element(screen.getByRole('button', { exact: false, name: 'верный ответ' }))
      .toMatchTextContent(question.options[question.correctIndex] ?? '')

    await screen.getByRole('button', { name: nextButtonName(index, quiz.length) }).click()
  }

  await expect.element(screen.getByText('Перечитайте урок и пройдите тест ещё раз.')).toBeVisible()
  await expect.element(screen.getByText('XP', { exact: false })).not.toBeInTheDocument()
  expect(useProgressStore.getState().xp).toBe(0)
})

test('moves focus to each new question from the keyboard', async () => {
  const quiz = lesson?.quiz ?? []
  const [first, second] = quiz
  const screen = await renderQuiz()

  // Кнопка «Пройти тест» исчезает после нажатия: фокус переходит на вопрос, а не на <body>.
  // Первая остановка Tab — кнопка «Назад» в заголовке экрана, вторая — «Пройти тест».
  await userEvent.tab()
  await userEvent.tab()
  await expect.element(screen.getByRole('button', { name: 'Пройти тест' })).toHaveFocus()

  await userEvent.keyboard('{Enter}')
  await expect.element(screen.getByRole('heading', { level: 2, name: first?.question })).toHaveFocus()

  await screen.getByRole('button', { name: first?.options[0] }).click()
  await screen.getByRole('button', { name: 'Следующий вопрос' }).click()

  await expect.element(screen.getByRole('heading', { level: 2, name: second?.question })).toHaveFocus()
})

// Зачёта нет, но один ответ верный: при повторе он не прибавляется к новым.
test('counts the answers of a retake from zero', async () => {
  const screen = await renderQuiz()
  await screen.getByRole('button', { name: 'Пройти тест' }).click()
  await answerQuiz(screen, 1)

  await expect.element(screen.getByRole('heading', { level: 2, name: '1 из 3' })).toBeVisible()
  // Перечитывать урок сразу не обязательно: к списку уроков ведёт вторая кнопка.
  await expect.element(screen.getByRole('button', { name: 'К урокам' })).toBeVisible()

  // Перечитать — значит снова открыть текст урока и пройти тест с начала.
  waitForStepPause()
  await screen.getByRole('button', { name: 'Перечитать урок' }).click()
  waitForStepPause()
  await screen.getByRole('button', { name: 'Пройти тест' }).click()
  await answerQuiz(screen)

  await expect.element(screen.getByRole('heading', { level: 2, name: '3 из 3' })).toBeVisible()
  await expect.element(screen.getByText(`+${String(XP.lessonCompleted + XP.perfectQuiz)} XP`)).toBeVisible()
})

test('moves the quiz progress on with each answer', async () => {
  const screen = await renderQuiz()
  await screen.getByRole('button', { name: 'Пройти тест' }).click()
  const progress = screen.getByRole('progressbar', { name: 'Прогресс теста' })
  await expect.element(progress).toHaveAttribute('aria-valuenow', '0')

  await screen.getByRole('button', { name: lesson?.quiz[0]?.options[0] }).click()

  // Один вопрос из трёх.
  await expect.element(progress).toHaveAttribute('aria-valuetext', '33%')
})

// Текст урока длиннее экрана: без прокрутки вопрос и заново открытый текст показались бы с середины.
test('scrolls to the top when the quiz starts and when the lesson is reread', async () => {
  const scrollTo = vi.spyOn(window, 'scrollTo')
  const screen = await renderQuiz()
  const start = screen.getByRole('button', { name: 'Пройти тест' })
  await expect.element(start).toBeVisible()
  // Открывая экран, к началу прокручивает и роутер.
  const before = scrollTo.mock.calls.length

  await start.click()

  await expect.element(screen.getByText('Вопрос 1 из 3')).toBeVisible()
  expect(scrollTo).toHaveBeenCalledTimes(before + 1)
  expect(scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ top: 0 }))

  await answerQuiz(screen, 0)
  waitForStepPause()
  await screen.getByRole('button', { name: 'Перечитать урок' }).click()

  await expect.element(start).toBeVisible()
  expect(scrollTo).toHaveBeenCalledTimes(before + 2)
  expect(scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ top: 0 }))
})
