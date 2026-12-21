import { beforeEach, expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'

import { useGoalStore } from '~/entities/goal'

import { ResetDataButton } from './ResetDataButton'

// Подмена SDK: приложение в клиенте Telegram, DeviceStorage нет (сторы пишут в localStorage). Попап по умолчанию
// недоступен, как в старых клиентах: тогда подтверждает диалог приложения.
const sdk = vi.hoisted(() => ({
  deviceStorage: { getItem: { isAvailable: vi.fn(() => false) } },
  hapticFeedback: { notificationOccurred: { ifAvailable: vi.fn() } },
  isTMA: vi.fn(() => true),
  popup: {
    isOpened: vi.fn(() => false),
    show: Object.assign(
      vi.fn(() => Promise.resolve<string | undefined>(undefined)),
      { isAvailable: vi.fn(() => false) },
    ),
  },
  retrieveLaunchParams: vi.fn(() => ({})),
}))

vi.mock(import('@tma.js/sdk-react'), () => sdk as unknown as typeof import('@tma.js/sdk-react'))

const onReset = vi.fn()

beforeEach(() => {
  useGoalStore.getState().reset()
  useGoalStore
    .getState()
    .addGoal({ deadline: '2099-01', icon: 'reserve', saved: 0, target: 1_000_000, title: 'Подушка' })
})

// Вне Telegram подтверждение — AlertDialog: кнопки названы по действию.
test.for([
  { answer: 'Отмена', goalsLeft: 1, resets: 0 },
  { answer: 'Удалить все данные', goalsLeft: 0, resets: 1 },
])('deletes the data only when confirmed ($answer)', async ({ answer, goalsLeft, resets }) => {
  const screen = await render(<ResetDataButton onReset={onReset} />)

  await screen.getByRole('button', { name: 'Удалить все данные' }).click()
  const dialog = screen.getByRole('alertdialog', { name: 'Удалить все данные?' })
  await expect.element(dialog).toBeVisible()

  await dialog.getByRole('button', { name: answer }).click()

  await expect.element(dialog).not.toBeInTheDocument()
  expect(useGoalStore.getState().goals).toHaveLength(goalsLeft)
  expect(onReset).toHaveBeenCalledTimes(resets)
})

// В Telegram подтверждение — нативный попап, диалог приложения не открывается.
test.for([
  { confirmed: false, goalsLeft: 1, resets: 0 },
  { confirmed: true, goalsLeft: 0, resets: 1 },
])('asks in the Telegram popup (confirmed: $confirmed)', async ({ confirmed, goalsLeft, resets }) => {
  sdk.popup.show.isAvailable.mockReturnValue(true)
  // Telegram возвращает id нажатой кнопки; у кнопки отмены id пустой.
  sdk.popup.show.mockResolvedValue(confirmed ? 'ok' : '')
  const screen = await render(<ResetDataButton onReset={onReset} />)

  await screen.getByRole('button', { name: 'Удалить все данные' }).click()

  await expect.poll(() => onReset.mock.calls.length).toBe(resets)
  expect(sdk.popup.show).toHaveBeenCalledWith({
    buttons: [
      { id: 'ok', text: 'Удалить все данные', type: 'destructive' },
      { text: 'Отмена', type: 'default' },
    ],
    message: 'Операции, цели, долги и прогресс удалятся. Отменить это нельзя.',
    title: 'Удалить все данные?',
  })
  expect(useGoalStore.getState().goals).toHaveLength(goalsLeft)
  await expect.element(screen.getByRole('alertdialog')).not.toBeInTheDocument()
})

// Диалог открывается с фокусом на отмене, Esc закрывает его без удаления, фокус возвращается на кнопку.
test('keeps the data when the dialog is closed from the keyboard', async () => {
  const screen = await render(<ResetDataButton onReset={onReset} />)
  const button = screen.getByRole('button', { name: 'Удалить все данные' })

  await userEvent.tab()
  await expect.element(button).toHaveFocus()

  await userEvent.keyboard('{Enter}')
  const dialog = screen.getByRole('alertdialog')
  await expect
    .element(dialog)
    .toHaveAccessibleDescription('Операции, цели, долги и прогресс удалятся. Отменить это нельзя.')
  await expect.element(dialog.getByRole('button', { name: 'Отмена' })).toHaveFocus()

  await userEvent.keyboard('{Escape}')

  await expect.element(screen.getByRole('alertdialog')).not.toBeInTheDocument()
  await expect.element(button).toHaveFocus()
  expect(useGoalStore.getState().goals).toHaveLength(1)
})
