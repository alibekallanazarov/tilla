import { useState } from 'react'

import { expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'

import { AmountField } from './AmountField'

const onChange = vi.fn()

function renderField() {
  return render(<AmountField label="Сумма, сум" max={1_000_000} min={10_000} onChange={onChange} value={500_000} />)
}

test('groups digits while typing and reports the number', async () => {
  const screen = await renderField()
  const field = screen.getByRole('textbox', { name: 'Сумма, сум' })

  await field.fill('250000')

  await expect.element(field).toHaveValue('250 000')
  expect(onChange).toHaveBeenLastCalledWith(250_000)
})

test.for([
  { expected: 1_000_000, typed: '5000000' },
  { expected: 10_000, typed: '5' },
])('keeps the reported number within the range ($typed → $expected)', async ({ expected, typed }) => {
  const screen = await renderField()

  await screen.getByRole('textbox', { name: 'Сумма, сум' }).fill(typed)

  expect(onChange).toHaveBeenLastCalledWith(expected)
})

// Результат уже посчитан по максимуму: поле не должно показывать большее число без объяснения.
test('says the amount is above the maximum while typing', async () => {
  const screen = await renderField()
  const field = screen.getByRole('textbox', { name: 'Сумма, сум' })
  await expect.element(screen.getByRole('alert')).not.toBeInTheDocument()

  await field.fill('5000000')

  await expect.element(field).toBeInvalid()
  await expect.element(field).toHaveAccessibleDescription('10 000 – 1 000 000 Введите сумму не больше 1 000 000')
  // Фокус уже в поле, и новое описание скринридер сам не прочитал бы, а при уходе из поля сумма заменяется
  // (WCAG 4.1.3).
  await expect.element(screen.getByRole('alert')).toMatchTextContent('Введите сумму не больше 1 000 000')
})

// Цифры, которых ещё не хватает до минимума, не ошибка: ввод не закончен.
test('does not flag an amount below the minimum while typing', async () => {
  const screen = await renderField()
  const field = screen.getByRole('textbox', { name: 'Сумма, сум' })

  await field.fill('5')

  await expect.element(field).not.toBeInvalid()
})

test('restores the current value when the field is left empty', async () => {
  const screen = await renderField()
  const field = screen.getByRole('textbox', { name: 'Сумма, сум' })

  await field.fill('')
  await userEvent.tab()

  expect(onChange).not.toHaveBeenCalled()
  await expect.element(field).toHaveValue('500 000')
})

// Значение хранит вызывающий код, как в калькуляторах.
function StatefulField() {
  const [value, setValue] = useState(500_000)

  return <AmountField label="Сумма, сум" max={1_000_000} min={10_000} onChange={setValue} value={value} />
}

test.for([
  { shown: '1 000 000', typed: '5000000' },
  { shown: '10 000', typed: '5' },
])('shows the nearest allowed value on leaving the field ($typed → $shown)', async ({ shown, typed }) => {
  const screen = await render(<StatefulField />)
  const field = screen.getByRole('textbox', { name: 'Сумма, сум' })

  await field.fill(typed)
  await userEvent.tab()

  await expect.element(field).toHaveValue(shown)
})

// «Готово» на экранной клавиатуре (Enter) скрывает её, но фокус остаётся в поле: без исправления поле показывало бы
// одну сумму, а результат под ним был бы посчитан по другой.
test.for([
  { shown: '1 000 000', typed: '5000000' },
  { shown: '10 000', typed: '5' },
  { shown: '500 000', typed: '' },
])('shows the allowed value when Enter is pressed in the field ("$typed" → $shown)', async ({ shown, typed }) => {
  const screen = await render(<StatefulField />)
  const field = screen.getByRole('textbox', { name: 'Сумма, сум' })

  await field.fill(typed)
  await userEvent.keyboard('{Enter}')

  await expect.element(field).toHaveValue(shown)
  await expect.element(field).toHaveFocus()
})

// Группировка меняет длину текста: курсор не должен уходить в конец, иначе правка в середине суммы сбивается.
test.for([
  { caret: 3, expected: '100 000', expectedCaret: 1, name: 'deleting a digit in the middle' },
  { caret: 2, expected: '1 500 000', expectedCaret: 1, name: 'deleting a separator' },
])('keeps the caret in place when $name', async ({ caret, expected, expectedCaret }) => {
  const screen = await render(<StatefulField />)
  const field = screen.getByRole('textbox', { name: 'Сумма, сум' })
  await field.fill('1500000')
  const input = field.element() as HTMLInputElement
  input.setSelectionRange(caret, caret)

  await userEvent.keyboard('{Backspace}')

  await expect.element(field).toHaveValue(expected)
  expect(input.selectionStart).toBe(expectedCaret)
})

// Delete перед пробелом между разрядами удаляет только пробел, и группировка возвращает его на место: без переноса
// курсора за пробел клавиша ничего не меняла бы, сколько её ни нажимай.
test('deletes the next digit when Delete is pressed before a separator', async () => {
  const screen = await render(<StatefulField />)
  const field = screen.getByRole('textbox', { name: 'Сумма, сум' })
  await field.fill('1500000')
  const input = field.element() as HTMLInputElement
  input.setSelectionRange(1, 1)

  await userEvent.keyboard('{Delete}{Delete}')

  await expect.element(field).toHaveValue('100 000')
  expect(input.selectionStart).toBe(1)
})

test('shows the allowed range', async () => {
  const screen = await renderField()

  const field = screen.getByRole('textbox', { name: 'Сумма, сум' })
  await expect.element(field).toHaveAccessibleDescription('10 000 – 1 000 000')
})
