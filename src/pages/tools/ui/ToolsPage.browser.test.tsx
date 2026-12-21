import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { beforeEach, expect, test } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'

import { useCalculatorStore } from '../model/store'
import { ToolsPage } from './ToolsPage'

beforeEach(() => {
  useCalculatorStore.getState().reset()
})

// Шапка экрана использует роутер (кнопка «Назад»).
async function renderToolsPage() {
  const rootRoute = createRootRoute()
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: ['/tools'] }),
    routeTree: rootRoute.addChildren([
      createRoute({ component: ToolsPage, getParentRoute: () => rootRoute, path: '/tools' }),
    ]),
  })

  return render(<RouterProvider router={router} />)
}

test('opens the savings calculator by default', async () => {
  const screen = await renderToolsPage()

  await expect.element(screen.getByRole('tab', { name: 'Накопления' })).toHaveAttribute('aria-selected', 'true')
})

test('switches to the chosen calculator', async () => {
  const screen = await renderToolsPage()

  await screen.getByRole('tab', { name: 'Кредит' }).click()

  await expect.element(screen.getByRole('tab', { name: 'Кредит' })).toHaveAttribute('aria-selected', 'true')
  await expect.element(screen.getByRole('tabpanel')).toHaveAccessibleName('Кредит')
})

// Экран вкладки исчезает при переходе на другую вкладку: вернувшись, пользователь видит тот же калькулятор.
test('opens the last chosen calculator again', async () => {
  const first = await renderToolsPage()
  await first.getByRole('tab', { name: 'Инфляция' }).click()
  await first.unmount()

  const screen = await renderToolsPage()

  await expect.element(screen.getByRole('tab', { name: 'Инфляция' })).toHaveAttribute('aria-selected', 'true')
})

// Tabs отрисовывает только выбранную панель: введённое хранит стор, а не сама панель.
test('keeps entered values after switching calculators', async () => {
  const screen = await renderToolsPage()
  const initial = screen.getByRole('textbox', { name: 'Стартовая сумма, сум' })

  await initial.fill('7000000')
  await screen.getByRole('tab', { name: 'Кредит' }).click()
  await screen.getByRole('tab', { name: 'Накопления' }).click()

  await expect.element(initial).toHaveValue('7 000 000')
})

// Доход тот же человек вводит один раз: кредит и рассрочка считают нагрузку от него.
test('shares the typed income between the loan and installment calculators', async () => {
  const screen = await renderToolsPage()
  const income = screen.getByRole('textbox', { name: 'Ваш доход в месяц, сум' })

  await screen.getByRole('tab', { name: 'Кредит' }).click()
  await income.fill('9000000')
  await screen.getByRole('tab', { name: 'Рассрочка' }).click()

  await expect.element(screen.getByRole('tabpanel')).toHaveAccessibleName('Рассрочка')
  await expect.element(income).toHaveValue('9 000 000')
})

test('switches calculators from the keyboard', async () => {
  const screen = await renderToolsPage()

  await userEvent.tab()
  await expect.element(screen.getByRole('tab', { name: 'Накопления' })).toHaveFocus()

  await userEvent.keyboard('{ArrowRight}')

  await expect.element(screen.getByRole('tab', { name: 'Кредит' })).toHaveAttribute('aria-selected', 'true')
})
