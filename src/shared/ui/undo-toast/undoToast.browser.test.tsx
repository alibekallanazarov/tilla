import { Toast, toast } from '@heroui/react'
import { expect, onTestFinished, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'

import { showUndoToast } from './undoToast'

// Нажатие без указателя: так в тесте можно нажать кнопку тоста, который уже уходит с анимацией.
function press(button: Element): void {
  button.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
}

// Закрытый тост уходит с анимацией, и кнопка в нём ещё нажимается: двойное касание вернуло бы удалённое дважды.
test('undoes once when "Undo" is pressed twice', async () => {
  onTestFinished(() => {
    toast.clear()
  })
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

// Новое действие закрывает прежний тост: отмена в нём, пока он уходит, разошлась бы с порядком действий.
test('does not undo from a toast that is already closing', async () => {
  onTestFinished(() => {
    toast.clear()
  })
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
