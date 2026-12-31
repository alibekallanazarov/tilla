import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
  useSearch,
} from '@tanstack/react-router'
import i18n from 'i18next'
import { beforeEach, expect, onTestFinished, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { page } from 'vitest/browser'

import { useGoalStore, type Goal } from '~/entities/goal'

import { GoalsPage } from './GoalsPage'

function addGoal(goal: Omit<Goal, 'icon' | 'id'>): void {
  useGoalStore.getState().addGoal({ ...goal, icon: 'reserve' })
}

// Форма новой цели: показывает, с какой иконкой её открыли.
function NewGoalScreen() {
  const { icon } = useSearch({ strict: false })

  return <h1>New goal: {icon}</h1>
}

async function renderGoalsPage() {
  const rootRoute = createRootRoute()
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: ['/goals'] }),
    routeTree: rootRoute.addChildren([
      createRoute({ component: GoalsPage, getParentRoute: () => rootRoute, path: '/goals' }),
      createRoute({ component: NewGoalScreen, getParentRoute: () => rootRoute, path: '/goals/new' }),
    ]),
  })

  return render(<RouterProvider router={router} />)
}

// Экран 320px на выбранном языке. Страница здесь без контейнера экрана RootLayout (px-4): 288px — ширина
// её содержимого на экране 320px.
async function setNarrowScreen(language: string): Promise<void> {
  await i18n.changeLanguage(language)
  await page.viewport(288, 640)
  onTestFinished(async () => {
    await i18n.changeLanguage('ru')
    // Размер окна тестов по умолчанию.
    await page.viewport(414, 896)
  })
}

beforeEach(() => {
  vi.setSystemTime(new Date(2026, 11, 15))
  useGoalStore.getState().reset()
})

test('suggests where to start when there are no goals', async () => {
  const screen = await renderGoalsPage()

  await expect.element(screen.getByRole('heading', { name: 'Целей пока нет' })).toBeVisible()

  await screen.getByRole('link', { name: 'Создать подушку безопасности' }).click()

  await expect.element(screen.getByRole('heading', { name: 'New goal: reserve' })).toBeVisible()
})

// Экран вкладки: возвращаться с него некуда.
test('has no Back button', async () => {
  const screen = await renderGoalsPage()

  await expect.element(screen.getByRole('heading', { level: 1, name: 'Цели' })).toBeVisible()
  await expect.element(screen.getByRole('button', { name: 'Назад' })).not.toBeInTheDocument()
})

// Темп в строке цели: остаток сразу, если срок в этом месяце, пополнение в месяц до срока или достигнутая цель.
test('shows the pace of each goal', async () => {
  addGoal({ deadline: '2026-12', saved: 400_000, target: 1_000_000, title: 'Срочная' })
  addGoal({ deadline: '2027-06', saved: 400_000, target: 1_000_000, title: 'Плановая' })
  addGoal({ deadline: '2027-06', saved: 1_000_000, target: 1_000_000, title: 'Готовая' })
  const screen = await renderGoalsPage()

  const links = screen.getByRole('link', { name: /Готовая|Плановая|Срочная/ })
  await expect.element(links.first()).toBeVisible()
  expect(links.elements().map((link) => link.textContent.replaceAll(/\s/gu, ' '))).toStrictEqual([
    'Срочная400 тыс. из 1 млн сумСрок подошёл, осталось 600 тыс. сум',
    'Плановая400 тыс. из 1 млн сум100 тыс. сум в месяц, ещё 6 месяцев',
    'Готовая1 млн из 1 млн сумЦель достигнута',
  ])
})

// Сокращение не занижает пополнение: 8 340 сум в месяц — «8,4 тыс.», а не «8,3 тыс.».
test('rounds the shortened monthly amount up', async () => {
  addGoal({ deadline: '2027-12', saved: 0, target: 100_000, title: 'Книги' })
  const screen = await renderGoalsPage()

  const link = screen.getByRole('link', { name: /Книги/ })
  await expect.element(link).toBeVisible()
  expect(link.element().textContent.replaceAll(/\s/gu, ' ')).toBe(
    'Книги0 из 100 тыс. сум8,4 тыс. сум в месяц, ещё 12 месяцев',
  )
})

