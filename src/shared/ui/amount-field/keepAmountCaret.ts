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

  input.value = value
  input.setSelectionRange(caret, caret)
}
