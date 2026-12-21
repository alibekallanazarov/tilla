import { Toast, toast } from '@heroui/react'
import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { page } from 'vitest/browser'

import { useDebtStore, type Debt } from '~/entities/debt'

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
async function renderDetailsPage(debtId: string) {
  const rootRoute = createRootRoute()
  const debtRoute = createRoute({ getParentRoute: () => rootRoute, path: '/debts/$debtId' })
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: [`/debts/${debtId}`] }),
    routeTree: rootRoute.addChildren([
      createRoute({ component: HomeScreen, getParentRoute: () => rootRoute, path: '/' }),
      createRoute({ component: DebtsScreen, getParentRoute: () => rootRoute, path: '/debts' }),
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

beforeEach(() => {
  vi.setSystemTime(new Date(2027, 1, 10))
  toast.clear()
  useDebtStore.getState().reset()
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

// Пустая ставка сохраняется как 0: это не ставка из договора.
test('names a debt without interest', async () => {
  const { screen } = await renderDetailsPage(addDebt({ rate: 0 }))

  await expect.element(screen.getByText('Без процентов')).toBeVisible()
})

// Самый большой остаток — 12 цифр: на узком экране он помещается в ширину, а не вылезает за край.
test('fits the largest balance on a narrow screen', async () => {
  await page.viewport(320, 640)
  const { screen } = await renderDetailsPage(addDebt({ endMonth: '2057-01', payment: 999_999_999 }))

  const figure = screen.getByText('359 999 999 640', { exact: false }).element().closest('p')

  await expect.poll(() => figure?.textContent.replaceAll(/\s/gu, '')).toBe('359999999640сум')
  expect(figure?.scrollWidth).toBeLessThanOrEqual(figure?.clientWidth ?? 0)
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
})

test('deletes the debt at once and returns it on undo', async () => {
  const debtId = addDebt()
  addDebt({ lender: 'Магазин' })
  const { screen } = await renderDetailsPage(debtId)

  await screen.getByRole('button', { name: 'Удалить долг' }).click()

  await expect.element(screen.getByRole('heading', { name: 'Debts' })).toBeVisible()
  await expect.element(screen.getByText('Долг удалён')).toBeVisible()
  expect(useDebtStore.getState().debts.map((d) => d.lender)).toStrictEqual(['Магазин'])

  await screen.getByRole('button', { name: 'Отменить' }).click()

  await expect.poll(() => useDebtStore.getState().debts.map((d) => d.lender)).toStrictEqual(['Банк', 'Магазин'])
  expect(useDebtStore.getState().debts[0]?.id).toBe(debtId)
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

test('tells that a missing debt may have been deleted and leads home', async () => {
  const { screen } = await renderDetailsPage('missing')

  await expect.element(screen.getByRole('heading', { level: 1, name: 'Долг не найден' })).toBeVisible()

  await screen.getByRole('link', { name: 'На главную' }).click()

  await expect.element(screen.getByRole('heading', { name: 'Home' })).toBeVisible()
})
