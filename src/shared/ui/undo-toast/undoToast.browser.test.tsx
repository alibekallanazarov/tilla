import { Toast, toast } from '@heroui/react'
import { afterEach, expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'

import { showUndoToast } from './undoToast'

afterEach(() => {
  toast.clear()
})

// Нажатие без указателя: так в тесте можно нажать кнопку тоста, который уже уходит с анимацией.
function press(button: Element): void {
  button.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
}

// Закрытый тост уходит с анимацией, и кнопка в нём ещё нажимается: двойное касание вернуло бы удалённое дважды.
test('undoes once when "Undo" is pressed twice', async () => {
  const screen = await render(<Toast.Provider />)
  const onUndo = vi.fn()

  showUndoToast('Цель удалена', 'Отменить', onUndo)
  const undo = screen.getByRole('button', { name: 'Отменить' })
  await expect.element(undo).toBeVisible()

  const button = undo.element()
  press(button)
  press(button)

  await expect.element(screen.getByText('Цель удалена')).not.toBeInTheDocument()
  expect(onUndo).toHaveBeenCalledOnce()
})

// 4 секунд HeroUI мало, чтобы дотянуться до «Отменить» (WCAG 2.2.1).
test('stays on the screen for ten seconds', async () => {
  const screen = await render(<Toast.Provider />)
  vi.useFakeTimers()

  showUndoToast('Цель удалена', 'Отменить', vi.fn())
  const message = screen.getByText('Цель удалена')
  await expect.element(message).toBeVisible()

  await vi.advanceTimersByTimeAsync(9000)
  await expect.element(message).toBeVisible()

  await vi.advanceTimersByTimeAsync(1500)
  await expect.element(message).not.toBeInTheDocument()
})

// Новое действие закрывает прежний тост: отмена в нём, пока он уходит, разошлась бы с порядком действий.
test('does not undo from a toast that is already closing', async () => {
  const screen = await render(<Toast.Provider />)
  const onUndo = vi.fn()

  const toastId = showUndoToast('Цель пополнена на 500 000 сум', 'Отменить', onUndo)
  const undo = screen.getByRole('button', { name: 'Отменить' })
  await expect.element(undo).toBeVisible()

  const button = undo.element()
  toast.close(toastId)
  press(button)

  await expect.element(screen.getByText('Цель пополнена на 500 000 сум')).not.toBeInTheDocument()
  expect(onUndo).not.toHaveBeenCalled()
})
