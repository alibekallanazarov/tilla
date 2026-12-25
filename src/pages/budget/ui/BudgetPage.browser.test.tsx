import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'

import { useTransactionStore, type Transaction } from '~/entities/transaction'

import { BudgetPage } from './BudgetPage'

function add(transaction: Omit<Transaction, 'id'>): void {
  useTransactionStore.getState().addTransaction(transaction)
}

async function renderBudgetPage(path = '/budget') {
  const rootRoute = createRootRoute()
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: [path] }),
    routeTree: rootRoute.addChildren([
      createRoute({ component: BudgetPage, getParentRoute: () => rootRoute, path: '/budget' }),
    ]),
  })

  return render(<RouterProvider router={router} />)
}

// Текст с обычными пробелами вместо неразрывных: в суммах они неразрывные.
function textOf(element: Element | null): string {
  return element?.textContent.replaceAll(/\s/gu, ' ') ?? ''
}

beforeEach(() => {
  vi.setSystemTime(new Date(2026, 11, 15))
  useTransactionStore.getState().reset()
})

// Пустым бывает и текущий месяц, когда операции есть только в прошлых.
test('says that a month has no operations and offers to add one', async () => {
  add({ amount: 30_000, categoryId: 'cafe', date: '2026-11-20', note: '', type: 'expense' })
  const screen = await renderBudgetPage()

  await expect.element(screen.getByRole('heading', { name: 'Операций пока нет' })).toBeVisible()
  await expect.element(screen.getByRole('link', { name: 'Добавить операцию' })).toBeVisible()
  await expect.element(screen.getByRole('heading', { name: 'Расходы по категориям' })).not.toBeInTheDocument()
})

// Зарплата записана задним числом, после покупки: порядок задаёт дата, а не порядок записи.
test('lists operations of the current month by day, newest day first', async () => {
  add({ amount: 150_000, categoryId: 'food', date: '2026-12-10', note: 'Рынок', type: 'expense' })
  add({ amount: 5_000_000, categoryId: 'salary', date: '2026-12-01', note: 'Зарплата', type: 'income' })
  add({ amount: 30_000, categoryId: 'cafe', date: '2026-11-20', note: 'Ноябрьский обед', type: 'expense' })
  const screen = await renderBudgetPage()

  await expect.element(screen.getByRole('heading', { level: 1, name: 'Декабрь 2026' })).toBeVisible()
  const days = screen.getByRole('region')
  await expect.element(days.nth(0)).toHaveAccessibleName('10 дек.')
  await expect.element(days.nth(1)).toHaveAccessibleName('1 дек.')
  expect(days.elements()).toHaveLength(2)
  // Суммы со знаком: доход +, расход −.
  expect(
    screen
      .getByRole('link', { name: /Зарплата|Рынок/ })
      .elements()
      .map(textOf),
  ).toStrictEqual(['РынокПродукты−150 000 сум', 'ЗарплатаЗарплата+5 000 000 сум'])
  await expect.element(screen.getByText('Ноябрьский обед')).not.toBeInTheDocument()
})

test('names the last two days in words', async () => {
  for (const date of ['2026-12-13', '2026-12-14', '2026-12-15']) {
    add({ amount: 10_000, categoryId: 'cafe', date, note: '', type: 'expense' })
  }
  const screen = await renderBudgetPage()

  const days = screen.getByRole('region')
  await expect.element(days.nth(0)).toHaveAccessibleName('Сегодня')
  await expect.element(days.nth(1)).toHaveAccessibleName('Вчера')
  await expect.element(days.nth(2)).toHaveAccessibleName('13 дек.')
})

