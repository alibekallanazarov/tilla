import type { ChangeEvent } from 'react'

import { formatAmountInputAt } from '~/shared/lib/format'

// onChange для Input суммы, которую поле группирует при вводе (formatAmountInput). React записывает в поле
// новое значение другой длины, и браузер переносит курсор в конец: правка в середине суммы сбивалась бы.
// Обработчик сам записывает отформатированное значение и ставит курсор после тех же цифр; React видит
// в поле то же значение и его не трогает. React Aria выполняет этот обработчик вслед за onChange у TextField
// (mergeProps объединяет обработчики), а значение и его проверка по-прежнему идут через TextField.
export function keepAmountCaret(event: ChangeEvent<HTMLInputElement>): void {
  const input = event.currentTarget
  const { caret, value } = formatAmountInputAt(input.value, input.selectionStart ?? input.value.length)
  // Delete перед пробелом между разрядами удаляет только его, и группировка возвращает пробел на место. Курсор
  // переносится за пробел: иначе клавиша ничего не меняла бы. Backspace переносит курсор сам.
  const isForwardDelete = 'inputType' in event.nativeEvent && event.nativeEvent.inputType === 'deleteContentForward'
  const position = isForwardDelete && value[caret] === ' ' ? caret + 1 : caret

  input.value = value
  input.setSelectionRange(position, position)
}
