import { useLayoutEffect } from 'react'

import { Toast, toast } from '@heroui/react'
import { beforeEach, expect, onTestFinished, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { page, userEvent } from 'vitest/browser'

import { useGoalStore } from '~/entities/goal'
import { useProgressStore, XP } from '~/entities/progress'
import { useTransactionStore } from '~/entities/transaction'

import { GoalContribution } from './GoalContribution'

const onGoalReached = vi.fn()

// Цель читается из стора, как на экране цели: после пополнения компонент получает новые накопления.
// Toast.Provider вне цели: так видно, что тост закрывается, когда экран цели исчезает.
function ContributionScreen() {
  const goal = useGoalStore((s) => s.goals.at(0))

  return (
    <>
      {goal ? <GoalContribution goal={goal} onGoalReached={onGoalReached} /> : null}
      <Toast.Provider />
    </>
  )
}

// Экран на слабом телефоне: отрисовка новых накоплений занимает секунду.
function SlowContributionScreen() {
  const saved = useGoalStore((s) => s.goals.at(0)?.saved)
  useLayoutEffect(() => {
    if (saved !== 1_000_000) {
      vi.setSystemTime(new Date(2026, 11, 15, 12, 0, 1))
    }
  }, [saved])

  return <ContributionScreen />
}

const savedOf = () => useGoalStore.getState().goals.at(0)?.saved
const transactions = () => useTransactionStore.getState().transactions

beforeEach(() => {
  toast.clear()
  useGoalStore.getState().reset()
  useProgressStore.getState().reset()
  useTransactionStore.getState().reset()
  useGoalStore
    .getState()
    .addGoal({ deadline: '2099-01', icon: 'reserve', saved: 1_000_000, target: 2_000_000, title: 'Подушка' })
})

// Пополнение — деньги, отложенные из бюджета этого месяца: расход записывается за сегодня.
test('tops up from the keyboard and records the top-up as a savings expense of today', async () => {
  vi.setSystemTime(new Date(2026, 11, 15, 12))
  const screen = await render(<ContributionScreen />)
  const amount = screen.getByRole('textbox', { name: 'Другая сумма' })

  await amount.fill('300000')
  await userEvent.keyboard('{Enter}')

  await expect.poll(savedOf).toBe(1_300_000)
  expect(transactions()).toMatchObject([
    { amount: 300_000, categoryId: 'savings', date: '2026-12-15', note: 'Подушка', type: 'expense' },
  ])
  // Поле пустое: повторное нажатие не запишет ту же сумму ещё раз.
  await expect.element(amount).toHaveValue('')
})

test('keeps the caret in the middle of the amount', async () => {
  const screen = await render(<ContributionScreen />)
  const amount = screen.getByRole('textbox', { name: 'Другая сумма' })
  await amount.fill('1500000')
  const input = amount.element() as HTMLInputElement
  input.setSelectionRange(3, 3)

  await userEvent.keyboard('{Backspace}')

  await expect.element(amount).toHaveValue('100 000')
  expect(input.selectionStart).toBe(1)
})

// На узком экране поле суммы сжимается и не заходит под кнопку снятия.
test('keeps the amount field clear of the withdraw button at 320px', async () => {
  await page.viewport(320, 640)
  onTestFinished(async () => {
    await page.viewport(414, 896)
  })
  const screen = await render(<ContributionScreen />)

  const field = screen.getByRole('textbox', { name: 'Другая сумма' }).element()
  const withdraw = screen.getByRole('button', { name: 'Снять сумму' }).element()
  expect(field.getBoundingClientRect().right).toBeLessThanOrEqual(withdraw.getBoundingClientRect().left)
})

// Кнопки снятия и пополнения стоят в строке ввода: подпись над полем и ошибка под ним их не сдвигают.
test('keeps the buttons level with the amount input, also under an error', async () => {
  const screen = await render(<ContributionScreen />)
  const field = screen.getByRole('textbox', { name: 'Другая сумма' })
  const buttons = [
    screen.getByRole('button', { name: 'Снять сумму' }),
    screen.getByRole('button', { name: 'Пополнить' }),
  ]
  const offsets = () => {
    const input = field.element().getBoundingClientRect()

    return buttons.map((button) => {
      const { bottom, top } = button.element().getBoundingClientRect()

      return [Math.round(top - input.top), Math.round(bottom - input.bottom)]
    })
  }

  expect(offsets()).toStrictEqual([
    [0, 0],
    [0, 0],
  ])

  await screen.getByRole('button', { name: 'Пополнить' }).click()

  await expect.element(field).toHaveAccessibleDescription('Введите сумму больше нуля')
  expect(offsets()).toStrictEqual([
    [0, 0],
    [0, 0],
  ])
})

test('shows an error for an empty amount and changes nothing', async () => {
  const screen = await render(<ContributionScreen />)

  await screen.getByRole('button', { name: 'Пополнить' }).click()

  await expect
    .element(screen.getByRole('textbox', { name: 'Другая сумма' }))
    .toHaveAccessibleDescription('Введите сумму больше нуля')
  expect(savedOf()).toBe(1_000_000)
  expect(transactions()).toEqual([])
})

// Второе касание приходит, когда сумма уже записана, а поле очищено: ошибка о пустой сумме говорила бы, что
// пополнение или снятие не удалось. Отрисовка в паузу не входит, а время в тесте стоит: он не зависит от скорости
// машины.
test.for([
  { button: 'Пополнить', saved: 1_300_000 },
  { button: 'Снять сумму', saved: 700_000 },
])('shows no error after a double press of «$button»', async ({ button, saved }) => {
  vi.setSystemTime(new Date(2026, 11, 15, 12))
  const screen = await render(<SlowContributionScreen />)
  const amount = screen.getByRole('textbox', { name: 'Другая сумма' })
  await amount.fill('300000')

  await screen.getByRole('button', { name: button }).click()
  await expect.element(amount).toHaveValue('')
  await screen.getByRole('button', { name: button }).click()

  await expect.element(amount).toBeValid()
  await expect.element(amount).not.toHaveAccessibleDescription()
  expect(savedOf()).toBe(saved)
})

// Телефон сверил время с сетью и перевёл часы назад: пауза не растягивается до прежнего времени.
test('shows an error for an empty amount when the clock goes back after a contribution', async () => {
  vi.setSystemTime(new Date(2026, 11, 15, 12))
  const screen = await render(<ContributionScreen />)
  const amount = screen.getByRole('textbox', { name: 'Другая сумма' })
  await amount.fill('300000')
  await screen.getByRole('button', { name: 'Пополнить' }).click()
  await expect.element(amount).toHaveValue('')

  vi.setSystemTime(new Date(2026, 11, 15, 11, 55))
  await screen.getByRole('button', { name: 'Пополнить' }).click()

  await expect.element(amount).toHaveAccessibleDescription('Введите сумму больше нуля')
})

// Накоплено 1 000 000 (beforeEach), а без накоплений снять нельзя ничего.
test.for([
  { saved: 1_000_000, shown: '5 000 000', typed: '5000000' },
  { saved: 0, shown: '100 000', typed: '100000' },
])('refuses to withdraw more than saved ($saved)', async ({ saved, shown, typed }) => {
  const goalId = useGoalStore.getState().goals[0]?.id ?? ''
  useGoalStore.getState().contribute(goalId, saved - 1_000_000)
  const screen = await render(<ContributionScreen />)
  const field = screen.getByRole('textbox', { name: 'Другая сумма' })

  await field.fill(typed)
  await screen.getByRole('button', { name: 'Снять сумму' }).click()

  await expect.element(field).toHaveAccessibleDescription('Введите сумму не больше накопленной')
  await expect.element(field).toHaveFocus()
  await expect.element(field).toHaveValue(shown)
  expect(savedOf()).toBe(saved)
  expect(transactions()).toEqual([])
})

// После быстрого пополнения снять уже можно: ошибка о нехватке накопленного не должна оставаться у поля.
test('clears the withdraw error after a quick contribution', async () => {
  const goalId = useGoalStore.getState().goals[0]?.id ?? ''
  useGoalStore.getState().contribute(goalId, -1_000_000)
  const screen = await render(<ContributionScreen />)
  const field = screen.getByRole('textbox', { name: 'Другая сумма' })

  await field.fill('100000')
  await screen.getByRole('button', { name: 'Снять сумму' }).click()
  await expect.element(field).toHaveAccessibleDescription('Введите сумму не больше накопленной')

  await screen.getByRole('button', { name: '+500 тыс.' }).click()

  await expect.element(field).not.toHaveAttribute('aria-invalid')
  await expect.element(field).not.toHaveAccessibleDescription('Введите сумму не больше накопленной')
})

// Отмена снятия тоже возвращает накопленное: снять введённую сумму снова можно.
test('clears the withdraw error after an undone withdrawal', async () => {
  const screen = await render(<ContributionScreen />)
  const field = screen.getByRole('textbox', { name: 'Другая сумма' })
  await field.fill('1000000')
  await screen.getByRole('button', { name: 'Снять сумму' }).click()
  await expect.poll(savedOf).toBe(0)

  await field.fill('100000')
  await screen.getByRole('button', { name: 'Снять сумму' }).click()
  await expect.element(field).toHaveAccessibleDescription('Введите сумму не больше накопленной')

  await screen.getByRole('button', { name: 'Отменить' }).click()

  await expect.poll(savedOf).toBe(1_000_000)
  await expect.element(field).toHaveValue('100 000')
  await expect.element(field).not.toHaveAttribute('aria-invalid')
  await expect.element(field).not.toHaveAccessibleDescription()
})

test('withdraws everything that is saved', async () => {
  const screen = await render(<ContributionScreen />)

  await screen.getByRole('textbox', { name: 'Другая сумма' }).fill('1000000')
  await screen.getByRole('button', { name: 'Снять сумму' }).click()

  await expect.poll(savedOf).toBe(0)
  expect(transactions()).toEqual([])
})

test('undo returns a withdrawal to the savings and records nothing', async () => {
  const screen = await render(<ContributionScreen />)

  await screen.getByRole('textbox', { name: 'Другая сумма' }).fill('300000')
  await screen.getByRole('button', { name: 'Снять сумму' }).click()
  await expect.poll(savedOf).toBe(700_000)

  await screen.getByRole('button', { name: 'Отменить' }).click()

  await expect.poll(savedOf).toBe(1_000_000)
  expect(transactions()).toEqual([])
})

test('undo restores the savings and removes the expense', async () => {
  const screen = await render(<ContributionScreen />)

  await screen.getByRole('button', { name: '+100 тыс.' }).click()
  // Пополнение называется одним словом во всём приложении (AGENTS.md, «Тексты»), и в тосте тоже.
  await expect.element(screen.getByText('Цель пополнена на', { exact: false })).toBeVisible()

  await screen.getByRole('button', { name: 'Отменить' }).click()

  await expect.poll(savedOf).toBe(1_000_000)
  expect(transactions()).toEqual([])
})

// Пополнение записывает операцию «Сбережения», но XP за операцию даёт только её форма (AGENTS.md, «Данные»):
// пополнение их не начисляет, и отмена не снимает.
test('gives no XP for a top-up and takes none back on undo', async () => {
  useProgressStore.getState().addXp(XP.goalCreated)
  const screen = await render(<ContributionScreen />)

  await screen.getByRole('button', { name: '+100 тыс.' }).click()
  await expect.poll(transactions).toHaveLength(1)
  expect(useProgressStore.getState().xp).toBe(XP.goalCreated)

  await screen.getByRole('button', { name: 'Отменить' }).click()

  await expect.poll(transactions).toEqual([])
  expect(useProgressStore.getState().xp).toBe(XP.goalCreated)
})

// Отмена пополнения после снятия всего накопленного вернула бы лишнее: отменить можно только последнее действие.
test('keeps only the last action undoable', async () => {
  const screen = await render(<ContributionScreen />)

  await screen.getByRole('button', { name: '+500 тыс.' }).click()
  await screen.getByRole('textbox', { name: 'Другая сумма' }).fill('1500000')
  await screen.getByRole('button', { name: 'Снять сумму' }).click()
  await expect.poll(savedOf).toBe(0)

  await expect.element(screen.getByText('Снято', { exact: false })).toBeVisible()
  await expect.element(screen.getByText('Цель пополнена на', { exact: false })).not.toBeInTheDocument()

  await screen.getByRole('button', { name: 'Отменить' }).click()

  await expect.poll(savedOf).toBe(1_500_000)
  expect(transactions()).toMatchObject([{ amount: 500_000, categoryId: 'savings' }])
})

test('reports the goal as reached only when a top-up crosses the target', async () => {
  const screen = await render(<ContributionScreen />)

  await screen.getByRole('button', { name: '+1 млн' }).click()
  await expect.poll(savedOf).toBe(2_000_000)

  await screen.getByRole('button', { name: '+100 тыс.' }).click()
  await expect.poll(savedOf).toBe(2_100_000)

  expect(onGoalReached).toHaveBeenCalledOnce()
})

test('closes the undo toast when the goal screen goes away', async () => {
  const screen = await render(<ContributionScreen />)

  await screen.getByRole('button', { name: '+100 тыс.' }).click()
  const undo = screen.getByRole('button', { name: 'Отменить' })
  await expect.element(undo).toBeVisible()

  useGoalStore.getState().reset()

  // Сам тост живёт 10 секунд: короткое ожидание отличает закрытие от истечения таймаута.
  await expect.element(undo, { timeout: 1000 }).not.toBeInTheDocument()
  expect(transactions()).toHaveLength(1)
})
