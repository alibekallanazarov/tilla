import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Link,
  RouterProvider,
} from '@tanstack/react-router'
import i18n from 'i18next'
import { beforeEach, expect, onTestFinished, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { page, userEvent } from 'vitest/browser'

import { useDebtStore, type Debt } from '~/entities/debt'

import { usePayoffStore } from '../model/store'
import { DebtsPage } from './DebtsPage'

function addDebt(debt: Partial<Omit<Debt, 'id'>> = {}): void {
  useDebtStore.getState().addDebt({
    endMonth: '2027-12',
    lender: 'Банк',
    payment: 1_000_000,
    paymentDay: 20,
    rate: 24,
    type: 'credit',
    ...debt,
  })
}

// Два подходящих долга: первым гасят «Микрозайм» (30 %), впереди 12 платежей с января по декабрь 2027.
function addTwoDebts(): void {
  addDebt({ lender: 'Банк', paymentDay: 10 })
  addDebt({ lender: 'Микрозайм', paymentDay: 10, rate: 30, type: 'microloan' })
}

function DebtScreen() {
  return <Link to="/debts">Back to debts</Link>
}

function NewDebtScreen() {
  return <h1>New debt</h1>
}

async function renderDebtsPage() {
  const rootRoute = createRootRoute()
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: ['/debts'] }),
    routeTree: rootRoute.addChildren([
      createRoute({ component: DebtsPage, getParentRoute: () => rootRoute, path: '/debts' }),
      createRoute({ component: NewDebtScreen, getParentRoute: () => rootRoute, path: '/debts/new' }),
      createRoute({ component: DebtScreen, getParentRoute: () => rootRoute, path: '/debts/$debtId' }),
    ]),
  })

  return render(<RouterProvider router={router} />)
}

// Суммы и проценты с неразрывными пробелами: текст сверяется с обычными.
function textOf(element: Element): string {
  return element.textContent.replaceAll(/\s/gu, ' ')
}

beforeEach(() => {
  vi.setSystemTime(new Date(2026, 11, 15))
  useDebtStore.getState().reset()
  usePayoffStore.getState().reset()
})

test('offers to add the first debt when there are none', async () => {
  const screen = await renderDebtsPage()

  await expect.element(screen.getByRole('heading', { name: 'Долгов пока нет' })).toBeVisible()

  await screen.getByRole('link', { name: 'Добавить долг' }).click()

  await expect.element(screen.getByRole('heading', { name: 'New debt' })).toBeVisible()
})

// Сводку показывает главный экран, с которого сюда переходят.
test('does not repeat the summary of the home screen', async () => {
  addDebt()
  const screen = await renderDebtsPage()

  await expect.element(screen.getByRole('link', { name: /Банк/ })).toBeVisible()
  await expect.element(screen.getByText('Осталось выплатить')).not.toBeInTheDocument()
})

// Вид долга назван словом: иконка декоративная. У закончившегося долга платежа в месяц больше нет. Дата другого года —
// с годом: первый платёж через год иначе выглядел бы платежом этого месяца.
test('lists debts by the next payment with their type, ended ones last', async () => {
  addDebt({ endMonth: '2026-11', lender: 'Друг', type: 'personal' })
  addDebt({ endMonth: '2028-12', lender: 'Декабрь 2027', startMonth: '2027-12' })
  addDebt({ lender: 'Январь', paymentDay: 10 })
  addDebt({ lender: 'Декабрь', paymentDay: 31, type: 'installment' })
  const screen = await renderDebtsPage()

  const links = screen.getByRole('link', { name: /Декабрь|Друг|Январь/ })
  await expect.element(links.first()).toBeVisible()
  expect(links.elements().map((link) => textOf(link))).toStrictEqual([
    'Декабрь1 000 000 сум в месяцРассрочка · Ближайший платёж: 31 дек.',
    'Январь1 000 000 сум в месяцКредит · Ближайший платёж: 10 янв. 2027',
    'Декабрь 20271 000 000 сум в месяцКредит · Ближайший платёж: 20 дек. 2027',
    'ДругЛичный долг · Платежи закончились',
  ])
})

// Самая длинная строка списка: кредитор из 40 символов без пробелов и самый большой платёж формы. Страница здесь
// без контейнера экрана RootLayout (px-4): 288px — ширина её содержимого на экране 320px. На узбекском подпись
// длиннее и стоит перед суммой.
test.for(['ru', 'uz'])(
  'keeps the longest lender and the largest payment inside the row on a narrow screen (%s)',
  async (language) => {
    await i18n.changeLanguage(language)
    await page.viewport(320, 640)
    onTestFinished(async () => {
      await i18n.changeLanguage('ru')
      // 414×896 — размер окна тестов по умолчанию.
      await page.viewport(414, 896)
    })
    addDebt({ lender: 'Щ'.repeat(40), payment: 999_999_999 })
    const screen = await renderDebtsPage()
    screen.container.style.width = '288px'

    const row = screen.getByRole('listitem').getByRole('link')
    await expect.element(row).toBeVisible()
    // Строка и её части: название, платёж, вид с датой. Не поместившийся текст шире своей части.
    const parts = [row.element(), ...row.element().querySelectorAll('span, strong')]
    expect(parts.filter((part) => part.scrollWidth > part.clientWidth)).toStrictEqual([])
  },
)

