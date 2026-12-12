import { expect, test } from 'vitest'
import { render } from 'vitest-browser-react'

import { LessonResult } from './LessonResult'

// Зачёт — не меньше половины верных ответов (isLessonPassed), как и для награды XP.
test.for([
  { correctCount: 3, text: 'Все ответы верные.' },
  { correctCount: 2, text: 'Урок засчитан. Перечитайте его, чтобы ответить верно на все вопросы.' },
  { correctCount: 1, text: 'Перечитайте урок и пройдите тест ещё раз.' },
])('names the result for $correctCount of 3', async ({ correctCount, text }) => {
  const screen = await render(<LessonResult correctCount={correctCount} earnedXp={0} total={3} />)

  await expect.element(screen.getByRole('heading', { level: 2, name: `${String(correctCount)} из 3` })).toBeVisible()
  await expect.element(screen.getByText(text)).toBeVisible()
})

test('moves focus to the score so that a screen reader announces it', async () => {
  const screen = await render(<LessonResult correctCount={2} earnedXp={0} total={3} />)

  await expect.element(screen.getByRole('heading', { level: 2, name: '2 из 3' })).toHaveFocus()
})
