import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import i18n from 'i18next'
import { beforeEach, expect, onTestFinished, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { page, userEvent } from 'vitest/browser'

import { formatAmountInput } from '~/shared/lib/format'

import { useCalculatorStore } from '../model/store'
import { ToolsPage } from './ToolsPage'

vi.mock(import('~/shared/lib/format'), { spy: true })

beforeEach(() => {
  useCalculatorStore.getState().reset()
})

// Калькулятор с самыми большими суммами на экране 320px: 288px — ширина содержимого.
async function renderLargestSums(language: string, tab: string) {
  await i18n.changeLanguage(language)
  await page.viewport(320, 640)
  onTestFinished(async () => {
    await i18n.changeLanguage('ru')
    // Размер окна тестов по умолчанию.
    await page.viewport(414, 896)
  })
  const { update } = useCalculatorStore.getState()
  update('compound', { initial: 200_000_000, monthly: 20_000_000, period: 30, rate: 30 })
  update('installment', { months: 36, payment: 100_000_000, price: 500_000_000 })
  update('loan', { amount: 1_000_000_000, months: 240, rate: 60 })

  const screen = await renderToolsPage()
  screen.container.style.width = '288px'
  await screen.getByRole('tab', { name: tab }).click()

  return screen
}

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

// Суммы не переносятся, и на экране 320px две рядом не помещаются в карточку. На узбекском они шире: «soʻm» длиннее,
// чем «сум».
test.for([
  { result: '30 yildan keyin', tab: 'Omonat' },
  { result: 'Oylik toʻlov (annuitet)', tab: 'Kredit' },
  { result: 'Nasiya stavkasi, yillik', tab: 'Nasiya' },
])('keeps the largest sums inside the result card on a narrow screen ($tab)', async ({ result, tab }) => {
  const screen = await renderLargestSums('uz', tab)

  const card = screen.getByText(result).element().closest('.card')
  const sums = [...(card?.querySelectorAll('p.font-display, dl, dd') ?? [])]
  expect(sums.length).toBeGreaterThan(3)
  await expect.poll(() => sums.filter((sum) => sum.scrollWidth > sum.clientWidth)).toStrictEqual([])
})

// Переплата за 20 лет — больше миллиарда: в строке с подписью две такие суммы вышли бы за край карточки.
test.for([
  { language: 'ru', tab: 'Кредит' },
  { language: 'uz', tab: 'Kredit' },
])('keeps the largest loan comparison inside the card on a narrow screen ($language)', async ({ language, tab }) => {
  const screen = await renderLargestSums(language, tab)

  const table = screen.getByRole('table')
  await expect.element(table).toBeVisible()
  // Заголовок карточки занимает всю ширину её содержимого.
  const header = table.element().closest('.card')?.querySelector('.card__header')
  expect(table.element().getBoundingClientRect().width).toBe(header?.getBoundingClientRect().width)
  const cells = [...table.element().querySelectorAll('td, th')]
  expect(cells.filter((cell) => cell.scrollWidth > cell.clientWidth)).toStrictEqual([])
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

// На каждом шаге слайдера калькулятор считает результат заново. Поля сумм при этом не менялись: если бы они
// перерисовывались вместе с ним, шаг на среднем телефоне шёл бы почти вдвое дольше, и результат отставал бы
// от бегунка.
test.for([
  { tab: 'Вклад', term: '1 год' },
  { tab: 'Инфляция', term: '1 год' },
  { tab: 'Кредит', term: '3 месяца' },
  { tab: 'Рассрочка', term: '1 месяц' },
])('does not render the amount fields again when the term slider moves ($tab)', async ({ tab, term }) => {
  const screen = await renderToolsPage()
  await screen.getByRole('tab', { name: tab }).click()
  const slider = screen.getByRole('slider', { name: 'Срок' })
  await expect.element(slider).toBeVisible()
  slider.element().focus()
  const callsBefore = vi.mocked(formatAmountInput).mock.calls.length

  await userEvent.keyboard('{Home}')

  await expect.element(slider).toHaveAttribute('aria-valuetext', term)
  expect(vi.mocked(formatAmountInput).mock.calls).toHaveLength(callsBefore)
})

// Соседний слайдер на шаге тоже не меняется. SliderField на каждой своей отрисовке заново ставит полю
// aria-valuetext, поэтому запись об изменении этого атрибута — признак отрисовки: у сдвинутого слайдера она есть,
// у соседнего её нет. Двигается каждый из двух слайдеров: valueText и названия срока передаются только слайдеру
// срока, и соседним он бывает, когда двигается ставка. В рассрочке слайдер один.
test.for(
  ['Вклад', 'Инфляция', 'Кредит'].flatMap((tab) => [
    { index: 0, moved: 'rate', tab },
    { index: 1, moved: 'term', tab },
  ]),
)('does not render the neighbouring slider again when the $moved slider moves ($tab)', async ({ index, tab }) => {
  const screen = await renderToolsPage()
  await screen.getByRole('tab', { name: tab }).click()
  await expect.element(screen.getByRole('slider', { name: 'Срок' })).toBeVisible()
  // Ставка стоит перед сроком.
  const sliders = [...screen.container.querySelectorAll<HTMLInputElement>('input[type="range"]')]
  const rendered = new Set<Node>()
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      rendered.add(record.target)
    }
  })
  onTestFinished(() => {
    observer.disconnect()
  })
  for (const slider of sliders) {
    observer.observe(slider, { attributeFilter: ['aria-valuetext'] })
  }
  sliders[index]?.focus()

  await userEvent.keyboard('{Home}')

  expect(sliders).toHaveLength(2)
  await expect.poll(() => sliders.filter((slider) => rendered.has(slider))).toStrictEqual([sliders[index]])
})

test('switches calculators from the keyboard', async () => {
  const screen = await renderToolsPage()

  await userEvent.tab()
  await expect.element(screen.getByRole('tab', { name: 'Вклад' })).toHaveFocus()

  await userEvent.keyboard('{ArrowRight}')

  await expect.element(screen.getByRole('tab', { name: 'Кредит' })).toHaveAttribute('aria-selected', 'true')
})
