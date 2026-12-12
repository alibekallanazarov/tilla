import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'

import { useGoalStore } from '~/entities/goal'
import { getLessons } from '~/entities/lesson'
import { useProgressStore } from '~/entities/progress'
import { useTransactionStore, type Transaction } from '~/entities/transaction'

import { HomePage } from './HomePage'

function add(transaction: Omit<Transaction, 'date' | 'id' | 'note'>): void {
  useTransactionStore.getState().addTransaction({ ...transaction, date: '2026-12-10', note: '' })
}

async function renderHomePage() {
  const rootRoute = createRootRoute()
  const router = createRouter({
    history: createMemoryHistory(),
    routeTree: rootRoute.addChildren([
      createRoute({ component: HomePage, getParentRoute: () => rootRoute, path: '/' }),
    ]),
  })

  return render(<RouterProvider router={router} />)
}

beforeEach(() => {
  vi.setSystemTime(new Date(2026, 11, 15, 10))
  useGoalStore.getState().reset()
  useProgressStore.getState().reset()
  useTransactionStore.getState().reset()
})

describe('balance', () => {
  test('shows what is left when nothing is recorded', async () => {
    const screen = await renderHomePage()

    await expect.element(screen.getByRole('heading', { level: 2, name: 'Осталось в этом месяце' })).toBeVisible()
  })

  // Первый расход без записанного дохода не должен открывать приложение в красном.
  test('shows what is spent when there is no income yet', async () => {
    add({ amount: 50_000, categoryId: 'cafe', type: 'expense' })
    const screen = await renderHomePage()

    await expect.element(screen.getByRole('heading', { level: 2, name: 'Потрачено в этом месяце' })).toBeVisible()
  })

  test('warns about overspending when expenses exceed income', async () => {
    add({ amount: 1_000_000, categoryId: 'salary', type: 'income' })
    add({ amount: 1_500_000, categoryId: 'rent', type: 'expense' })
    const screen = await renderHomePage()

    await expect.element(screen.getByRole('heading', { level: 2, name: 'Перерасход в этом месяце' })).toBeVisible()
  })
})

describe('insights', () => {
  test('warns when wants take more than 30% of income', async () => {
    add({ amount: 1_000_000, categoryId: 'salary', type: 'income' })
    add({ amount: 400_000, categoryId: 'cafe', type: 'expense' })
    const screen = await renderHomePage()

    const wantsOver = screen.getByText('На желания ушло', { exact: false })
    await expect.element(wantsOver).toBeVisible()
    // Проценты отделены неразрывным пробелом, поэтому сверяется textContent.
    expect(wantsOver.element().textContent.replaceAll(/\s/gu, ' ')).toBe(
      'На желания ушло 40 % дохода. Ориентир: до 30 %.',
    )
  })

  // Без дохода сравнивать с правилом нечего: остаётся только совет про подушку безопасности.
  test('gives only the emergency fund tip when there are expenses but no income', async () => {
    add({ amount: 500_000, categoryId: 'cafe', type: 'expense' })
    const screen = await renderHomePage()

    await expect.element(screen.getByRole('heading', { level: 2, name: 'Подсказки' })).toBeVisible()
    await expect
      .element(screen.getByText('Подушки безопасности хватит меньше чем на 3 месяца. Сделайте её первой целью.'))
      .toBeVisible()
    await expect.element(screen.getByRole('link', { name: 'Создать цель' })).toBeVisible()
    await expect.element(screen.getByText('На желания ушло', { exact: false })).not.toBeInTheDocument()
    await expect.element(screen.getByText('Бюджет укладывается в правило 50/30/20.')).not.toBeInTheDocument()
  })
})

