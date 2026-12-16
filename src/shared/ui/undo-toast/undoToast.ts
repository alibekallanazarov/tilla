import { toast } from '@heroui/react'

// 4 секунды HeroUI по умолчанию мало, чтобы дотянуться до «Отменить» на телефоне: на открытом экране таймер
// встаёт на паузу только при наведении или фокусе, а у касания наведения нет (WCAG 2.2.1). Ещё HeroUI
// останавливает таймер, пока вкладка скрыта.
const UNDO_TOAST_MS = 10_000

// Тост о результате действия с кнопкой отмены; возвращает id тоста. После отмены тост закрывается.
export function showUndoToast(message: string, undoText: string, onUndo: () => void): string {
  // Закрытый тост ещё около 300 мс уходит с анимацией, и «Отменить» в нём нажимается. Сразу HeroUI убирает тост
  // только при системной настройке prefers-reduced-motion, data-reduce-motion приложения на это не влияет.
  // Отмена после закрытия (своей отменой, новым действием, уходом с экрана) вернула бы удалённое дважды
  // или не по порядку. HeroUI вызывает onClose в момент закрытия, а не после анимации.
  let isClosed = false
  const toastId = toast(message, {
    actionProps: {
      children: undoText,
      onPress: () => {
        if (isClosed) {
          return
        }

        onUndo()
        toast.close(toastId)
      },
      size: 'lg',
      variant: 'tertiary',
    },
    onClose: () => {
      isClosed = true
    },
    timeout: UNDO_TOAST_MS,
  })

  return toastId
}
