import { Toast, toast } from '@heroui/react'
import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import i18n from 'i18next'
import { beforeEach, expect, onTestFinished, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { page, userEvent } from 'vitest/browser'

import { useDebtStore, type Debt } from '~/entities/debt'
import { useProgressStore } from '~/entities/progress'
import { useTransactionStore } from '~/entities/transaction'

import { DebtDetailsPage } from './DebtDetailsPage'

function addDebt(debt: Partial<Omit<Debt, 'id'>> = {}): string {
  return useDebtStore.getState().addDebt({
    endMonth: '2027-12',
    lender: 'Банк',
    payment: 1_000_000,
    paymentDay: 31,
    rate: 24.5,
    type: 'credit',
    ...debt,
  })
}

// Платёж, записанный раньше этого открытия экрана.
function addPayment(debtId: string, date: string): void {
  useTransactionStore
    .getState()
    .addTransaction({ amount: 1_000_000, categoryId: 'loan', date, debtId, note: 'Банк', type: 'expense' })
}

function DebtsScreen() {
  return <h1>Debts</h1>
}

// Значения в строках списка: суммы и проценты с неразрывными пробелами сверяются с обычными.
function detailsOf(element: Element | null): string[] {
  return [...(element?.querySelectorAll('dl > div') ?? [])].map((row) => textOf(row))
}

function HomeScreen() {
  return <h1>Home</h1>
}

// Пути как в приложении: экран читает параметр через getRouteApi('/debts/$debtId/') индексного маршрута.
async function renderDetailsPage(debtId: string, loadDebts?: () => Promise<void>) {
  const rootRoute = createRootRoute()
  const debtRoute = createRoute({ getParentRoute: () => rootRoute, path: '/debts/$debtId' })
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: [`/debts/${debtId}`] }),
    routeTree: rootRoute.addChildren([
      createRoute({ component: HomeScreen, getParentRoute: () => rootRoute, path: '/' }),
      createRoute({ component: DebtsScreen, getParentRoute: () => rootRoute, loader: loadDebts, path: '/debts' }),
      debtRoute.addChildren([createRoute({ component: DebtDetailsPage, getParentRoute: () => debtRoute, path: '/' })]),
    ]),
  })

  // Toast.Provider — как в RootLayout: после удаления тост предлагает отмену.
  const screen = await render(
    <>
      <RouterProvider router={router} />
      <Toast.Provider />
    </>,
  )

  return { router, screen }
}

// Суммы с неразрывными пробелами сверяются с обычными.
function textOf(element: Element | null): string {
  return element?.textContent.replaceAll(/\s/gu, ' ') ?? ''
}

const transactions = () => useTransactionStore.getState().transactions

beforeEach(() => {
  vi.setSystemTime(new Date(2027, 1, 10))
  toast.clear()
  useDebtStore.getState().reset()
  useProgressStore.getState().reset()
  useTransactionStore.getState().reset()
})

// День 31 в феврале — последний день месяца. Остаток — 11 платежей, с февраля по декабрь.
test('shows what is left to pay, the payment and the next payment date', async () => {
  const { screen } = await renderDetailsPage(addDebt())

  await expect.element(screen.getByRole('heading', { level: 1, name: 'Банк' })).toBeVisible()
  await expect.element(screen.getByText('Кредит')).toBeVisible()
  // Сумма появляется с анимацией: проверка ждёт итог.
  const figure = screen.getByText('Осталось выплатить').element().nextElementSibling
  await expect.poll(() => textOf(figure)).toBe('11 000 000сум')
  expect(textOf(screen.getByText('11 платежей по', { exact: false }).element())).toBe('11 платежей по 1 000 000 сум')
  expect(detailsOf(screen.getByText('Ближайший платёж').element().closest('dl'))).toStrictEqual([
    'Платёж в месяц1 000 000 сум',
    'Ближайший платёж28 фев.',
    'Последний платёжДекабрь 2027',
    'Ставка24,5 % годовых',
  ])
})

// Пустая ставка сохраняется как 0: сказать, что долг без процентов, нельзя.
test('says that the rate is not set', async () => {
  const { screen } = await renderDetailsPage(addDebt({ rate: 0 }))

  await expect.element(screen.getByText('Ближайший платёж')).toBeVisible()
  expect(detailsOf(screen.getByText('Ближайший платёж').element().closest('dl'))).toContain('СтавкаНе указана')
})

