import { z } from 'zod'

import { parseAmount } from '~/shared/lib/format'

// Сумма, введённая пользователем ("1 250 000") → целые сумы. parseAmount возвращает целое число больше нуля
// или null. Сообщения об ошибках — ключи i18n, переводятся там, где ошибка показывается.
export const amountSchema = z
  .string()
  .transform((value) => parseAmount(value))
  .pipe(z.number({ error: 'validation.amount' }))

// Необязательная сумма: пустой ввод и ноль (поле сводит "000" к "0") означают 0. Своё сообщение у union:
// когда не подходит ни одна ветка, Zod выдаёт общее «Invalid input», а не ошибку ветки.
export const optionalAmountSchema = z.union([z.literal(['', '0']).transform(() => 0), amountSchema], {
  error: 'validation.amount',
})

// Массив сохранённых записей: невалидные отбрасываются по одной, так что одна повреждённая запись
// не губит остальные.
export const recordsSchema = <Item extends z.ZodType>(item: Item) =>
  z.array(z.unknown()).transform((values) =>
    values.flatMap((value) => {
      const result = item.safeParse(value)

      return result.success ? [result.data] : []
    }),
  )