// Пополнение цели — расход «Сбережения»: по нему месяцев подушки не посчитать.
test('asks for expenses when there are savings and no other expenses', async () => {
  add({ amount: 1_000_000, categoryId: 'salary', type: 'income' })
  add({ amount: 200_000, categoryId: 'savings', type: 'expense' })
  useGoalStore
    .getState()
    .addGoal({ deadline: '2027-12', icon: 'reserve', saved: 500_000, target: 3_000_000, title: 'Подушка' })
  const screen = await renderHomePage()

  const fund = screen.getByRole('meter', { name: 'Подушка безопасности' })
  await expect.element(fund).toHaveAttribute('aria-valuetext', 'Пока не посчитать. Ориентир от 3 до 6 месяцев')
  await expect.element(fund).toHaveAttribute('aria-valuenow', '0')
  await expect.element(fund).toMatchTextContent('— / 3–6 мес.')
  await expect
    .element(screen.getByText('Запишите расходы, и здесь появится, на сколько месяцев хватит подушки безопасности'))
    .toBeVisible()
  await expect.element(screen.getByText('Подушки безопасности хватит', { exact: false })).not.toBeInTheDocument()
  await expect.element(screen.getByText('Бюджет укладывается в правило 50/30/20.')).not.toBeInTheDocument()
})

// 2,96 месяца видно как «3»: совет «меньше 3 месяцев» рядом с этим числом противоречил бы ему.
test('compares the emergency fund with its minimum as shown', async () => {
  add({ amount: 1_000_000, categoryId: 'rent', type: 'expense' })
  useGoalStore
    .getState()
    .addGoal({ deadline: '2027-12', icon: 'reserve', saved: 2_960_000, target: 6_000_000, title: 'Подушка' })
  const screen = await renderHomePage()

  const fund = screen.getByRole('meter', { name: 'Подушка безопасности' })
  await expect.element(fund).toHaveAttribute('aria-valuetext', 'Месяцев: 3. Ориентир от 3 до 6 месяцев')
  await expect.element(screen.getByText('Подушки безопасности хватит', { exact: false })).not.toBeInTheDocument()
})

// Накопления на другие цели уже на что-то отложены: подушкой они не считаются.
test('counts only emergency fund goals as the emergency fund', async () => {
  add({ amount: 1_000_000, categoryId: 'rent', type: 'expense' })
  useGoalStore
    .getState()
    .addGoal({ deadline: '2027-12', icon: 'car', saved: 10_000_000, target: 50_000_000, title: 'Машина' })
  const screen = await renderHomePage()

  const fund = screen.getByRole('meter', { name: 'Подушка безопасности' })
  await expect.element(fund).toHaveAttribute('aria-valuetext', 'Месяцев: 0. Ориентир от 3 до 6 месяцев')
  await expect
    .element(screen.getByText('Подушки безопасности хватит меньше чем на 3 месяца. Сделайте её первой целью.'))
    .toBeVisible()
})

test.for([
  [5, 'Доброй ночи'],
  [6, 'Доброе утро'],
  [11, 'Доброе утро'],
  [12, 'Добрый день'],
  [17, 'Добрый день'],
  [18, 'Добрый вечер'],
] as const)('greets at %i o’clock with "%s"', async ([hour, greeting]) => {
  vi.setSystemTime(new Date(2026, 11, 15, hour))
  const screen = await renderHomePage()

  await expect.element(screen.getByText(greeting)).toBeVisible()
})

describe('next lesson', () => {
  const lessons = getLessons('ru')

  test('suggests the first lesson without a passing result', async () => {
    const [first, second] = lessons
    // Один верный ответ из трёх — не зачёт: первый урок остаётся следующим.
    useProgressStore.setState({ lessonScores: { [first?.id ?? '']: 1 } })
    const screen = await renderHomePage()

    await expect.element(screen.getByRole('link', { exact: false, name: first?.title })).toBeVisible()

    useProgressStore.setState({ lessonScores: { [first?.id ?? '']: 2 } })

    await expect.element(screen.getByRole('link', { exact: false, name: second?.title })).toBeVisible()
  })

  test('tells that all lessons are passed', async () => {
    useProgressStore.setState({
      lessonScores: Object.fromEntries(lessons.map((lesson) => [lesson.id, lesson.quiz.length])),
    })
    const screen = await renderHomePage()

    await expect.element(screen.getByText('Все уроки пройдены. Их можно перечитать в любой момент.')).toBeVisible()
  })
})
