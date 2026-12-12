import { Input, Label, TextField } from '@heroui/react'
import { expect, test } from 'vitest'
import { render } from 'vitest-browser-react'

import { FieldError } from './FieldError'

function renderField(message: string | undefined) {
  return render(
    <TextField isInvalid>
      <Label>Сумма</Label>
      <Input />
      <FieldError message={message} />
    </TextField>,
  )
}

test.for([
  { expected: 'Введите сумму больше нуля', message: 'validation.amount', name: 'translates a validation key' },
  {
    expected: 'Проверьте значение',
    message: 'Too big: expected string to have <=40 characters',
    name: 'falls back to a generic text for a built-in Zod message',
  },
  { expected: 'Проверьте значение', message: 'validation.unknown', name: 'falls back for an unknown key' },
])('$name', async ({ expected, message }) => {
  const screen = await renderField(message)
  const input = screen.getByRole('textbox', { name: 'Сумма' })

  await expect.element(input).toBeInvalid()
  await expect.element(input).toHaveAccessibleDescription(expected)
})

test('shows no description without a message', async () => {
  const screen = await renderField(undefined)

  await expect.element(screen.getByRole('textbox', { name: 'Сумма' })).not.toHaveAccessibleDescription()
})
