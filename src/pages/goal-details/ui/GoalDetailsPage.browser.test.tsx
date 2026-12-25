import { Toast, toast } from '@heroui/react'
import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'

import { useGoalStore, type Goal } from '~/entities/goal'
import { useProgressStore, XP } from '~/entities/progress'
import { useTransactionStore } from '~/entities/transaction'

import { GoalDetailsPage } from './GoalDetailsPage'

function addGoal(goal: Partial<Omit<Goal, 'id'>> = {}): string {
  useGoalStore
    .getState()
    .addGoal({ deadline: '2027-12', icon: 'reserve', saved: 400_000, target: 1_000_000, title: 'Подушка', ...goal })

  // Стор добавляет цель в конец списка.
  return useGoalStore.getState().goals.at(-1)?.id ?? ''
}

function GoalsScreen() {
  return <h1>Goals</h1>
}

function HomeScreen() {
  return <h1>Home</h1>
}

// Пути как в приложении: экран читает параметр через getRouteApi('/goals/$goalId/') индексного маршрута.
async function renderDetailsPage(goalId: string) {
  const rootRoute = createRootRoute()
  const goalRoute = createRoute({ getParentRoute: () => rootRoute, path: '/goals/$goalId' })
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: [`/goals/${goalId}`] }),
    routeTree: rootRoute.addChildren([
      createRoute({ component: HomeScreen, getParentRoute: () => rootRoute, path: '/' }),
      createRoute({ component: GoalsScreen, getParentRoute: () => rootRoute, path: '/goals' }),
      goalRoute.addChildren([createRoute({ component: GoalDetailsPage, getParentRoute: () => goalRoute, path: '/' })]),
    ]),
  })

  // Toast.Provider — как в RootLayout: после удаления тост предлагает отмену.
  return render(
    <>
      <RouterProvider router={router} />
      <Toast.Provider />
    </>,
  )
}

beforeEach(() => {
  toast.clear()
  useGoalStore.getState().reset()
  useProgressStore.getState().reset()
  useTransactionStore.getState().reset()
})

test('asks to save the whole rest at once when the deadline is this month', async () => {
  vi.setSystemTime(new Date(2026, 11, 15))
  const screen = await renderDetailsPage(addGoal({ deadline: '2026-12' }))

  const pace = screen.getByText('Срок подошёл.', { exact: false })
  await expect.element(pace).toBeVisible()
  expect(pace.element().textContent.replaceAll(/\s/gu, ' ')).toBe('Срок подошёл. Осталось накопить 600 000 сум')
})

test('asks for a monthly amount until the deadline', async () => {
  vi.setSystemTime(new Date(2026, 11, 15))
  const screen = await renderDetailsPage(addGoal({ deadline: '2027-06' }))

  const pace = screen.getByText('Откладывайте', { exact: false })
  await expect.element(pace).toBeVisible()
  expect(pace.element().textContent.replaceAll(/\s/gu, ' ')).toBe(
    'Откладывайте 100 000 сум в месяц. До срока 6 месяцев.',
  )
})

test('shows the deadline and how much is saved', async () => {
  const screen = await renderDetailsPage(addGoal({ deadline: '2027-06' }))

  await expect.element(screen.getByText('Срок: Июнь 2027')).toBeVisible()
  // Процент отделён неразрывным пробелом: имя кольца сверяется вместе с ним.
  await expect
    .element(screen.getByRole('progressbar', { name: 'Накоплено 40\u00a0%' }))
    .toHaveAttribute('aria-valuenow', '40')
  await expect.element(screen.getByText('400 000', { exact: true })).toBeVisible()
})

test('tells that the goal is reached', async () => {
  const screen = await renderDetailsPage(addGoal({ saved: 1_000_000 }))

  await expect.element(screen.getByText('Цель достигнута. Можно ставить следующую.')).toBeVisible()
})

test('deletes the goal at once, keeps its contributions and returns to goals', async () => {
  useTransactionStore
    .getState()
    .addTransaction({ amount: 400_000, categoryId: 'savings', date: '2026-12-01', note: 'Подушка', type: 'expense' })
  const screen = await renderDetailsPage(addGoal())

  await screen.getByRole('button', { name: 'Удалить цель' }).click()

  await expect.element(screen.getByRole('heading', { name: 'Goals' })).toBeVisible()
  await expect.element(screen.getByText('Цель удалена. Пополнения остались в расходах бюджета.')).toBeVisible()
  expect(useGoalStore.getState().goals).toStrictEqual([])
  expect(useTransactionStore.getState().transactions).toHaveLength(1)
})

