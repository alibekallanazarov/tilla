import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'

import { useDebtStore } from '~/entities/debt'

import { routeTree } from './generatedRouteTree'

const VALID = { endMonth: '2028-03', payment: '300000', rate: '35.1', startMonth: '2027-01', type: 'installment' }

const EMPTY_FORM = {
  month: 'Месяц',
  payment: '',
  rate: '',
  startMonth: 'Платежи уже идут',
  type: 'Кредит',
  year: 'Год',
}
const FILLED_FORM = {
  month: 'Март',
  payment: '300 000',
  rate: '35,1',
  startMonth: 'Январь 2027',
  type: 'Рассрочка',
  year: '2028',
}

beforeEach(() => {
  vi.setSystemTime(new Date(2026, 11, 15))
  useDebtStore.getState().reset()
})

// Форма нового долга, открытая по адресу с параметрами.
function renderNewDebt(search: Record<string, string>) {
  const url = `/debts/new?${new URLSearchParams(search).toString()}`
  const router = createRouter({ history: createMemoryHistory({ initialEntries: [url] }), routeTree })

  return render(<RouterProvider router={router} />)
}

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
    form: { ...FILLED_FORM, startMonth: 'Платежи уже идут' },
    name: 'drops only an invalid first month',
    search: { ...VALID, startMonth: '2027-13' },
  },
  {
    form: { ...FILLED_FORM, type: 'Кредит' },
    name: 'drops only an unknown type',
    search: { ...VALID, type: 'mortgage' },
  },
])('new debt form $name', async ({ form, search }) => {
  const screen = await renderNewDebt(search)

  await expect.element(screen.getByRole('radio', { name: form.type })).toBeChecked()
  await expect.element(screen.getByRole('textbox', { name: 'Платёж в месяц, сум' })).toHaveValue(form.payment)
  await expect.element(screen.getByRole('textbox', { name: 'Ставка, % годовых' })).toHaveValue(form.rate)
  const endMonth = screen.getByRole('group', { name: 'Месяц последнего платежа' })
  await expect.element(endMonth.getByRole('button').first()).toHaveTextContent(form.month)
  await expect.element(endMonth.getByRole('button').last()).toHaveTextContent(form.year)
  const startMonth = screen.getByRole('button', { exact: false, name: 'Первый платёж' })
  await expect.element(startMonth).toHaveTextContent(form.startMonth)
  // Кому должен и день платежа берут из договора: в параметрах их нет.
  await expect.element(screen.getByRole('textbox', { name: 'Кому должны' })).toHaveValue('')
  await expect.element(screen.getByRole('button', { exact: false, name: 'День платежа' })).toHaveTextContent('День')
})

// Поле «Первый платёж» предлагает 12 месяцев после текущего. Месяц позже них оно показать не может, и в форме видно
// «Платежи уже идут»: долг сохраняется таким, каким его видно, без месяца первого платежа.
test('new debt form does not save a first month that its field cannot show', async () => {
  const search = { ...VALID, endMonth: '2029-03', startMonth: '2028-06' }
  const screen = await renderNewDebt(search)
  const startMonth = screen.getByRole('button', { exact: false, name: 'Первый платёж' })
  await expect.element(startMonth).toHaveTextContent('Платежи уже идут')

  await screen.getByRole('textbox', { name: 'Кому должны' }).fill('Банк')
  await screen.getByRole('button', { exact: false, name: 'День платежа' }).click()
  await screen.getByRole('option', { exact: true, name: '10' }).click()
  await screen.getByRole('button', { name: 'Добавить долг' }).click()

  await expect.poll(() => useDebtStore.getState().debts).toHaveLength(1)
  expect(useDebtStore.getState().debts[0]).not.toHaveProperty('startMonth')
})
