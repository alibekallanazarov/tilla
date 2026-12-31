import { expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'

import { Segmented } from './Segmented'

const OPTIONS = [
  { label: 'Расход', value: 'expense' },
  { label: 'Доход', value: 'income' },
] as const

// Цвет кольца фокуса HeroUI (--focus), каким его вычисляет браузер.
function focusColor(): string {
  const probe = document.createElement('span')
  probe.style.color = 'var(--focus)'
  document.body.append(probe)
  const { color } = getComputedStyle(probe)
  probe.remove()

  return color
}

// Фокус получает скрытый input варианта, а кольцо рисует его подпись (WCAG 2.4.7): CSS radio не подключён, и без
// кольца кнопки-переключателя фокус с клавиатуры не было бы видно. Кольцо появляется с переходом, поэтому
// проверка повторяется.
test('shows a focus ring on the option focused from the keyboard', async () => {
  const screen = await render(<Segmented label="Тип операции" onChange={vi.fn()} options={OPTIONS} value="expense" />)
  const ringOf = (option: string) => getComputedStyle(screen.getByText(option).element()).boxShadow
  expect([ringOf('Расход'), ringOf('Доход')]).toEqual(['none', 'none'])

  await userEvent.tab()

  await expect.element(screen.getByRole('radio', { name: 'Расход' })).toHaveFocus()
  await expect.poll(() => ringOf('Расход')).toContain(focusColor())
  expect(ringOf('Доход')).toBe('none')

  await userEvent.keyboard('{ArrowRight}')

  await expect.element(screen.getByRole('radio', { name: 'Доход' })).toHaveFocus()
  await expect.poll(() => ringOf('Доход')).toContain(focusColor())
  await expect.poll(() => ringOf('Расход')).toBe('none')
})