test('deletes the goal from the keyboard', async () => {
  const screen = await renderDetailsPage(addGoal())

  // От поля пополнения до удаления три шага: снять, пополнить, удалить.
  await screen.getByRole('textbox', { name: 'Другая сумма' }).click()
  await userEvent.keyboard('{Tab}'.repeat(3))
  await expect.element(screen.getByRole('button', { name: 'Удалить цель' })).toHaveFocus()

  await userEvent.keyboard('{Enter}')

  await expect.element(screen.getByRole('heading', { name: 'Goals' })).toBeVisible()
  expect(useGoalStore.getState().goals).toStrictEqual([])
})

// Залп — частицы с анимацией падения: он идёт, только когда пополнение закрыло цель.
test('celebrates only the top-up that reaches the goal', async () => {
  const screen = await renderDetailsPage(addGoal())
  const fallingPieces = () =>
    document
      .getAnimations()
      .filter((animation) => animation instanceof CSSAnimation && animation.animationName === 'confetti-fall')

  await screen.getByRole('button', { name: '+100 тыс.' }).click()
  await expect.element(screen.getByText('500 000', { exact: true })).toBeVisible()
  expect(fallingPieces()).toHaveLength(0)

  await screen.getByRole('button', { name: '+1 млн' }).click()

  await expect.poll(() => fallingPieces().length).toBeGreaterThan(0)

  // Залп закончился, пополнение отменили: цель, достигнутая снова, празднуется снова.
  for (const animation of fallingPieces()) {
    animation.finish()
  }
  await expect.poll(() => fallingPieces().length).toBe(0)
  await screen.getByRole('button', { name: 'Отменить' }).click()
  await screen.getByRole('button', { name: '+1 млн' }).click()

  await expect.poll(() => fallingPieces().length).toBeGreaterThan(0)
})

test('returns the deleted goal to its place in the list when deletion is undone', async () => {
  addGoal({ title: 'Отпуск' })
  const goalId = addGoal()
  addGoal({ title: 'Машина' })
  const screen = await renderDetailsPage(goalId)

  await screen.getByRole('button', { name: 'Удалить цель' }).click()
  await screen.getByRole('button', { name: 'Отменить' }).click()

  await expect
    .poll(() => useGoalStore.getState().goals.map((goal) => goal.title))
    .toStrictEqual(['Отпуск', 'Подушка', 'Машина'])
  expect(useGoalStore.getState().goals[1]?.id).toBe(goalId)
})

// Иначе XP копились бы созданием и удалением одной и той же цели.
test('takes back the goal reward on deletion and returns it on undo', async () => {
  useProgressStore.getState().addXp(XP.goalCreated)
  const screen = await renderDetailsPage(addGoal())

  await screen.getByRole('button', { name: 'Удалить цель' }).click()
  await expect.poll(() => useProgressStore.getState().xp).toBe(0)

  await screen.getByRole('button', { name: 'Отменить' }).click()

  await expect.poll(() => useProgressStore.getState().xp).toBe(XP.goalCreated)
})

// Двойное касание: второе нажатие приходит, пока экран ещё не закрылся.
test('deletes the goal once when the button is pressed twice', async () => {
  useProgressStore.getState().addXp(2 * XP.goalCreated)
  const screen = await renderDetailsPage(addGoal())
  const remove = screen.getByRole('button', { name: 'Удалить цель' }).element()

  for (let tap = 0; tap < 2; tap++) {
    remove.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  }

  await expect.element(screen.getByRole('heading', { name: 'Goals' })).toBeVisible()
  await expect.element(screen.getByRole('button', { name: 'Отменить' })).toBeVisible()
  expect(useProgressStore.getState().xp).toBe(XP.goalCreated)
})

// Пополнение до ухода с экрана остаётся расходом в бюджете: возвращённая цель должна его учитывать.
test('returns the goal with a top-up made while leaving the screen', async () => {
  const screen = await renderDetailsPage(addGoal())

  for (const name of ['Удалить цель', '+100 тыс.']) {
    screen
      .getByRole('button', { name })
      .element()
      .dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  }

  await expect.element(screen.getByRole('heading', { name: 'Goals' })).toBeVisible()

  await screen.getByRole('button', { name: 'Отменить' }).click()

  await expect.poll(() => useGoalStore.getState().goals.map((goal) => goal.saved)).toStrictEqual([500_000])
  expect(useTransactionStore.getState().transactions.map((tx) => tx.amount)).toStrictEqual([100_000])
})

test('tells that a missing goal may have been deleted and leads home', async () => {
  const screen = await renderDetailsPage('missing')

  await expect.element(screen.getByRole('heading', { level: 1, name: 'Цель не найдена' })).toBeVisible()
  await expect.element(screen.getByText('Возможно, её удалили.')).toBeVisible()

  await screen.getByRole('link', { name: 'На главную' }).click()

  await expect.element(screen.getByRole('heading', { name: 'Home' })).toBeVisible()
})