// Самый большой остаток — 12 цифр: на узком экране он помещается в ширину, а не вылезает за край.
// Страница здесь без контейнера экрана RootLayout (px-4): 288px — ширина её содержимого на экране 320px. Она задана
// странице, а не окну: полоса прокрутки тестового браузера отнимает место, а на телефоне лежит поверх экрана.
// На узбекском валюта и подписи строк длиннее.
test.for([
  { currency: 'сум', language: 'ru' },
  { currency: 'soʻm', language: 'uz' },
])('fits the largest balance on a narrow screen ($language)', async ({ currency, language }) => {
  await i18n.changeLanguage(language)
  await page.viewport(320, 640)
  onTestFinished(async () => {
    await i18n.changeLanguage('ru')
    // 414×896 — размер окна тестов по умолчанию.
    await page.viewport(414, 896)
  })
  const { screen } = await renderDetailsPage(addDebt({ endMonth: '2057-12', payment: 999_999_999 }))
  screen.container.style.width = '288px'

  const figure = screen.getByText('370 999 999 629', { exact: false }).element().closest('p')

  await expect.poll(() => figure?.textContent.replaceAll(/\s/gu, '')).toBe(`370999999629${currency}`)
  expect(figure?.scrollWidth).toBeLessThanOrEqual(figure?.clientWidth ?? 0)
  // Строки с платежом и датами тоже не шире страницы.
  const rows = [...screen.container.querySelectorAll('dl > div')]
  expect(rows).toHaveLength(4)
  expect(rows.filter((row) => row.scrollWidth > row.clientWidth)).toStrictEqual([])
})

test('tells what to do when the payments have ended', async () => {
  const { screen } = await renderDetailsPage(addDebt({ endMonth: '2027-01' }))

  await expect.element(screen.getByText('Платежей больше нет')).toBeVisible()
  await expect
    .element(
      screen.getByText(
        'Платежи по графику закончились. Если долг выплачен, удалите его. ' +
          'Если нет, измените месяц последнего платежа.',
      ),
    )
    .toBeVisible()
  await expect.poll(() => textOf(screen.getByText('Осталось выплатить').element().nextElementSibling)).toBe('0сум')
  await expect.element(screen.getByText('платежей по', { exact: false })).not.toBeInTheDocument()
  await expect.element(screen.getByRole('button', { name: 'Записать платёж в бюджет' })).not.toBeInTheDocument()
})

// Долг стоит между другими: отмена возвращает его на прежнее место, а не в начало или конец списка.
test('deletes the debt at once and returns it to its place on undo', async () => {
  addDebt({ lender: 'Друг' })
  const debtId = addDebt()
  addDebt({ lender: 'Магазин' })
  const { screen } = await renderDetailsPage(debtId)

  await screen.getByRole('button', { name: 'Удалить долг' }).click()

  await expect.element(screen.getByRole('heading', { name: 'Debts' })).toBeVisible()
  await expect.element(screen.getByText('Долг удалён')).toBeVisible()
  expect(useDebtStore.getState().debts.map((d) => d.lender)).toStrictEqual(['Друг', 'Магазин'])

  await screen.getByRole('button', { name: 'Отменить' }).click()

  await expect.poll(() => useDebtStore.getState().debts.map((d) => d.lender)).toStrictEqual(['Друг', 'Банк', 'Магазин'])
  expect(useDebtStore.getState().debts[1]?.id).toBe(debtId)
})

test('deletes the debt from the keyboard', async () => {
  const { screen } = await renderDetailsPage(addDebt())
  const edit = screen.getByRole('link', { name: 'Изменить долг' })
  await expect.element(edit).toBeVisible()

  // От ссылки правки до удаления два шага: записать платёж, удалить.
  edit.element().focus()
  await userEvent.keyboard('{Tab}{Tab}')
  await expect.element(screen.getByRole('button', { name: 'Удалить долг' })).toHaveFocus()

  await userEvent.keyboard('{Enter}')

  await expect.element(screen.getByRole('heading', { name: 'Debts' })).toBeVisible()
  await expect.element(screen.getByText('Долг удалён')).toBeVisible()
  expect(useDebtStore.getState().debts).toStrictEqual([])
})

// Удалённый раньше ухода долг показался бы здесь как «Долг не найден».
test('keeps the debt on the screen until the list of debts opens', async () => {
  let openList: (() => void) | undefined
  const { router, screen } = await renderDetailsPage(
    addDebt(),
    () =>
      new Promise((resolve) => {
        openList = resolve
      }),
  )

  await screen.getByRole('button', { name: 'Удалить долг' }).click()

  await expect.poll(() => router.state.isLoading).toBe(true)
  await expect.element(screen.getByRole('heading', { level: 1, name: 'Банк' })).toBeVisible()
  expect(useDebtStore.getState().debts).toHaveLength(1)

  openList?.()

  await expect.element(screen.getByRole('heading', { name: 'Debts' })).toBeVisible()
  await expect.poll(() => useDebtStore.getState().debts).toHaveLength(0)
})