test('lists expense categories with their totals, largest first', async () => {
  add({ amount: 5_000_000, categoryId: 'salary', date: '2026-12-01', note: '', type: 'income' })
  add({ amount: 100_000, categoryId: 'cafe', date: '2026-12-02', note: '', type: 'expense' })
  add({ amount: 2_000_000, categoryId: 'rent', date: '2026-12-03', note: '', type: 'expense' })
  add({ amount: 50_000, categoryId: 'cafe', date: '2026-12-04', note: '', type: 'expense' })
  add({ amount: 300_000, categoryId: 'food', date: '2026-12-05', note: '', type: 'expense' })
  const screen = await renderBudgetPage()

  await expect.element(screen.getByRole('heading', { level: 2, name: 'Расходы по категориям' })).toBeVisible()
  // Список категорий — первый на экране; доходы в нём не участвуют.
  const categories = screen.getByRole('list').first().getByRole('listitem')
  expect(categories.elements().map(textOf)).toStrictEqual([
    'Жильё, аренда2 000 000 сум',
    'Продукты300 000 сум',
    'Кафе150 000 сум',
  ])
  // Полоса самой крупной категории — во всю ширину, остальные — в доле от неё.
  const shares = categories.elements().map((item) => {
    const track = item.lastElementChild
    const bar = track?.firstElementChild

    return (bar?.getBoundingClientRect().width ?? 0) / (track?.getBoundingClientRect().width ?? 1)
  })
  expect(shares).toStrictEqual([expect.closeTo(1, 2), expect.closeTo(0.15, 2), expect.closeTo(0.075, 2)])
})

test('explains the budget rule with the income and sums of the month', async () => {
  add({ amount: 5_000_000, categoryId: 'salary', date: '2026-12-01', note: '', type: 'income' })
  add({ amount: 2_000_000, categoryId: 'rent', date: '2026-12-03', note: '', type: 'expense' })
  const screen = await renderBudgetPage()

  const heading = screen.getByRole('heading', { level: 2, name: 'Правило 50/30/20' })
  await expect.element(heading).toBeVisible()
  expect(textOf(heading.element().parentElement)).toBe('Правило 50/30/20Доходы: 5 000 000 сум')
  // Подсказки к корзинам и суммы под долями.
  await expect.element(screen.getByText('Вклады и пополнения целей')).toBeVisible()
  expect(textOf(screen.getByRole('definition').first().element())).toBe('40 % / 50 %2 000 000 сум')
})

// Итог из 13 цифр не помещается рядом с заголовком на экране 320px (288px — ширина содержимого).
test('fits the largest total of expenses on a narrow screen', async () => {
  add({ amount: 999_999_999_999, categoryId: 'rent', date: '2026-12-03', note: '', type: 'expense' })
  add({ amount: 999_999_999_999, categoryId: 'food', date: '2026-12-05', note: '', type: 'expense' })
  const screen = await renderBudgetPage()
  screen.container.style.width = '288px'

  const heading = screen.getByRole('heading', { level: 2, name: 'Расходы по категориям' })
  await expect.element(heading).toBeVisible()
  const header = heading.element().parentElement
  expect(textOf(header)).toBe('Расходы по категориям1 999 999 999 998 сум')
  expect(header?.scrollWidth).toBe(header?.clientWidth)
})

test('hides expenses by category in a month with income only', async () => {
  add({ amount: 5_000_000, categoryId: 'salary', date: '2026-12-01', note: '', type: 'income' })
  const screen = await renderBudgetPage()

  await expect.element(screen.getByRole('heading', { level: 2, name: 'Правило 50/30/20' })).toBeVisible()
  await expect.element(screen.getByRole('heading', { name: 'Расходы по категориям' })).not.toBeInTheDocument()
})

test('names an operation without a note by its category', async () => {
  add({ amount: 40_000, categoryId: 'transport', date: '2026-12-10', note: '', type: 'expense' })
  const screen = await renderBudgetPage()

  const operation = screen.getByRole('link', { exact: false, name: 'Транспорт, такси' })
  await expect.element(operation).toBeVisible()
  // Категория не повторяется второй строкой, как под комментарием.
  expect(textOf(operation.element())).toBe('Транспорт, такси−40 000 сум')
})

test('switches the month from the keyboard', async () => {
  const screen = await renderBudgetPage()

  await userEvent.tab()
  await expect.element(screen.getByRole('button', { name: 'Предыдущий месяц' })).toHaveFocus()

  await userEvent.keyboard('{Enter}')

  await expect.element(screen.getByRole('heading', { level: 1, name: 'Ноябрь 2026' })).toBeVisible()
})

