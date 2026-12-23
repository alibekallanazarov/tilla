import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import i18n from 'i18next'
import { beforeEach, expect, onTestFinished, test } from 'vitest'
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

// Список шире экрана прокручивался бы кнопками HeroUI с английской подписью («Scroll tabs right»). 288px — ширина
// содержимого на экране 320px. Шрифт задан, чтобы ширина подписей была одинаковой на любой машине: у Liberation Sans
// метрики Arial, и он шире Roboto.
test.for(['ru', 'uz'])('fits every calculator in one row on a narrow screen (%s)', async (language) => {
  await i18n.changeLanguage(language)
  onTestFinished(async () => {
    await i18n.changeLanguage('ru')
  })
  const screen = await renderToolsPage()
  screen.container.style.fontFamily = 'Arial, "Liberation Sans"'
  screen.container.style.width = '288px'

  await expect.element(screen.getByRole('tab')).toHaveLength(4)
  const scroller = screen.getByRole('tablist').element().parentElement
  expect(scroller?.scrollWidth).toBe(scroller?.clientWidth)
})

test('opens the savings calculator by default', async () => {
  const screen = await renderToolsPage()

  await expect.element(screen.getByRole('tab', { name: 'Вклад' })).toHaveAttribute('aria-selected', 'true')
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
  await screen.getByRole('tab', { name: 'Вклад' }).click()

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
  await expect.element(screen.getByRole('tab', { name: 'Вклад' })).toHaveFocus()

  await userEvent.keyboard('{ArrowRight}')

  await expect.element(screen.getByRole('tab', { name: 'Кредит' })).toHaveAttribute('aria-selected', 'true')
})
