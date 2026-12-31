import { Toast, toast } from '@heroui/react'
import i18n from 'i18next'
import { beforeEach, expect, onTestFinished, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { page, userEvent } from 'vitest/browser'

import { useProgressStore, XP } from '~/entities/progress'
import { useTransactionStore } from '~/entities/transaction'

import { formatMonthName } from '~/shared/lib/date'

import { TransactionForm } from './TransactionForm'

vi.mock(import('~/shared/lib/date'), { spy: true })

beforeEach(() => {
  toast.clear()
  useProgressStore.getState().reset()
  useTransactionStore.getState().reset()
})

test('saves a valid expense, grants XP and reports success', async () => {
  const onSuccess = vi.fn()
  const screen = await render(<TransactionForm onSuccess={onSuccess} />)
  const amount = screen.getByRole('textbox', { name: 'Сумма, сум' })

  await amount.fill('1250000')
  await expect.element(amount).toHaveValue('1 250 000')

  await screen.getByText('Кафе').click()
  await screen.getByRole('textbox', { name: 'Комментарий' }).fill('Обед')
  await screen.getByRole('button', { name: 'Сохранить' }).click()

  await vi.waitFor(() => {
    expect(onSuccess).toHaveBeenCalledOnce()
  })
  expect(useTransactionStore.getState().transactions[0]).toMatchObject({
    amount: 1_250_000,
    categoryId: 'cafe',
    note: 'Обед',
    type: 'expense',
  })
  expect(useProgressStore.getState().xp).toBe(XP.transaction)
})

// Поле управляет React Hook Form: курсор остаётся у правки и после группировки, а форма сохраняет новую сумму.
test('keeps the caret in the middle of the amount and saves the edited sum', async () => {
  const onSuccess = vi.fn()
  const screen = await render(<TransactionForm onSuccess={onSuccess} />)
  const amount = screen.getByRole('textbox', { name: 'Сумма, сум' })
  await amount.fill('1500000')
  const input = amount.element() as HTMLInputElement
  input.setSelectionRange(3, 3)

  await userEvent.keyboard('{Backspace}')
  await expect.element(amount).toHaveValue('100 000')
  expect(input.selectionStart).toBe(1)

  await screen.getByText('Кафе').click()
  await screen.getByRole('button', { name: 'Сохранить' }).click()

  await vi.waitFor(() => {
    expect(onSuccess).toHaveBeenCalledOnce()
  })
  expect(useTransactionStore.getState().transactions[0]?.amount).toBe(100_000)
})

// Не поместившийся текст поле прокручивает, и первые цифры суммы пропадают из виду. 288px — ширина содержимого
// на экране 320px, валюта на узбекском шире, чем на русском, а четвёрка — самая широкая цифра шрифта.
test.for([8, 9, 12])('shows every digit of a %i-digit amount on a narrow screen', async (digits) => {
  await page.viewport(288, 640)
  await i18n.changeLanguage('uz')
  onTestFinished(async () => {
    await page.viewport(414, 896)
    await i18n.changeLanguage('ru')
  })
  const screen = await render(<TransactionForm onSuccess={vi.fn()} />)
  const amount = screen.getByRole('textbox').first()

  await amount.fill('4'.repeat(digits))
  await document.fonts.ready

  const input = amount.element()
  expect(input.scrollWidth).toBeLessThanOrEqual(input.clientWidth)
})

// Двойное касание отправляет форму второй раз, пока она ещё не закрылась.
test('saves the operation once when submitted twice', async () => {
  const onSuccess = vi.fn()
  const screen = await render(<TransactionForm onSuccess={onSuccess} />)
  await screen.getByRole('textbox', { name: 'Сумма, сум' }).fill('125000')
  const form = screen.getByRole('button', { name: 'Сохранить' }).element().closest('form')

  form?.requestSubmit()
  form?.requestSubmit()

  await vi.waitFor(() => {
    expect(onSuccess).toHaveBeenCalledOnce()
  })
  expect(useTransactionStore.getState().transactions).toHaveLength(1)
  expect(useProgressStore.getState().xp).toBe(XP.transaction)
})

test('undo removes the new operation together with its XP', async () => {
  const screen = await render(
    <>
      <TransactionForm onSuccess={vi.fn()} />
      <Toast.Provider />
    </>,
  )
  await screen.getByRole('textbox', { name: 'Сумма, сум' }).fill('125000')
  await screen.getByRole('button', { name: 'Сохранить' }).click()
  await expect.poll(() => useTransactionStore.getState().transactions).toHaveLength(1)

  await screen.getByRole('button', { name: 'Отменить' }).click()

  await expect.poll(() => useTransactionStore.getState().transactions).toEqual([])
  expect(useProgressStore.getState().xp).toBe(0)
})

test('saves from the keyboard', async () => {
  const onSuccess = vi.fn()
  const screen = await render(<TransactionForm onSuccess={onSuccess} />)
  await expect.element(screen.getByRole('textbox', { name: 'Сумма, сум' })).toHaveFocus()

  await userEvent.keyboard('50000{Enter}')

  await vi.waitFor(() => {
    expect(onSuccess).toHaveBeenCalledOnce()
  })
  expect(useTransactionStore.getState().transactions[0]).toMatchObject({ amount: 50_000, type: 'expense' })
})

test('edits a saved operation in place, without granting XP again', async () => {
  const onSuccess = vi.fn()
  useTransactionStore
    .getState()
    .addTransaction({ amount: 380_000, categoryId: 'cafe', date: '2026-01-15', note: 'Плов', type: 'expense' })
  const [transaction] = useTransactionStore.getState().transactions
  const screen = await render(<TransactionForm onSuccess={onSuccess} transaction={transaction} />)
  const amount = screen.getByRole('textbox', { name: 'Сумма, сум' })

  await expect.element(amount).toHaveValue('380 000')
  await expect.element(amount).not.toHaveFocus()
  await expect.element(screen.getByRole('radio', { name: /Кафе/ })).toBeChecked()

  await amount.fill('420000')
  await screen.getByRole('button', { name: 'Сохранить' }).click()

  await vi.waitFor(() => {
    expect(onSuccess).toHaveBeenCalledOnce()
  })
  expect(useTransactionStore.getState().transactions).toStrictEqual([{ ...transaction, amount: 420_000 }])
  expect(useProgressStore.getState().xp).toBe(0)
})

// Правка в том же месяце видна строкой в списке бюджета, а перенесённая в другой месяц операция из него
// пропадает: тост называет результат и даёт вернуть прежние значения.
test('confirms with undo only an edit that moves the operation to another month', async () => {
  vi.setSystemTime(new Date(2026, 11, 11))
  useTransactionStore
    .getState()
    .addTransaction({ amount: 380_000, categoryId: 'cafe', date: '2026-01-15', note: 'Плов', type: 'expense' })
  const [transaction] = useTransactionStore.getState().transactions
  const screen = await render(
    <>
      <TransactionForm onSuccess={vi.fn()} transaction={transaction} />
      <Toast.Provider />
    </>,
  )

  await screen.getByRole('textbox', { name: 'Сумма, сум' }).fill('420000')
  await screen.getByRole('button', { exact: false, name: 'Месяц' }).click()
  await screen.getByRole('option', { name: 'Февраль' }).click()
  await screen.getByRole('button', { name: 'Сохранить' }).click()

  await expect.poll(() => useTransactionStore.getState().transactions[0]?.date).toBe('2026-02-15')

  await screen.getByRole('button', { name: 'Отменить' }).click()

  await expect.poll(() => useTransactionStore.getState().transactions).toStrictEqual([transaction])
})

// Платёж по долгу: по debtId экран долга узнаёт, записан ли платёж месяца. Форма о связи не знает, но правка
// её не стирает, и отмена переноса возвращает платёж в свой месяц вместе с ней.
test('keeps the link to the debt when a payment is edited and when the move is undone', async () => {
  vi.setSystemTime(new Date(2026, 11, 11))
  useTransactionStore.getState().addTransaction({
    amount: 500_000,
    categoryId: 'loan',
    date: '2026-12-05',
    debtId: 'debt',
    note: 'Банк',
    type: 'expense',
  })
  const [payment] = useTransactionStore.getState().transactions
  const screen = await render(
    <>
      <TransactionForm onSuccess={vi.fn()} transaction={payment} />
      <Toast.Provider />
    </>,
  )

  await screen.getByRole('textbox', { name: 'Сумма, сум' }).fill('450000')
  await screen.getByRole('button', { exact: false, name: 'Месяц' }).click()
  await screen.getByRole('option', { name: 'Ноябрь' }).click()
  await screen.getByRole('button', { name: 'Сохранить' }).click()

  await expect
    .poll(() => useTransactionStore.getState().transactions)
    .toStrictEqual([{ ...payment, amount: 450_000, date: '2026-11-05' }])

  await screen.getByRole('button', { name: 'Отменить' }).click()

  await expect.poll(() => useTransactionStore.getState().transactions).toStrictEqual([payment])
})

test('shows no toast for an edit within the same month', async () => {
  useTransactionStore
    .getState()
    .addTransaction({ amount: 380_000, categoryId: 'cafe', date: '2026-01-15', note: 'Плов', type: 'expense' })
  const [transaction] = useTransactionStore.getState().transactions
  const onSuccess = vi.fn()
  const screen = await render(
    <>
      <TransactionForm onSuccess={onSuccess} transaction={transaction} />
      <Toast.Provider />
    </>,
  )

  await screen.getByRole('button', { exact: false, name: 'День' }).click()
  await screen.getByRole('option', { exact: true, name: '16' }).click()
  await screen.getByRole('button', { name: 'Сохранить' }).click()

  await vi.waitFor(() => {
    expect(onSuccess).toHaveBeenCalledOnce()
  })
  expect(useTransactionStore.getState().transactions[0]?.date).toBe('2026-01-16')
  // Тост появился бы со следующей отрисовкой после сохранения: проверка ждёт её, иначе она прошла бы и с тостом.
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  expect(screen.getByRole('alertdialog').query()).toBeNull()
})

// Шаблон радиогруппы (WAI-ARIA APG): Tab попадает на выбранный вариант, стрелки в любом направлении выбирают
// соседний, с первого — последний; Tab уходит из группы, а возврат в неё снова попадает на выбранный.
test('tabs to the selected category and selects others with arrows', async () => {
  const screen = await render(<TransactionForm onSuccess={vi.fn()} />)
  const selected = (name: string) => screen.getByRole('radio', { name })
  await expect.element(screen.getByRole('textbox', { name: 'Сумма, сум' })).toHaveFocus()

  await userEvent.tab()
  await expect.element(selected('Продукты')).toHaveFocus()

  await userEvent.keyboard('{ArrowLeft}')
  await expect.element(selected('Коммуналка')).toBeChecked()

  await userEvent.keyboard('{ArrowDown}')
  await expect.element(selected('Продукты')).toBeChecked()

  await userEvent.keyboard('{ArrowUp}{ArrowUp}{ArrowUp}')
  await expect.element(selected('Другое')).toBeChecked()
  await expect.element(selected('Другое')).toHaveFocus()

  await userEvent.tab()
  await expect.element(screen.getByRole('textbox', { name: 'Комментарий' })).toHaveFocus()

  await userEvent.tab({ shift: true })

  await expect.element(selected('Другое')).toHaveFocus()
})

test('switches categories when the type changes to income', async () => {
  const screen = await render(<TransactionForm onSuccess={vi.fn()} />)

  await screen.getByText('Доход').click()

  await expect.element(screen.getByRole('radio', { name: /Зарплата/ })).toBeChecked()
  await expect.element(screen.getByRole('radio', { name: /Кафе/ })).not.toBeInTheDocument()
})

// Тип переключили по ошибке и вернули: выбранная категория не подменяется молча категорией по умолчанию.
test('returns the chosen category when the type is switched back', async () => {
  const transaction = {
    amount: 2_000_000,
    categoryId: 'rent',
    date: '2026-12-02',
    id: 'rent',
    note: '',
    type: 'expense',
  } as const
  const screen = await render(<TransactionForm onSuccess={vi.fn()} transaction={transaction} />)

  await screen.getByText('Доход').click()
  await screen.getByText('Подработка').click()
  await screen.getByText('Расход').click()
  await expect.element(screen.getByRole('radio', { name: 'Жильё, аренда' })).toBeChecked()

  await screen.getByText('Доход').click()
  await expect.element(screen.getByRole('radio', { name: 'Подработка' })).toBeChecked()
})

const SAVINGS_HINT = 'Накопления цели от этой операции не изменятся. Пополняйте цель на её экране.'

// Выбор категории меняет только плитки. Перерисовка всей формы собирала бы заново и три списка даты: на среднем
// телефоне плитка отзывалась бы на касание заметно позже.
test('does not render the date lists again when a category is chosen', async () => {
  const screen = await render(<TransactionForm onSuccess={vi.fn()} />)
  await expect.element(screen.getByRole('radio', { name: 'Продукты' })).toBeChecked()
  const callsBefore = vi.mocked(formatMonthName).mock.calls.length

  await screen.getByText('Транспорт, такси').click()

  await expect.element(screen.getByRole('radio', { name: 'Транспорт, такси' })).toBeChecked()
  expect(vi.mocked(formatMonthName).mock.calls).toHaveLength(callsBefore)
})

test('says that a savings operation does not change goals', async () => {
  const screen = await render(<TransactionForm onSuccess={vi.fn()} />)
  const categories = screen.getByRole('radiogroup', { name: 'Категория' })

  await expect.element(screen.getByText(SAVINGS_HINT)).not.toBeInTheDocument()

  await screen.getByText('Сбережения').click()

  await expect.element(categories).toHaveAccessibleDescription(SAVINGS_HINT)
})

// Такую операцию записывает и пополнение цели: оно цель уже пополнило, а правка операции её не меняет.
test('says the same about a saved top-up of a goal', async () => {
  const topUp = {
    amount: 100_000,
    categoryId: 'savings',
    date: '2026-12-02',
    id: 'top-up',
    note: 'Отпуск',
    type: 'expense',
  } as const
  const screen = await render(<TransactionForm onSuccess={vi.fn()} transaction={topUp} />)

  await expect.element(screen.getByRole('radiogroup', { name: 'Категория' })).toHaveAccessibleDescription(SAVINGS_HINT)
})

test('shows no amount error before the first save, even after the focused amount loses focus', async () => {
  const screen = await render(<TransactionForm onSuccess={vi.fn()} />)
  const amount = screen.getByRole('textbox', { name: 'Сумма, сум' })

  await expect.element(amount).toHaveFocus()

  await screen.getByText('Доход').click()

  await expect.element(amount).toBeValid()
  await expect.element(amount).not.toHaveAccessibleDescription()
})

test('explains an invalid amount instead of saving', async () => {
  const onSuccess = vi.fn()
  const screen = await render(<TransactionForm onSuccess={onSuccess} />)
  const amount = screen.getByRole('textbox', { name: 'Сумма, сум' })

  await amount.fill('0')
  await screen.getByRole('button', { name: 'Сохранить' }).click()

  // React Hook Form переводит фокус на первое неверное поле, и скринридер зачитывает его ошибку.
  await expect.element(amount).toHaveFocus()
  await expect.element(amount).toBeInvalid()
  await expect.element(amount).toHaveAccessibleDescription('Введите сумму больше нуля')
  expect(onSuccess).not.toHaveBeenCalled()
  expect(useTransactionStore.getState().transactions).toStrictEqual([])
})

test('moves focus to an invalid date instead of saving', async () => {
  const onSuccess = vi.fn()
  const transaction = {
    amount: 50_000,
    categoryId: 'cafe',
    date: '2099-01-15',
    id: 'future',
    note: '',
    type: 'expense',
  } as const
  const screen = await render(<TransactionForm onSuccess={onSuccess} transaction={transaction} />)

  await screen.getByRole('button', { name: 'Сохранить' }).click()

  // Первый из трёх списков даты — день; скринридер читает ошибку вместе с ним.
  const day = screen.getByRole('button', { exact: false, name: 'День' })
  await expect.element(day).toHaveFocus()
  await expect.element(day).toHaveAccessibleDescription('Выберите сегодняшнюю или прошедшую дату')
  expect(onSuccess).not.toHaveBeenCalled()
})

// Предел сохранённой операции — 60 символов: лишнее не вводится, и об этом говорит счётчик.
test('stops the note at its limit and shows the count', async () => {
  const screen = await render(<TransactionForm onSuccess={vi.fn()} />)
  const note = screen.getByRole('textbox', { name: 'Комментарий' })
  await expect.element(note).toHaveAccessibleDescription('0/60')

  await note.fill('а'.repeat(59))
  await userEvent.type(note, 'бв')

  await expect.element(note).toHaveValue(`${'а'.repeat(59)}б`)
  await expect.element(note).toHaveAccessibleDescription('60/60')
})