// На текущем месяце кнопка отключается вместе с фокусом: он переходит на заголовок (WCAG 2.4.3). Уже с новым
// месяцем: с прежним скринридер назвал бы месяц, с которого ушли.
test('moves focus to the new month when the next month button turns off', async () => {
  const screen = await renderBudgetPage('/budget?month=2026-10')
  const title = screen.getByRole('heading', { level: 1 })
  const next = screen.getByRole('button', { name: 'Следующий месяц' })
  await expect.element(next).toBeVisible()
  const announced = vi.fn()
  title.element().addEventListener('focus', () => {
    announced(title.element().textContent)
  })
  next.element().focus()

  await userEvent.keyboard('{Enter}')
  await expect.element(title).toHaveTextContent('Ноябрь 2026')
  await expect.element(next).toHaveFocus()

  await userEvent.keyboard('{Enter}')

  await expect.element(title).toHaveFocus()
  expect(announced.mock.calls).toStrictEqual([['Декабрь 2026']])
})

// Экран открыт до полуночи, а кнопка нажата уже в новом месяце: декабрь теперь прошлый месяц, но он следующий.
test('does not skip a month when a new one begins on the open screen', async () => {
  vi.setSystemTime(new Date(2026, 11, 31, 23, 59))
  const screen = await renderBudgetPage('/budget?month=2026-11')
  const next = screen.getByRole('button', { name: 'Следующий месяц' })
  await expect.element(next).toBeVisible()

  vi.setSystemTime(new Date(2027, 0, 1, 0, 1))
  await next.click()

  await expect.element(screen.getByRole('heading', { level: 1, name: 'Декабрь 2026' })).toBeVisible()
  await expect.element(next).toBeEnabled()
})

// Месяц меняют кнопками на том же экране: без живой области скринридер о нём не сказал бы (WCAG 4.1.3).
test('announces the month chosen with the buttons', async () => {
  const screen = await renderBudgetPage()

  await expect.element(screen.getByRole('heading', { level: 1 })).toHaveAttribute('aria-live', 'polite')
})

// Так экран возвращается к месяцу, из которого открыли форму операции.
test('opens the month from the search and adds an operation to its last day', async () => {
  const screen = await renderBudgetPage('/budget?month=2026-11')

  await expect.element(screen.getByRole('heading', { level: 1, name: 'Ноябрь 2026' })).toBeVisible()
  await expect
    .element(screen.getByRole('link', { name: 'Добавить операцию' }))
    .toHaveAttribute('href', '/transactions/new?date=2026-11-30')
})

test('shows the current month instead of a future one from the search', async () => {
  const screen = await renderBudgetPage('/budget?month=2027-01')

  await expect.element(screen.getByRole('heading', { level: 1, name: 'Декабрь 2026' })).toBeVisible()
  await expect.element(screen.getByRole('button', { name: 'Следующий месяц' })).toBeDisabled()
})

test('switches to an earlier month but not past the current one', async () => {
  add({ amount: 30_000, categoryId: 'cafe', date: '2026-11-20', note: 'Ноябрьский обед', type: 'expense' })
  const screen = await renderBudgetPage()
  const next = screen.getByRole('button', { name: 'Следующий месяц' })

  await expect.element(screen.getByText('Операций пока нет')).toBeVisible()
  await expect.element(next).toBeDisabled()

  await screen.getByRole('button', { name: 'Предыдущий месяц' }).click()
  await expect.element(screen.getByRole('heading', { level: 1, name: 'Ноябрь 2026' })).toBeVisible()
  await expect.element(screen.getByText('Ноябрьский обед')).toBeVisible()
  await expect.element(next).toBeEnabled()

  await next.click()

  await expect.element(screen.getByRole('heading', { level: 1, name: 'Декабрь 2026' })).toBeVisible()
  await expect.element(next).toBeDisabled()
})
