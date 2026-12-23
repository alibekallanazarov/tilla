import { beforeEach, expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { page, userEvent, type Locator } from 'vitest/browser'

import { useDebtStore, type Debt } from '~/entities/debt'

import { DebtForm } from './DebtForm'

const SAVED: Omit<Debt, 'id'> = {
  endMonth: '2027-12',
  lender: 'Банк',
  payment: 1_100_000,
  paymentDay: 10,
  rate: 24.5,
  startMonth: '2027-01',
  type: 'credit',
}

// Условия рассрочки из калькулятора.
const DRAFT = {
  endMonth: '2027-12',
  payment: 300_000,
  rate: 35.1,
  startMonth: '2027-01',
  type: 'installment',
} as const

// Открывает список и выбирает вариант.
async function choose(select: Locator, option: string): Promise<void> {
  await select.click()
  await page.getByRole('option', { exact: true, name: option }).click()
}

beforeEach(() => {
  vi.setSystemTime(new Date(2026, 11, 7))
  useDebtStore.getState().reset()
})

test('creates a debt with every field', async () => {
  const onSuccess = vi.fn()
  const screen = await render(<DebtForm onSuccess={onSuccess} />)

  await screen.getByText('Личный долг').click()
  await screen.getByRole('textbox', { name: 'Кому должны' }).fill('Магазин')
  await screen.getByRole('textbox', { name: 'Платёж в месяц, сум' }).fill('500000')
  await choose(screen.getByRole('button', { exact: false, name: 'День платежа' }), '31')
  await screen.getByRole('textbox', { name: 'Ставка, % годовых' }).fill('0')
  await choose(screen.getByRole('button', { exact: false, name: 'Год' }), '2026')
  await screen.getByRole('button', { name: 'Добавить долг' }).click()

  await vi.waitFor(() => {
    expect(onSuccess).toHaveBeenCalledOnce()
  })
  expect(useDebtStore.getState().debts).toMatchObject([
    {
      endMonth: '2026-12',
      lender: 'Магазин',
      payment: 500_000,
      paymentDay: 31,
      rate: 0,
      type: 'personal',
    },
  ])
})

test('creates a debt from the given terms', async () => {
  const onSuccess = vi.fn()
  const screen = await render(<DebtForm draft={DRAFT} onSuccess={onSuccess} />)

  await screen.getByRole('textbox', { name: 'Кому должны' }).fill('Магазин')
  await choose(screen.getByRole('button', { exact: false, name: 'День платежа' }), '10')
  await screen.getByRole('button', { name: 'Добавить долг' }).click()

  await vi.waitFor(() => {
    expect(onSuccess).toHaveBeenCalledOnce()
  })
  expect(useDebtStore.getState().debts).toMatchObject([{ ...DRAFT, lender: 'Магазин', paymentDay: 10 }])
})

// Месяц первого платежа — часть расчёта: с другим месяцем последнего платежи считаются с этого месяца.
test('forgets the calculated first month when the last one is changed', async () => {
  const onSuccess = vi.fn()
  const screen = await render(<DebtForm draft={DRAFT} onSuccess={onSuccess} />)

  await screen.getByRole('textbox', { name: 'Кому должны' }).fill('Магазин')
  await choose(screen.getByRole('button', { exact: false, name: 'День платежа' }), '10')
  await choose(screen.getByRole('button', { exact: false, name: 'Год' }), '2028')
  await screen.getByRole('button', { name: 'Добавить долг' }).click()

  await vi.waitFor(() => {
    expect(onSuccess).toHaveBeenCalledOnce()
  })
  expect(useDebtStore.getState().debts).toMatchObject([{ endMonth: '2028-12' }])
  expect(useDebtStore.getState().debts[0]).not.toHaveProperty('startMonth')
})

// Ипотека на 30 лет с первым платежом в следующем месяце: с января 2027 по декабрь 2056.
test('offers the last month of a new 30-year loan', async () => {
  const screen = await render(<DebtForm onSuccess={vi.fn()} />)

  await screen.getByRole('button', { exact: false, name: 'Год' }).click()

  await expect.element(screen.getByRole('option', { name: '2056' })).toBeInTheDocument()
})

test('shows what is missing on submit and does not create the debt', async () => {
  const onSuccess = vi.fn()
  const screen = await render(<DebtForm onSuccess={onSuccess} />)

  await screen.getByRole('button', { name: 'Добавить долг' }).click()

  const lender = screen.getByRole('textbox', { name: 'Кому должны' })
  // Описание поля — счётчик символов, затем ошибка; фокус встаёт на первое поле с ошибкой.
  await expect.element(lender).toHaveAccessibleDescription('0/40 Введите, кому вы должны')
  await expect.element(lender).toHaveFocus()
  await expect
    .element(screen.getByRole('textbox', { name: 'Платёж в месяц, сум' }))
    .toHaveAccessibleDescription('Введите сумму больше нуля')
  await expect
    .element(screen.getByRole('button', { exact: false, name: 'День платежа' }))
    .toHaveAccessibleDescription('Выберите день')
  await expect
    .element(screen.getByRole('button', { exact: false, name: 'Год' }))
    .toHaveAccessibleDescription('Выберите месяц')
  expect(onSuccess).not.toHaveBeenCalled()
  expect(useDebtStore.getState().debts).toStrictEqual([])
})

// Ставка 26,75 в пределах, но поле принимает десятые: сообщение говорит, что исправить.
test.for([
  ['120', 'Введите ставку от 0 до 100'],
  ['26,75', 'Введите ставку с одним знаком после запятой'],
] as const)('tells what is wrong with the rate %s', async ([value, message]) => {
  const screen = await render(<DebtForm onSuccess={vi.fn()} />)
  const rate = screen.getByRole('textbox', { name: 'Ставка, % годовых' })

  await rate.fill(value)
  await userEvent.tab()

  await expect.element(rate).toHaveAccessibleDescription(message)
})

// Двойное касание отправляет форму второй раз, пока она ещё не закрылась.
test('creates the debt once when submitted twice', async () => {
  const onSuccess = vi.fn()
  const screen = await render(<DebtForm onSuccess={onSuccess} />)
  await screen.getByRole('textbox', { name: 'Кому должны' }).fill('Банк')
  await screen.getByRole('textbox', { name: 'Платёж в месяц, сум' }).fill('100000')
  await choose(screen.getByRole('button', { exact: false, name: 'День платежа' }), '5')
  await choose(screen.getByRole('button', { exact: false, name: 'Год' }), '2027')
  const form = screen.getByRole('button', { name: 'Добавить долг' }).element().closest('form')

  form?.requestSubmit()
  form?.requestSubmit()

  await vi.waitFor(() => {
    expect(onSuccess).toHaveBeenCalledOnce()
  })
  expect(useDebtStore.getState().debts).toHaveLength(1)
})

test('saves changes to an existing debt', async () => {
  const debt = { ...SAVED, id: useDebtStore.getState().addDebt(SAVED) }
  const onSuccess = vi.fn()
  const screen = await render(<DebtForm debt={debt} onSuccess={onSuccess} />)

  // Ставка показана с десятичной запятой, как её вводят.
  await expect.element(screen.getByRole('textbox', { name: 'Ставка, % годовых' })).toHaveValue('24,5')

  await screen.getByRole('textbox', { name: 'Платёж в месяц, сум' }).fill('1000000')
  await screen.getByRole('button', { name: 'Сохранить' }).click()

  await vi.waitFor(() => {
    expect(onSuccess).toHaveBeenCalledOnce()
  })
  expect(useDebtStore.getState().debts).toStrictEqual([{ ...debt, payment: 1_000_000 }])
})

// Прошедшего месяца нет среди вариантов: поле открывается пустым и просит этот или более поздний.
test('asks for a new last month when the saved one has passed', async () => {
  const passed = { ...SAVED, endMonth: '2026-10' }
  const debt = { ...passed, id: useDebtStore.getState().addDebt(passed) }
  const onSuccess = vi.fn()
  const screen = await render(<DebtForm debt={debt} onSuccess={onSuccess} />)
  const endMonth = screen.getByRole('button', { exact: false, name: 'Месяц' })

  await expect.element(endMonth).toHaveTextContent('Месяц')

  await screen.getByRole('button', { name: 'Сохранить' }).click()

  await expect.element(endMonth).toHaveAccessibleDescription('Выберите этот или более поздний месяц')
  expect(onSuccess).not.toHaveBeenCalled()
})
