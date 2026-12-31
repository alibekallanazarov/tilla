import i18n from 'i18next'
import { beforeEach, expect, onTestFinished, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { page, userEvent, type Locator } from 'vitest/browser'

import { remainingPayments, useDebtStore, type Debt } from '~/entities/debt'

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
  // По умолчанию платежи уже идут: месяц первого не сохраняется.
  expect(useDebtStore.getState().debts[0]).not.toHaveProperty('startMonth')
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

// Вид долга — радиогруппа, день, первый платёж, месяц и год — списки: форма заполняется и отправляется без указателя.
test('creates a debt from the keyboard', async () => {
  const onSuccess = vi.fn()
  const screen = await render(<DebtForm onSuccess={onSuccess} />)
  const paymentDay = screen.getByRole('button', { exact: false, name: 'День платежа' })
  const startMonth = screen.getByRole('button', { exact: false, name: 'Первый платёж' })
  const endYear = screen.getByRole('button', { exact: false, name: 'Год' })

  // Tab ставит фокус на выбранный вид, стрелка выбирает соседний (шаблон радиогруппы WAI-ARIA APG).
  await userEvent.tab()
  await expect.element(screen.getByRole('radio', { name: 'Кредит' })).toHaveFocus()
  await userEvent.keyboard('{ArrowRight}')
  await expect.element(screen.getByRole('radio', { name: 'Рассрочка' })).toBeChecked()

  await userEvent.tab()
  await userEvent.keyboard('Магазин')
  await userEvent.tab()
  await userEvent.keyboard('500000')

  // Enter открывает список на первом или выбранном варианте, стрелка переходит к следующему, Enter выбирает его.
  await userEvent.tab()
  await expect.element(paymentDay).toHaveFocus()
  await userEvent.keyboard('{Enter}')
  await expect.element(screen.getByRole('option', { exact: true, name: '1' })).toHaveFocus()
  await userEvent.keyboard('{ArrowDown}{Enter}')
  await expect.element(paymentDay).toHaveTextContent('2')

  await userEvent.tab()
  await expect.element(startMonth).toHaveFocus()
  await userEvent.keyboard('{Enter}')
  await expect.element(screen.getByRole('option', { name: 'Платежи уже идут' })).toHaveFocus()
  await userEvent.keyboard('{ArrowDown}{Enter}')
  await expect.element(startMonth).toHaveTextContent('Январь 2027')

  // Список месяцев начинается с текущего, декабря 2026: год после него выбирается следующий.
  await userEvent.tab()
  await userEvent.keyboard('{Enter}')
  await expect.element(screen.getByRole('option', { name: 'Декабрь' })).toHaveFocus()
  await userEvent.keyboard('{Enter}')
  await userEvent.tab()
  await expect.element(endYear).toHaveFocus()
  await userEvent.keyboard('{Enter}')
  await expect.element(screen.getByRole('option', { name: '2026' })).toHaveFocus()
  await userEvent.keyboard('{ArrowDown}{Enter}')
  await expect.element(endYear).toHaveTextContent('2027')

  // Enter в поле ввода отправляет форму.
  await userEvent.tab()
  await expect.element(screen.getByRole('textbox', { name: 'Ставка, % годовых' })).toHaveFocus()
  await userEvent.keyboard('{Enter}')

  await vi.waitFor(() => {
    expect(onSuccess).toHaveBeenCalledOnce()
  })
  expect(useDebtStore.getState().debts).toMatchObject([
    {
      endMonth: '2027-12',
      lender: 'Магазин',
      payment: 500_000,
      paymentDay: 2,
      rate: 0,
      startMonth: '2027-01',
      type: 'installment',
    },
  ])
})

// Поле управляет React Hook Form: курсор остаётся у правки и после группировки.
test('keeps the caret in the middle of the amount', async () => {
  const screen = await render(<DebtForm onSuccess={vi.fn()} />)
  const amount = screen.getByRole('textbox', { name: 'Платёж в месяц, сум' })
  await amount.fill('1500000')
  const input = amount.element() as HTMLInputElement
  input.setSelectionRange(3, 3)

  await userEvent.keyboard('{Backspace}')

  await expect.element(amount).toHaveValue('100 000')
  expect(input.selectionStart).toBe(1)
})

// Месяц первого платежа виден в форме: другой месяц последнего его не меняет.
test('keeps the calculated first month when the last one is changed', async () => {
  const onSuccess = vi.fn()
  const screen = await render(<DebtForm draft={DRAFT} onSuccess={onSuccess} />)

  await expect
    .element(screen.getByRole('button', { exact: false, name: 'Первый платёж' }))
    .toHaveTextContent('Январь 2027')

  await screen.getByRole('textbox', { name: 'Кому должны' }).fill('Магазин')
  await choose(screen.getByRole('button', { exact: false, name: 'День платежа' }), '10')
  await choose(screen.getByRole('button', { exact: false, name: 'Год' }), '2028')
  await screen.getByRole('button', { name: 'Добавить долг' }).click()

  await vi.waitFor(() => {
    expect(onSuccess).toHaveBeenCalledOnce()
  })
  expect(useDebtStore.getState().debts).toMatchObject([{ endMonth: '2028-12', startMonth: '2027-01' }])
})

// День платежа в этом месяце ещё впереди, но первый платёж — в январе: с января по декабрь 2027 платежей 12, а не 13.
test('counts the payments from the chosen first month', async () => {
  vi.setSystemTime(new Date(2026, 11, 23))
  const onSuccess = vi.fn()
  const screen = await render(<DebtForm onSuccess={onSuccess} />)

  await screen.getByRole('textbox', { name: 'Кому должны' }).fill('Банк')
  await screen.getByRole('textbox', { name: 'Платёж в месяц, сум' }).fill('1000000')
  await choose(screen.getByRole('button', { exact: false, name: 'День платежа' }), '28')
  await choose(screen.getByRole('button', { exact: false, name: 'Первый платёж' }), 'Январь 2027')
  await choose(screen.getByRole('button', { exact: false, name: 'Год' }), '2027')
  await screen.getByRole('button', { name: 'Добавить долг' }).click()

  await vi.waitFor(() => {
    expect(onSuccess).toHaveBeenCalledOnce()
  })
  const { debts } = useDebtStore.getState()
  expect(debts).toMatchObject([{ endMonth: '2027-12', startMonth: '2027-01' }])
  expect(debts.map((debt) => remainingPayments(debt, '2026-12-23'))).toStrictEqual([12])
})

test('offers the next 12 months after the payments that have already started', async () => {
  const screen = await render(<DebtForm onSuccess={vi.fn()} />)

  await screen.getByRole('button', { exact: false, name: 'Первый платёж' }).click()

  const options = screen.getByRole('option')
  await expect.element(options.first()).toHaveTextContent('Платежи уже идут')
  await expect.element(options.nth(1)).toHaveTextContent('Январь 2027')
  await expect.element(options.last()).toHaveTextContent('Декабрь 2027')
  expect(options.elements()).toHaveLength(13)
})

// Последний платёж в декабре 2026 раньше первого, в марте 2027. Ошибка зависит от обоих месяцев: она появляется после
// ухода из последнего, а не при выборе его месяца и года, и пропадает, когда последний становится позже.
test('asks for a first payment not later than the last one', async () => {
  const screen = await render(<DebtForm onSuccess={vi.fn()} />)
  const startMonth = screen.getByRole('button', { exact: false, name: 'Первый платёж' })
  const endYear = screen.getByRole('button', { exact: false, name: 'Год' })

  await choose(startMonth, 'Март 2027')
  await choose(endYear, '2026')
  await expect.element(startMonth).not.toHaveAccessibleDescription()

  await screen.getByRole('textbox', { name: 'Ставка, % годовых' }).click()
  await expect.element(startMonth).toHaveAccessibleDescription('Выберите месяц не позже последнего платежа')

  await choose(endYear, '2027')
  await expect.element(startMonth).not.toHaveAccessibleDescription()
})

// Первый платёж взят из калькулятора, и его не трогали, а последний сделали раньше: ошибка появляется при отправке.
test('does not create a debt whose last payment was moved before the first one', async () => {
  const onSuccess = vi.fn()
  const screen = await render(<DebtForm draft={DRAFT} onSuccess={onSuccess} />)

  await choose(screen.getByRole('button', { exact: false, name: 'Год' }), '2026')
  await screen.getByRole('button', { name: 'Добавить долг' }).click()

  await expect
    .element(screen.getByRole('button', { exact: false, name: 'Первый платёж' }))
    .toHaveAccessibleDescription('Выберите месяц не позже последнего платежа')
  expect(onSuccess).not.toHaveBeenCalled()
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

// Списки дня и месяца — не поля ввода: фокус с ошибкой встаёт и на них.
test('moves focus to the day and then to the last month when only they are missing', async () => {
  const screen = await render(<DebtForm onSuccess={vi.fn()} />)
  await screen.getByRole('textbox', { name: 'Кому должны' }).fill('Банк')
  await screen.getByRole('textbox', { name: 'Платёж в месяц, сум' }).fill('500000')
  const submit = screen.getByRole('button', { name: 'Добавить долг' })
  const paymentDay = screen.getByRole('button', { exact: false, name: 'День платежа' })

  await submit.click()
  await expect.element(paymentDay).toHaveFocus()

  await choose(paymentDay, '15')
  await submit.click()
  const endMonth = screen.getByRole('group', { name: 'Месяц последнего платежа' })
  await expect.element(endMonth.getByRole('button').first()).toHaveFocus()
})

test('does not take more than 40 characters of the lender', async () => {
  const screen = await render(<DebtForm onSuccess={vi.fn()} />)
  const lender = screen.getByRole('textbox', { name: 'Кому должны' })

  await lender.click()
  await userEvent.keyboard('а'.repeat(45))

  await expect.element(lender).toHaveValue('а'.repeat(40))
  await expect.element(lender).toHaveAccessibleDescription('40/40')
})

// Месяц первого платежа наступил, пока форма открыта, и пропал из вариантов: поле говорит об этом словами приложения,
// а не строкой React Aria, которая на узбекском была бы английской.
test('names the first payment in the app language after its month has come', async () => {
  await i18n.changeLanguage('uz')
  onTestFinished(async () => {
    await i18n.changeLanguage('ru')
  })
  const screen = await render(<DebtForm draft={DRAFT} onSuccess={vi.fn()} />)
  const startMonth = screen.getByRole('button', { exact: false, name: 'Birinchi toʻlov' })
  await expect.element(startMonth).toHaveTextContent('Yanvar 2027')

  vi.setSystemTime(new Date(2027, 0, 1))
  await screen.getByRole('textbox', { name: 'Kimga qarzdorsiz' }).click()
  await userEvent.tab()

  await expect.element(startMonth).toHaveTextContent(i18n.t('debts.paymentsStarted'))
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

// Пустая ставка хранится как 0, но «0» в поле читался бы как условие договора.
test('leaves the rate empty for a debt saved without it', async () => {
  const debt = { ...SAVED, id: 'debt', rate: 0 }
  const screen = await render(<DebtForm debt={debt} onSuccess={vi.fn()} />)

  await expect.element(screen.getByRole('textbox', { name: 'Ставка, % годовых' })).toHaveValue('')
})

// Месяц первого платежа наступил: дальше долг хранится как любой, платежи по которому уже идут.
test('shows the payments as started once the first month has come', async () => {
  vi.setSystemTime(new Date(2027, 0, 5))
  const debt = { ...SAVED, id: useDebtStore.getState().addDebt(SAVED) }
  const onSuccess = vi.fn()
  const screen = await render(<DebtForm debt={debt} onSuccess={onSuccess} />)

  await expect
    .element(screen.getByRole('button', { exact: false, name: 'Первый платёж' }))
    .toHaveTextContent('Платежи уже идут')

  await screen.getByRole('button', { name: 'Сохранить' }).click()

  await vi.waitFor(() => {
    expect(onSuccess).toHaveBeenCalledOnce()
  })
  expect(useDebtStore.getState().debts).toMatchObject([{ endMonth: '2027-12' }])
  expect(useDebtStore.getState().debts[0]).not.toHaveProperty('startMonth')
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
