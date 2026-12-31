import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router'
import i18n from 'i18next'
import { expect, onTestFinished, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'

import { getLessons } from '~/entities/lesson'

import { haptic } from '~/shared/lib/telegram'

import { TabBar } from './TabBar'

const SCREENS = [
  { path: '/', title: 'Home' },
  { path: '/budget', title: 'Budget' },
  { path: '/goals', title: 'Goals' },
  { path: '/tools', title: 'Tools' },
  { path: '/learn', title: 'Learn' },
] as const

// Загрузчик маршрута вызывается и при предзагрузке: по нему видно, какие экраны загружены до перехода.
const loadScreen = vi.fn<(path: string) => void>()

function Layout() {
  return (
    <>
      <Outlet />
      <TabBar />
    </>
  )
}

// Пути вкладок как в приложении: Link типизирован по его дереву маршрутов.
async function renderTabBar(initialEntry: string) {
  const rootRoute = createRootRoute({ component: Layout })
  const routeTree = rootRoute.addChildren(
    SCREENS.map(({ path, title }) =>
      createRoute({
        component: () => <h1>{title}</h1>,
        getParentRoute: () => rootRoute,
        loader: () => {
          loadScreen(path)
        },
        path,
      }),
    ),
  )
  const router = createRouter({ history: createMemoryHistory({ initialEntries: [initialEntry] }), routeTree })

  return render(<RouterProvider router={router} />)
}

test('marks only the open tab as current', async () => {
  const screen = await renderTabBar('/budget')

  await expect.element(screen.getByRole('link', { name: 'Бюджет' })).toHaveAttribute('aria-current', 'page')
  await expect.element(screen.getByRole('link', { name: 'Главная' })).not.toHaveAttribute('aria-current')
})

// По --tab-bar-height считаются отступ экрана, место тоста и прокрутка к элементу в фокусе
// (src/app/styles/index.css): если панель выше, она закрывает их нижний край.
test('is as high as the layout expects', async () => {
  const screen = await renderTabBar('/')
  const tabBar = screen.getByRole('navigation')
  await expect.element(tabBar).toBeVisible()

  screen.container.style.height = 'calc(var(--tab-bar-height) + var(--safe-bottom))'

  expect(tabBar.element().getBoundingClientRect().height).toBe(screen.container.getBoundingClientRect().height)
})

test('keeps the tab current whatever its search params', async () => {
  const screen = await renderTabBar('/budget?month=2026-01')

  await expect.element(screen.getByRole('link', { name: 'Бюджет' })).toHaveAttribute('aria-current', 'page')
})

// Панель видна на каждом экране вкладки: экраны вкладок загружаются заранее, первое переключение не ждёт загрузки.
test('loads the other tabs before they are pressed', async () => {
  await renderTabBar('/')

  await expect
    .poll(() => loadScreen.mock.calls.flat())
    .toEqual(expect.arrayContaining(['/budget', '/goals', '/tools', '/learn']))
})

// Отклик selectionChanged — только для смены выбора (https://core.telegram.org/bots/webapps#hapticfeedback).
test('gives haptic feedback only when the tab changes', async () => {
  const selection = vi.spyOn(haptic, 'selection')
  const screen = await renderTabBar('/budget')

  await screen.getByRole('link', { name: 'Бюджет' }).click()

  expect(selection).not.toHaveBeenCalled()

  await screen.getByRole('link', { name: 'Цели' }).click()

  await expect.element(screen.getByRole('heading', { name: 'Goals' })).toBeVisible()
  expect(selection).toHaveBeenCalledOnce()
})

test('opens tabs by click and from the keyboard', async () => {
  const screen = await renderTabBar('/')

  await screen.getByRole('link', { name: 'Цели' }).click()
  await expect.element(screen.getByRole('heading', { name: 'Goals' })).toBeVisible()
  await expect.element(screen.getByRole('link', { name: 'Цели' })).toHaveAttribute('aria-current', 'page')

  await userEvent.tab()
  await expect.element(screen.getByRole('link', { name: 'Расчёты' })).toHaveFocus()

  await userEvent.keyboard('{Enter}')

  await expect.element(screen.getByRole('heading', { name: 'Tools' })).toBeVisible()
})

// Урок отправляет в раздел приложения по названию его вкладки («В разделе «Цели»…»): раздела с другим названием
// в панели нет, и такая отсылка никуда бы не привела.
test.for([
  { language: 'ru', mention: /раздел[аеу]? «([^«»]+)»/gu },
  { language: 'uz', mention: /«([^«»]+)» boʻlim/gu },
] as const)('has a tab for every section the lessons send to ($language)', async ({ language, mention }) => {
  await i18n.changeLanguage(language)
  onTestFinished(async () => {
    await i18n.changeLanguage('ru')
  })
  const sections = [...JSON.stringify(getLessons(language)).matchAll(mention)].map(([, name]) => name)
  const screen = await renderTabBar('/')

  expect(sections).not.toHaveLength(0)
  for (const name of new Set(sections)) {
    await expect.element(screen.getByRole('link', { name })).toBeVisible()
  }
})