// Сокращённые суммы совпали бы («10 млн из 10 млн»), хотя цель не достигнута.
test.for([
  { expected: '9 960 000 из 10 000 000 сум', saved: 9_960_000, target: 10_000_000 },
  { expected: '10 000 000 из 10 040 000 сум', saved: 10_000_000, target: 10_040_000 },
  { expected: '9,5 млн из 10 млн сум', saved: 9_500_000, target: 10_000_000 },
])('shows "$expected" for an unfinished goal', async ({ expected, saved, target }) => {
  addGoal({ deadline: '2027-06', saved, target, title: 'Машина' })
  const screen = await renderGoalsPage()

  // «из …» — отдельный элемент внутри строки сумм.
  const ofTarget = screen.getByText('из', { exact: false })
  await expect.element(ofTarget).toBeVisible()
  expect(ofTarget.element().parentElement?.textContent.replaceAll(/\s/gu, ' ')).toBe(expected)
})

// Перевыполненная цель — тоже 100 %: кольцо и его подпись не показывают больше, а суммы остаются настоящими.
test('caps the ring of an overfunded goal at 100%', async () => {
  addGoal({ deadline: '2027-06', saved: 1_500_000, target: 1_000_000, title: 'Отпуск' })
  const screen = await renderGoalsPage()

  const link = screen.getByRole('link', { name: /Отпуск/ })
  // Процент отделён неразрывным пробелом: имя кольца сверяется вместе с ним.
  await expect
    .element(link.getByRole('progressbar', { name: 'Накоплено 100\u00a0%' }))
    .toHaveAttribute('aria-valuenow', '100')
  expect(link.element().textContent.replaceAll(/\s/gu, ' ')).toBe('Отпуск1,5 млн из 1 млн сумЦель достигнута')
})

// «из 1 000 000 000 сум» одной строкой шире колонки на 320px и заходил бы под стрелку строки,
// а самая большая цель, какую принимает форма, шире её и одна. На узбекском вместо «из» стоит «/», а валюта длиннее.
test.for([
  { language: 'ru', of: 'из', saved: 999_960_000, target: 1_000_000_000 },
  { language: 'ru', of: 'из', saved: 999_960_000_000, target: 999_999_999_999 },
  { language: 'uz', of: '/', saved: 999_960_000, target: 1_000_000_000 },
  { language: 'uz', of: '/', saved: 999_960_000_000, target: 999_999_999_999 },
])(
  'keeps exact amounts within the row at 320px for a target of $target ($language)',
  async ({ language, of, saved, target }) => {
    await setNarrowScreen(language)
    addGoal({ deadline: '2027-06', saved, target, title: 'Квартира' })
    const screen = await renderGoalsPage()

    const ofTarget = screen.getByText(of, { exact: false })
    await expect.element(ofTarget).toBeVisible()
    const column = ofTarget.element().parentElement?.getBoundingClientRect()
    expect(ofTarget.element().getBoundingClientRect().right).toBeLessThanOrEqual(column?.right ?? 0)
  },
)

// Название в 40 символов без пробелов переносится по символам: рядом с самыми большими суммами оно не выталкивает
// из строки ни их, ни стрелку.
test.for(['ru', 'uz'])('keeps the longest title without spaces within the row at 320px (%s)', async (language) => {
  await setNarrowScreen(language)
  const title = 'ш'.repeat(40)
  addGoal({ deadline: '2027-06', saved: 999_960_000_000, target: 999_999_999_999, title })
  const screen = await renderGoalsPage()

  const link = screen.getByRole('link', { name: new RegExp(title, 'u') })
  await expect.element(link).toBeVisible()
  const row = link.element()
  expect(row.scrollWidth).toBeLessThanOrEqual(row.clientWidth)
  const { left, right } = screen.container.getBoundingClientRect()
  const outside = [...row.querySelectorAll('*')].filter((element) => {
    const box = element.getBoundingClientRect()

    return Math.round(box.left) < Math.round(left) || Math.round(box.right) > Math.round(right)
  })
  expect(outside).toStrictEqual([])
})