// Нажатие «Удалить» во время другого перехода (ссылка, кнопка «Назад» Telegram) не удаляет долг после него.
test('does not delete the debt when another navigation is already in progress', async () => {
  const { router, screen } = await renderDetailsPage(addDebt())
  const deleteButton = screen.getByRole('button', { name: 'Удалить долг' }).element() as HTMLButtonElement

  void router.navigate({ to: '/' })
  deleteButton.click()

  await expect.element(screen.getByRole('heading', { name: 'Home' })).toBeVisible()
  expect(useDebtStore.getState().debts.map((d) => d.lender)).toStrictEqual(['Банк'])
  await expect.element(screen.getByText('Долг удалён')).not.toBeInTheDocument()
})

test('records the payment of this month as an expense of today without XP', async () => {
  const debtId = addDebt()
  const { screen } = await renderDetailsPage(debtId)
  const hint = screen.getByText('Запишем расход на', { exact: false })
  await expect.element(hint).toBeVisible()
  expect(textOf(hint.element())).toBe('Запишем расход на 1 000 000 сум сегодняшним числом.')

  await screen.getByRole('button', { name: 'Записать платёж в бюджет' }).click()

  await expect.element(screen.getByText('Платёж записан в расходы')).toBeVisible()
  expect(transactions()).toMatchObject([
    { amount: 1_000_000, categoryId: 'loan', date: '2027-02-10', debtId, note: 'Банк', type: 'expense' },
  ])
  expect(useProgressStore.getState().xp).toBe(0)
})

// Остаток и ближайшая дата считаются по графику: сообщение говорит, почему они прежние.
test('keeps the balance and the next date when the payment is recorded before its day', async () => {
  const { screen } = await renderDetailsPage(addDebt())

  await screen.getByRole('button', { name: 'Записать платёж в бюджет' }).click()

  const recorded = screen.getByRole('status')
  await expect.element(recorded).toBeVisible()
  expect(textOf(recorded.element())).toBe(
    'Платёж этого месяца записан в бюджет. ' +
      'Если это платёж за 28 фев., второй раз платить не нужно: остаток уменьшится после этого дня.',
  )
  const figure = screen.getByText('Осталось выплатить').element().nextElementSibling
  await expect.poll(() => textOf(figure)).toBe('11 000 000сум')
  expect(detailsOf(screen.getByText('Ближайший платёж').element().closest('dl'))).toContain('Ближайший платёж28 фев.')
})

// День платежа 5 уже прошёл: ближайший — мартовский, и про него нельзя говорить, что он оплачен.
test('does not call the payment of the next month recorded', async () => {
  const { screen } = await renderDetailsPage(addDebt({ paymentDay: 5 }))

  await screen.getByRole('button', { name: 'Записать платёж в бюджет' }).click()

  await expect.element(screen.getByRole('status')).toHaveTextContent('Платёж этого месяца записан в бюджет.')
})

// Долг из калькулятора: первый платёж в марте, записывать в феврале нечего.
test('offers to record payments only from the first month', async () => {
  const { screen } = await renderDetailsPage(addDebt({ startMonth: '2027-03' }))

  await expect.element(screen.getByText('31 мар.')).toBeVisible()
  await expect.element(screen.getByRole('button', { name: 'Записать платёж в бюджет' })).not.toBeInTheDocument()
})

// Первый платёж через год, в феврале 2028: без года он выглядел бы платежом этого месяца.
test('shows the year of a next payment that is not this year', async () => {
  const { screen } = await renderDetailsPage(addDebt({ endMonth: '2028-12', startMonth: '2028-02' }))

  await expect.element(screen.getByText('29 фев. 2028')).toBeVisible()
})

test('undo removes the expense and lets the payment be recorded again', async () => {
  const { screen } = await renderDetailsPage(addDebt())
  const record = screen.getByRole('button', { name: 'Записать платёж в бюджет' })
  await record.click()
  await expect.element(record).not.toBeInTheDocument()

  await screen.getByRole('button', { name: 'Отменить' }).click()

  await expect.element(record).toBeVisible()
  expect(transactions()).toStrictEqual([])

  await record.click()

  await expect.poll(transactions).toHaveLength(1)
})

// Двойное касание: второе нажатие приходит до того, как сообщение заменит кнопку.
test('records the payment once when the button is pressed twice', async () => {
  const { screen } = await renderDetailsPage(addDebt())
  const record = screen.getByRole('button', { name: 'Записать платёж в бюджет' }).element() as HTMLButtonElement

  record.click()
  record.click()

  await expect.element(screen.getByRole('status')).toBeVisible()
  expect(transactions()).toHaveLength(1)
})

// Кнопка исчезает вместе с фокусом: он переходит на сообщение (WCAG 2.4.3).
test('records the payment from the keyboard and moves focus to the message', async () => {
  const { screen } = await renderDetailsPage(addDebt())
  const record = screen.getByRole('button', { name: 'Записать платёж в бюджет' })
  await expect.element(record).toBeVisible()
  record.element().focus()

  await userEvent.keyboard('{Enter}')

  await expect.element(screen.getByRole('status')).toHaveFocus()
})