test.for([
  { add: () => undefined, name: 'without debts', shown: 'Добавить долг' },
  {
    add: () => {
      addDebt()
    },
    name: 'with one debt that has interest',
    shown: /Банк/,
  },
  {
    add: () => {
      addDebt({ rate: 0 })
      addDebt({ lender: 'Магазин', rate: 0 })
    },
    name: 'when all debts are interest-free',
    shown: /Магазин/,
  },
])('does not advise which debt to pay off first $name', async ({ add, shown }) => {
  add()
  const screen = await renderDebtsPage()

  await expect.element(screen.getByRole('link', { name: shown })).toBeVisible()
  await expect.element(screen.getByRole('heading', { name: 'Какой долг гасить первым' })).not.toBeInTheDocument()
  await expect.element(screen.getByRole('textbox')).not.toBeInTheDocument()
})

test('names the debt to pay off first and what it saves', async () => {
  addTwoDebts()
  const screen = await renderDebtsPage()

  await expect.element(screen.getByRole('heading', { name: 'Какой долг гасить первым' })).toBeVisible()
  // Вне списка назван один долг: «Микрозайм», вид и ставка которого стоят рядом.
  const advised = screen.getByRole('paragraph').filter({ hasText: 'годовых' })
  await expect.element(advised).toBeVisible()
  expect(textOf(advised.element())).toBe('МикрозаймМикрозайм · 30 % годовых')
  expect(textOf(screen.getByRole('status').element())).toBe(
    'Платите каждый месяц на 500 000 сум больше, пока не закроете долг, и сэкономите примерно 606 084 сум.',
  )
})

// Долг дороже названного, который подсказка не сравнивает: без пояснения выбор выглядел бы ошибкой.
test.for<{ debt: Partial<Omit<Debt, 'id'>>; name: string }>([
  { debt: { lender: 'Без ставки', rate: 0, type: 'microloan' }, name: 'a microloan without a rate' },
  { debt: { lender: 'Друг', rate: 60, type: 'personal' }, name: 'a personal debt with a higher rate' },
  { debt: { lender: 'С отсрочкой', rate: 60, startMonth: '2027-06' }, name: 'a loan whose payments start later' },
  { debt: { endMonth: '2026-12', lender: 'Последний платёж', rate: 60 }, name: 'a loan with one payment left' },
])('says which debts it compares when it leaves out $name', async ({ debt }) => {
  addDebt()
  addDebt(debt)
  const screen = await renderDebtsPage()

  await expect.element(screen.getByRole('paragraph').filter({ hasText: 'годовых' })).toMatchTextContent('Банк')
  await expect
    .element(
      screen.getByText(
        'Сравниваем кредиты и микрозаймы, у которых указана ставка, осталось больше одного платежа ' +
          'и ближайший из них в этом или следующем месяце.',
        { exact: false },
      ),
    )
    .toBeVisible()
})

test('recalculates the savings when the extra amount is typed from the keyboard', async () => {
  addDebt({ paymentDay: 10 })
  addDebt({ lender: 'Магазин', paymentDay: 10, rate: 0 })
  const screen = await renderDebtsPage()
  const extra = screen.getByRole('textbox', { name: 'Сверх обычных платежей в месяц, сум' })
  const status = screen.getByRole('status')

  await expect.element(extra).toHaveValue('500 000')
  expect(textOf(status.element())).toContain('примерно 483 756 сум')

  // Последняя ссылка перед полем — строка второго долга: Tab ведёт с неё в поле и выделяет сумму.
  screen
    .getByRole('link', { name: /Магазин/ })
    .element()
    .focus()
  await userEvent.tab()
  await expect.element(extra).toHaveFocus()
  await userEvent.keyboard('1000000')

  await expect.element(extra).toHaveValue('1 000 000')
  await expect.poll(() => textOf(status.element())).toContain('на 1 000 000 сум больше')
  expect(textOf(status.element())).toContain('примерно 706 690 сум')
})

test('keeps the extra amount after opening a debt and coming back', async () => {
  addTwoDebts()
  const screen = await renderDebtsPage()
  const extra = screen.getByRole('textbox', { name: 'Сверх обычных платежей в месяц, сум' })
  await extra.fill('1000000')

  await screen.getByRole('link', { name: /Банк/ }).click()
  await screen.getByRole('link', { name: 'Back to debts' }).click()

  await expect.element(extra).toHaveValue('1 000 000')
  await expect.poll(() => textOf(screen.getByRole('status').element())).toContain('на 1 000 000 сум больше')
})
