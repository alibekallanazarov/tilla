import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'

import { routeTree } from './generatedRouteTree'

const VALID = { endMonth: '2028-03', payment: '300000', rate: '35.1', type: 'installment' }

const EMPTY_FORM = { month: 'Месяц', payment: '', rate: '', type: 'Кредит', year: 'Год' }
const FILLED_FORM = { month: 'Март', payment: '300 000', rate: '35,1', type: 'Рассрочка', year: '2028' }

beforeEach(() => {
  vi.setSystemTime(new Date(2026, 11, 15))
})

// Параметры проверяет validateSearch маршрута, поэтому здесь дерево маршрутов приложения: тесты страниц собирают
// своё, без него. Тест лежит здесь, а не рядом с маршрутом: в src/app/routes его подхватил бы генератор дерева.
test.for<{ form: typeof EMPTY_FORM; name: string; search: Record<string, string> }>([
  { form: FILLED_FORM, name: 'is filled from the search params', search: VALID },
  { form: EMPTY_FORM, name: 'is empty without search params', search: {} },
  {
    form: { ...FILLED_FORM, month: 'Месяц', year: 'Год' },
    name: 'drops only an invalid month',
    search: { ...VALID, endMonth: '2028-13' },
  },
  {
    form: { ...FILLED_FORM, payment: '' },
    name: 'drops only a fractional payment',
    search: { ...VALID, payment: '12345.67' },
  },
  { form: { ...FILLED_FORM, rate: '' }, name: 'drops only a rate above 100%', search: { ...VALID, rate: '100.1' } },
  {
    form: { ...FILLED_FORM, type: 'Кредит' },
    name: 'drops only an unknown type',
    search: { ...VALID, type: 'mortgage' },
  },
])('new debt form $name', async ({ form, search }) => {
  const url = `/debts/new?${new URLSearchParams(search).toString()}`
  const router = createRouter({ history: createMemoryHistory({ initialEntries: [url] }), routeTree })
  const screen = await render(<RouterProvider router={router} />)

  await expect.element(screen.getByRole('radio', { name: form.type })).toBeChecked()
  await expect.element(screen.getByRole('textbox', { name: 'Платёж в месяц, сум' })).toHaveValue(form.payment)
  await expect.element(screen.getByRole('textbox', { name: 'Ставка, % годовых' })).toHaveValue(form.rate)
  const endMonth = screen.getByRole('group', { name: 'Месяц последнего платежа' })
  await expect.element(endMonth.getByRole('button').first()).toHaveTextContent(form.month)
  await expect.element(endMonth.getByRole('button').last()).toHaveTextContent(form.year)
  // Кому должен и день платежа берут из договора: в параметрах их нет.
  await expect.element(screen.getByRole('textbox', { name: 'Кому должны' })).toHaveValue('')
  await expect.element(screen.getByRole('button', { exact: false, name: 'День платежа' })).toHaveTextContent('День')
})