test('does not offer to record a payment recorded earlier and leaves focus alone', async () => {
  const debtId = addDebt()
  addPayment(debtId, '2027-02-01')
  const { screen } = await renderDetailsPage(debtId)

  await expect.element(screen.getByRole('status')).toBeVisible()
  await expect.element(screen.getByRole('status')).not.toHaveFocus()
  await expect.element(screen.getByRole('button', { name: 'Записать платёж в бюджет' })).not.toBeInTheDocument()

  // Операцию удалили в бюджете: платёж снова не записан.
  useTransactionStore.getState().reset()

  await expect.element(screen.getByRole('button', { name: 'Записать платёж в бюджет' })).toBeVisible()
})

test('offers to record the payment again in the next month', async () => {
  const debtId = addDebt()
  addPayment(debtId, '2027-01-31')
  const { screen } = await renderDetailsPage(debtId)

  await expect.element(screen.getByRole('button', { name: 'Записать платёж в бюджет' })).toBeVisible()
})

// День платежа 5 уже прошёл: по графику платежей больше нет, а записать последний можно до конца месяца.
test('records the last payment after its day', async () => {
  const { screen } = await renderDetailsPage(addDebt({ endMonth: '2027-02', paymentDay: 5 }))
  await expect.element(screen.getByText('Платежей больше нет')).toBeVisible()

  await screen.getByRole('button', { name: 'Записать платёж в бюджет' }).click()

  await expect.element(screen.getByRole('status')).toHaveTextContent('Платёж этого месяца записан в бюджет.')
  expect(transactions()).toMatchObject([{ date: '2027-02-10' }])
})

// Экран открыли в последнем месяце платежей, а кнопку нажали уже в следующем: платежа по графику в нём нет.
test('does not record a payment when the last month ended on the open screen', async () => {
  vi.setSystemTime(new Date(2027, 1, 28, 23, 59))
  const { screen } = await renderDetailsPage(addDebt({ endMonth: '2027-02' }))
  const record = screen.getByRole('button', { name: 'Записать платёж в бюджет' })
  await expect.element(record).toBeVisible()
  vi.setSystemTime(new Date(2027, 2, 1, 0, 1))

  await record.click()

  await expect.element(record).not.toBeInTheDocument()
  await expect.element(screen.getByRole('heading', { level: 1 })).toHaveFocus()
  expect(transactions()).toHaveLength(0)
})

// Платёж записывается сегодняшним числом, уже в новом месяце: сообщение о нём сменяет кнопку.
test('shows the payment recorded after a new month began on the open screen', async () => {
  vi.setSystemTime(new Date(2027, 1, 28, 23, 59))
  const { screen } = await renderDetailsPage(addDebt())
  const record = screen.getByRole('button', { name: 'Записать платёж в бюджет' })
  await expect.element(record).toBeVisible()
  vi.setSystemTime(new Date(2027, 2, 1, 0, 1))

  await record.click()

  await expect.element(screen.getByRole('status')).toHaveFocus()
  expect(transactions()).toMatchObject([{ date: '2027-03-01' }])
})

test('keeps the recorded payment when the debt is deleted', async () => {
  const { screen } = await renderDetailsPage(addDebt())
  await screen.getByRole('button', { name: 'Записать платёж в бюджет' }).click()
  await expect.poll(transactions).toHaveLength(1)

  await screen.getByRole('button', { name: 'Удалить долг' }).click()

  await expect.element(screen.getByText('Долг удалён')).toBeVisible()
  expect(useDebtStore.getState().debts).toStrictEqual([])
  expect(transactions()).toHaveLength(1)
})

test('closes the undo toast when the debt screen goes away', async () => {
  const { router, screen } = await renderDetailsPage(addDebt())
  await screen.getByRole('button', { name: 'Записать платёж в бюджет' }).click()
  const undo = screen.getByRole('button', { name: 'Отменить' })
  await expect.element(undo).toBeVisible()

  await router.navigate({ to: '/debts' })

  // Сам тост живёт 10 секунд: короткое ожидание отличает закрытие от истечения таймаута.
  await expect.element(undo, { timeout: 1000 }).not.toBeInTheDocument()
  expect(transactions()).toHaveLength(1)
})

test('tells that a missing debt may have been deleted and leads home', async () => {
  const { screen } = await renderDetailsPage('missing')

  await expect.element(screen.getByRole('heading', { level: 1, name: 'Долг не найден' })).toBeVisible()

  await screen.getByRole('link', { name: 'На главную' }).click()

  await expect.element(screen.getByRole('heading', { name: 'Home' })).toBeVisible()
})
