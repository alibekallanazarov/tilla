import { toast, useLocale } from '@heroui/react'
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Link,
  RouterProvider,
} from '@tanstack/react-router'
import i18n from 'i18next'
import { assert, beforeEach, expect, onTestFinished, test, vi } from 'vitest'
import { render, type RenderResult } from 'vitest-browser-react'
import { page, userEvent } from 'vitest/browser'

import { useDebtStore } from '~/entities/debt'
import { useGoalStore } from '~/entities/goal'
import { useProgressStore } from '~/entities/progress'
import { useTransactionStore } from '~/entities/transaction'

import { createNumberFormatters } from '~/shared/lib/format'
import { keyValueStorage } from '~/shared/lib/telegram'
import { showUndoToast } from '~/shared/ui/undo-toast'

import { routeTree } from '../router/generatedRouteTree'
import { RootErrorLayout, RootLayout } from './RootLayout'

// Кнопка «Назад» нативная, поэтому SDK Telegram подменён: приложение запущено в клиенте, где доступна только она.
// Подмена покрывает только то, чем пользуются RootLayout и открываемые здесь экраны.
const sdk = vi.hoisted(() => {
  // Метод SDK с проверками доступности (fn.ifAvailable(), fn.isAvailable()).
  const sdkMethod = (isAvailable: boolean) =>
    Object.assign(vi.fn(), { ifAvailable: vi.fn(), isAvailable: vi.fn(() => isAvailable) })

  return {
    backButton: {
      hide: sdkMethod(true),
      onClick: vi.fn<(listener: () => void) => () => void>(() => () => undefined),
      show: sdkMethod(true),
    },
    // DeviceStorage недоступен: сторы пишут в localStorage.
    deviceStorage: { getItem: sdkMethod(false) },
    hapticFeedback: {
      impactOccurred: sdkMethod(false),
      notificationOccurred: sdkMethod(false),
      selectionChanged: sdkMethod(false),
    },
    isTMA: vi.fn(() => true),
    mainButton: { setParams: sdkMethod(false) },
    popup: { show: sdkMethod(false) },
    retrieveLaunchParams: vi.fn(() => ({})),
    settingsButton: {
      hide: sdkMethod(true),
      onClick: vi.fn<(listener: () => void) => () => void>(() => () => undefined),
      show: sdkMethod(false),
    },
  }
})

vi.mock(import('@tma.js/sdk-react'), () => sdk as unknown as typeof import('@tma.js/sdk-react'))

// Экраны приложения читают все сторы: данные прошлого теста не должны попасть в следующий.
beforeEach(() => {
  useDebtStore.getState().reset()
  useGoalStore.getState().reset()
  useProgressStore.getState().reset()
  useTransactionStore.getState().reset()
})

// Дерево маршрутов приложения с историей в памяти, как в src/app/router/router.ts.
function renderApp() {
  const router = createRouter({ history: createMemoryHistory(), routeTree })

  return render(<RouterProvider router={router} />)
}

test('shows the Back button on nested screens only and goes back with it', async () => {
  const screen = await renderApp()

  await expect.element(screen.getByRole('navigation', { name: 'Разделы' })).toBeVisible()
  expect(sdk.backButton.show).not.toHaveBeenCalled()

  await screen.getByRole('link', { name: 'Настройки' }).click()

  await expect.element(screen.getByRole('heading', { level: 1, name: 'Настройки' })).toBeVisible()
  await expect.element(screen.getByRole('navigation', { name: 'Разделы' })).not.toBeInTheDocument()
  expect(sdk.backButton.show).toHaveBeenCalled()

  sdk.backButton.onClick.mock.lastCall?.[0]()

  await expect.element(screen.getByRole('navigation', { name: 'Разделы' })).toBeVisible()
  expect(sdk.backButton.hide.ifAvailable).toHaveBeenCalled()
})

// Кнопка «Назад» Telegram появилась в Mini Apps 6.1: в клиенте 6.0 без своей кнопки с вложенного экрана не уйти.
test('shows its own Back button when the client has none', async () => {
  sdk.backButton.show.isAvailable.mockReturnValue(false)
  const screen = await renderApp()

  await screen.getByRole('link', { name: 'Настройки' }).click()
  await screen.getByRole('button', { name: 'Назад' }).click()

  await expect.element(screen.getByRole('navigation', { name: 'Разделы' })).toBeVisible()
})

// Ссылка «Настройки» исчезает вместе с главным экраном: фокус переходит на заголовок нового экрана (WCAG 2.4.3).
test('moves focus to the heading of the next screen when the focused control is gone', async () => {
  const screen = await renderApp()

  await screen.getByRole('link', { name: 'Настройки' }).click()

  await expect.element(screen.getByRole('heading', { level: 1, name: 'Настройки' })).toHaveFocus()
})

// Клик из DOM без указателя React Aria считает виртуальным (так нажимает скринридер) и откладывает autoFocus:
// заголовок не должен перехватить фокус у поля суммы новой операции.
test('moves focus to the field the next screen starts with, even after a virtual click', async () => {
  const screen = await renderApp()

  screen
    .getByRole('link', { name: 'Добавить операцию' })
    .element()
    .dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))

  await expect.element(screen.getByRole('textbox', { name: 'Сумма, сум' })).toHaveFocus()
})

// Кнопка подтверждения исчезает вместе с диалогом, а кнопка, открывшая его, — вместе с экраном настроек.
test('moves focus to the home heading after all data is deleted', async () => {
  const screen = await renderApp()

  await screen.getByRole('link', { name: 'Настройки' }).click()
  await screen.getByRole('button', { name: 'Удалить все данные' }).click()
  await screen.getByRole('alertdialog').getByRole('button', { name: 'Удалить все данные' }).click()

  await expect.element(screen.getByRole('heading', { level: 1, name: 'Тилла' })).toHaveFocus()
})

test('keeps focus on the tab bar when switching tabs', async () => {
  const screen = await renderApp()
  const budgetTab = screen.getByRole('link', { name: 'Бюджет' })

  await budgetTab.click()

  await expect.element(screen.getByRole('button', { name: 'Предыдущий месяц' })).toBeVisible()
  await expect.element(budgetTab).toHaveFocus()
})

// Появление экрана анимирует CSS: вкладки переключаются на месте, а с data-reduce-motion на <html> (слабые
// Android-устройства) вложенный экран появляется сразу.
test('plays the screen-in animation on nested screens only and not with reduced motion', async () => {
  onTestFinished(() => {
    delete document.documentElement.dataset.reduceMotion
  })
  const screen = await renderApp()
  const animation = () => getComputedStyle(screen.getByRole('main').element()).animationName

  await screen.getByRole('link', { name: 'Бюджет' }).click()
  await expect.element(screen.getByRole('button', { name: 'Предыдущий месяц' })).toBeVisible()
  expect(animation()).toBe('none')

  await screen.getByRole('link', { name: 'Добавить операцию' }).click()
  await expect.element(screen.getByRole('heading', { level: 1, name: 'Новая операция' })).toBeVisible()
  expect(animation()).toBe('screen-in')

  document.documentElement.dataset.reduceMotion = 'true'

  expect(animation()).toBe('none')
})

// В меню Telegram есть пункт «Настройки»: своя кнопка на главном экране не нужна, пункт открывает настройки.
test('opens settings from the native Settings button', async () => {
  sdk.settingsButton.show.isAvailable.mockReturnValue(true)
  const screen = await renderApp()

  await expect.element(screen.getByRole('navigation', { name: 'Разделы' })).toBeVisible()
  await expect.element(screen.getByRole('link', { name: 'Настройки' })).not.toBeInTheDocument()
  expect(sdk.settingsButton.show).toHaveBeenCalled()

  sdk.settingsButton.onClick.mock.lastCall?.[0]()

  await expect.element(screen.getByRole('heading', { level: 1, name: 'Настройки' })).toBeVisible()
})

// Пункт меню Telegram — не ссылка, и предзагрузка по намерению его не касается: экран настроек загружается заранее.
test('loads the settings screen before the native Settings button is pressed', async () => {
  sdk.settingsButton.show.isAvailable.mockReturnValue(true)
  const loadSettings = vi.fn()
  const rootRoute = createRootRoute({ component: RootLayout })
  const homeRoute = createRoute({ component: () => <h1>Главная</h1>, getParentRoute: () => rootRoute, path: '/' })
  // Путь из приложения: тип preloadRoute проверяется по его маршрутам.
  const settingsRoute = createRoute({
    component: () => <h1>Настройки</h1>,
    getParentRoute: () => rootRoute,
    loader: loadSettings,
    path: '/settings',
  })
  const router = createRouter({
    history: createMemoryHistory(),
    routeTree: rootRoute.addChildren([homeRoute, settingsRoute]),
  })

  await render(<RouterProvider router={router} />)

  await expect.poll(() => loadSettings).toHaveBeenCalled()
})

// Пункт меню Telegram виден и на экране настроек. Повторный переход не добавляет экран в историю второй раз:
// иначе «Назад» открыл бы его снова.
test('opens settings once when the native Settings button is pressed again', async () => {
  sdk.settingsButton.show.isAvailable.mockReturnValue(true)
  const screen = await renderApp()
  const settings = screen.getByRole('heading', { level: 1, name: 'Настройки' })
  await expect.element(screen.getByRole('navigation', { name: 'Разделы' })).toBeVisible()

  sdk.settingsButton.onClick.mock.lastCall?.[0]()
  await expect.element(settings).toBeVisible()
  sdk.settingsButton.onClick.mock.lastCall?.[0]()
  sdk.backButton.onClick.mock.lastCall?.[0]()

  await expect.element(screen.getByRole('navigation', { name: 'Разделы' })).toBeVisible()
  await expect.element(settings).not.toBeInTheDocument()
})

// Промис, исход которого задаёт тест: загрузка экрана или ответ клиента на запись.
function deferred() {
  let reject: (reason: Error) => void = () => undefined
  let resolve: () => void = () => undefined
  const promise = new Promise<void>((onResolve, onReject) => {
    reject = onReject
    resolve = onResolve
  })

  return { promise, reject, resolve }
}

// Приложение, экран которого («Цели») загружается, пока идёт loader, и показывает индикатор загрузки; сбой
// загрузки показывает страница ошибки.
function renderSlowApp(loader: () => Promise<unknown>, initialEntries = ['/']) {
  const rootRoute = createRootRoute({ component: RootLayout, errorComponent: RootErrorLayout })
  const homeRoute = createRoute({
    component: () => <Link to="/goals">Медленный экран</Link>,
    getParentRoute: () => rootRoute,
    path: '/',
    staticData: { isTab: true },
  })
  // Путь из приложения: тип Link проверяется по его маршрутам. Слэш на конце — как у файлов index.tsx в дереве
  // маршрутов: он есть в пути экрана, но не в записи истории.
  const slowRoute = createRoute({
    component: () => <h1 tabIndex={-1}>Медленный экран</h1>,
    getParentRoute: () => rootRoute,
    loader,
    path: '/goals/',
    pendingComponent: () => <p>Загрузка</p>,
    pendingMs: 0,
  })
  const listRoute = createRoute({
    component: () => (
      <>
        <h1 tabIndex={-1}>Список</h1>
        <Link to="/goals">Медленный экран</Link>
      </>
    ),
    getParentRoute: () => rootRoute,
    path: '/debts',
  })
  const router = createRouter({
    history: createMemoryHistory({ initialEntries }),
    routeTree: rootRoute.addChildren([homeRoute, listRoute, slowRoute]),
  })

  return render(<RouterProvider router={router} />)
}

// Медленный экран сначала показывает индикатор загрузки без заголовка: фокус встаёт на h1, когда экран готов.
test('moves focus to the heading of a screen that loaded slowly', async () => {
  const loading = deferred()
  const screen = await renderSlowApp(() => loading.promise)

  await screen.getByRole('link', { name: 'Медленный экран' }).click()
  await expect.element(screen.getByText('Загрузка')).toBeVisible()

  loading.resolve()

  await expect.element(screen.getByRole('heading', { level: 1, name: 'Медленный экран' })).toHaveFocus()
})

// На медленной сети с индикатора загрузки уходят кнопкой «Назад» Telegram: другого выхода с него нет.
// Двойное касание возвращает на один экран, а не на два.
test('goes back once from a screen that is still loading', async () => {
  const screen = await renderSlowApp(() => deferred().promise, ['/', '/debts'])
  await screen.getByRole('link', { name: 'Медленный экран' }).click()
  await expect.element(screen.getByText('Загрузка')).toBeVisible()

  const pressBack = sdk.backButton.onClick.mock.lastCall?.[0]
  pressBack?.()
  pressBack?.()

  await expect.element(screen.getByRole('heading', { level: 1, name: 'Список' })).toBeVisible()
  await expect.element(screen.getByText('Загрузка')).not.toBeInTheDocument()
})

// Экран со ссылкой размонтирован, как только появился индикатор загрузки, и фокус упал на <body>. После «Назад»
// путь тот же, что до перехода, но экран отрисован заново: фокус переходит на его заголовок.
test('moves focus to the heading after going back from a screen that is still loading', async () => {
  const screen = await renderSlowApp(() => deferred().promise, ['/', '/debts'])
  await screen.getByRole('link', { name: 'Медленный экран' }).click()
  await expect.element(screen.getByText('Загрузка')).toBeVisible()

  sdk.backButton.onClick.mock.lastCall?.[0]()

  await expect.element(screen.getByRole('heading', { level: 1, name: 'Список' })).toHaveFocus()
})

// Панели вкладок на странице ошибки нет: в Telegram с неё уводит кнопка «Назад».
test('goes back from the error page with the Back button', async () => {
  // Пойманную ошибку React выводит в консоль; в выводе тестов она не нужна.
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  const rootRoute = createRootRoute({ component: RootLayout, errorComponent: RootErrorLayout })
  const homeRoute = createRoute({
    component: () => <h1 tabIndex={-1}>Главная</h1>,
    getParentRoute: () => rootRoute,
    path: '/',
    staticData: { isTab: true },
  })
  const failingRoute = createRoute({
    getParentRoute: () => rootRoute,
    loader: () => Promise.reject(new Error('Failed to load')),
    path: '/budget',
    // Экран вкладки: RootLayout для него кнопку не показывает, поэтому показать её может только страница ошибки.
    staticData: { isTab: true },
  })
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: ['/', '/budget'] }),
    routeTree: rootRoute.addChildren([homeRoute, failingRoute]),
  })
  const screen = await render(<RouterProvider router={router} />)

  await expect.element(screen.getByRole('heading', { level: 1, name: 'Не удалось открыть экран' })).toBeVisible()
  expect(sdk.backButton.show).toHaveBeenCalled()

  sdk.backButton.onClick.mock.lastCall?.[0]()

  // Вместе со страницей ошибки исчезают и её кнопки: фокус переходит на заголовок экрана, а не на <body>.
  await expect.element(screen.getByRole('heading', { level: 1, name: 'Главная' })).toHaveFocus()
})

// «Повторить» на странице ошибки, экран загружается медленно: вместо страницы ошибки сначала виден индикатор
// загрузки без заголовка. Кнопка с фокусом исчезла: фокус переходит на заголовок, когда экран готов.
test('moves focus to the heading of a screen that loads slowly after retry on the error page', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  // Первая загрузка падает, вторая идёт, пока тест её не завершит.
  const loading = deferred()
  const loader = vi
    .fn<() => Promise<unknown>>()
    .mockRejectedValueOnce(new Error('Failed to load'))
    .mockReturnValueOnce(loading.promise)
  const screen = await renderSlowApp(loader, ['/', '/goals'])

  await screen.getByRole('button', { name: 'Повторить' }).click()
  await expect.element(screen.getByText('Загрузка')).toBeVisible()
  loading.resolve()

  await expect.element(screen.getByRole('heading', { level: 1, name: 'Медленный экран' })).toHaveFocus()
})

// Тост перекрывал бы низ формы, поэтому на вложенном экране закрывается; на списке с keepsToasts — нет.
test.for([
  ['/settings', false],
  ['/debts', true],
] as const)('on %s keeps the undo toast: %s', async ([path, isKept]) => {
  onTestFinished(() => {
    toast.clear()
  })
  const rootRoute = createRootRoute({ component: RootLayout })
  const router = createRouter({
    history: createMemoryHistory(),
    routeTree: rootRoute.addChildren([
      createRoute({
        component: () => <h1 tabIndex={-1}>Главная</h1>,
        getParentRoute: () => rootRoute,
        path: '/',
        staticData: { isTab: true },
      }),
      createRoute({
        component: () => <h1 tabIndex={-1}>Настройки</h1>,
        getParentRoute: () => rootRoute,
        path: '/settings',
      }),
      createRoute({
        component: () => <h1 tabIndex={-1}>Долги</h1>,
        getParentRoute: () => rootRoute,
        path: '/debts',
        staticData: { keepsToasts: true },
      }),
    ]),
  })
  const screen = await render(<RouterProvider router={router} />)
  showUndoToast('Операция сохранена', 'Отменить', vi.fn())
  await expect.element(screen.getByText('Операция сохранена')).toBeVisible()

  await router.navigate({ to: path })

  await expect.element(screen.getByRole('heading', { level: 1 })).not.toHaveTextContent('Главная')
  // Эффекты экрана успевают выполниться: тост закрылся бы в них.
  await new Promise((resolve) => setTimeout(resolve, 500))
  expect(screen.getByText('Операция сохранена').query() !== null).toBe(isKept)
})

function ReactAriaLocale() {
  return <h1>{useLocale().locale}</h1>
}

// Встроенные строки и числа React Aria — на языке интерфейса, а не браузера.
test('sets the interface language for React Aria', async () => {
  onTestFinished(async () => {
    await i18n.changeLanguage('ru')
  })
  const rootRoute = createRootRoute({ component: RootLayout })
  const homeRoute = createRoute({ component: ReactAriaLocale, getParentRoute: () => rootRoute, path: '/' })
  const router = createRouter({ history: createMemoryHistory(), routeTree: rootRoute.addChildren([homeRoute]) })
  const screen = await render(<RouterProvider router={router} />)

  await expect.element(screen.getByRole('heading', { name: 'ru' })).toBeVisible()

  await i18n.changeLanguage('uz')

  await expect.element(screen.getByRole('heading', { name: 'uz-Latn' })).toBeVisible()
})

// У React Aria нет узбекских строк: без своих подписей область тостов называлась бы «1 notification.»,
// а кнопка закрытия — «Close».
test('names the toasts region and close button in the app language', async () => {
  await i18n.changeLanguage('uz')
  onTestFinished(async () => {
    toast.clear()
    await i18n.changeLanguage('ru')
  })
  const screen = await renderApp()

  showUndoToast('Operatsiya saqlandi', 'Bekor qilish', vi.fn())

  await expect.element(screen.getByRole('region', { name: 'Bildirishnomalar' })).toBeInTheDocument()
  await expect.element(screen.getByRole('button', { name: 'Yopish' })).toBeVisible()
})

// HeroUI показывает кнопку закрытия только при наведении на тост: с фокусом клавиатуры её тоже должно быть видно
// (WCAG 2.4.7).
test('shows the toast close button while it has keyboard focus', async () => {
  onTestFinished(() => {
    toast.clear()
  })
  const screen = await renderApp()
  showUndoToast('Операция сохранена', 'Отменить', vi.fn())
  const undo = screen.getByRole('button', { name: 'Отменить' })
  await expect.element(undo).toBeVisible()

  undo.element().focus()
  await userEvent.tab()

  const close = screen.getByRole('button', { name: 'Закрыть' })
  await expect.element(close).toHaveFocus()
  await expect.element(close).toHaveStyle({ opacity: '1' })
})

// Кнопка исчезает вместе с тостом, а с ней и область тостов: фокус не должен упасть на <body>.
test.for(['Закрыть', 'Отменить'])('moves focus to the screen heading after "%s" in a toast', async (button) => {
  onTestFinished(() => {
    toast.clear()
  })
  const screen = await renderApp()
  const onUndo = vi.fn()

  showUndoToast('Операция сохранена', 'Отменить', onUndo)
  const toastButton = screen.getByRole('button', { name: button })
  await expect.element(toastButton).toBeVisible()

  toastButton.element().focus()
  await userEvent.keyboard('{Enter}')

  await expect.element(screen.getByRole('heading', { level: 1, name: 'Тилла' })).toHaveFocus()
  await expect.element(screen.getByText('Операция сохранена')).not.toBeInTheDocument()
  expect(onUndo).toHaveBeenCalledTimes(button === 'Отменить' ? 1 : 0)
})

// Пока остались другие тосты, фокус переходит на ближайший из них (HeroUI): так можно отменить и следующее действие.
test('keeps keyboard focus among the toasts while others remain', async () => {
  onTestFinished(() => {
    toast.clear()
  })
  const screen = await renderApp()

  showUndoToast('Цель пополнена на 100 000 сум', 'Отменить', vi.fn())
  showUndoToast('Цель пополнена на 500 000 сум', 'Отменить', vi.fn())
  const undo = screen.getByRole('button', { name: 'Отменить' }).first()
  await expect.element(undo).toBeVisible()

  // Фокус с клавиатуры: только для него HeroUI переводит фокус на соседний тост.
  await userEvent.keyboard('{Shift}')
  undo.element().focus()
  await userEvent.keyboard('{Enter}')

  await expect.poll(() => document.activeElement?.closest('[data-slot="toast"]')).not.toBeNull()
  // RootLayout проверяет фокус через кадр: тест ждёт его, иначе проверка ниже могла бы пройти раньше.
  await nextFrames()
  expect(document.activeElement?.closest('[data-slot="toast"]')).not.toBeNull()
})

// С 640px кнопка «Отменить» встаёт в строку с текстом и делает её выше: иконка не должна уходить к верху строки.
test.for([375, 1000])('keeps the toast icon level with its text at %ipx', async (width) => {
  await page.viewport(width, 800)
  onTestFinished(async () => {
    toast.clear()
    await page.viewport(414, 896)
  })
  const screen = await renderApp()

  showUndoToast('Операция сохранена', 'Отменить', vi.fn())

  const title = screen.getByText('Операция сохранена')
  await expect.element(title).toBeVisible()
  const middle = (element: Element) => {
    const { height, top } = element.getBoundingClientRect()

    return top + height / 2
  }

  const icon = title.element().closest('[data-slot="toast"]')?.querySelector('[data-slot="toast-indicator"] svg')
  assert(icon, 'toast icon')
  expect(middle(icon)).toBeCloseTo(middle(title.element()), 0)
})

// Верх тоста там, где он встанет: пока он въезжает снизу, его место считается от низа области тостов.
function restingToastTop(screen: RenderResult, toastElement: Element, regionName = 'Уведомления'): number {
  const region = screen.getByRole('region', { name: regionName }).element()

  return region.getBoundingClientRect().bottom - toastElement.getBoundingClientRect().height
}

// На 375px тост пополнения высотой 100px, а тост удаления цели в две строки — 116px: без места под тостом
// последняя кнопка экрана цели и последняя цель в списке оказались бы под ним, и нажать их было бы нельзя.
test('keeps the end of the screen above a toast', async () => {
  await page.viewport(375, 812)
  onTestFinished(async () => {
    toast.clear()
    await page.viewport(414, 896)
  })
  for (const title of ['Жильё', 'Машина', 'Отпуск', 'Подушка', 'Телефон', 'Учёба']) {
    useGoalStore.getState().addGoal({ deadline: '2099-01', icon: 'reserve', saved: 0, target: 6_000_000, title })
  }

  const screen = await renderApp()
  const expectAboveToast = async (text: string, element: Element) => {
    const toastElement = screen.getByRole('alertdialog').filter({ hasText: text })
    await expect.element(toastElement).toBeVisible()

    window.scrollTo(0, document.documentElement.scrollHeight)
    expect(element.getBoundingClientRect().bottom).toBeLessThanOrEqual(restingToastTop(screen, toastElement.element()))
  }

  await screen.getByRole('link', { name: 'Цели' }).click()
  await screen.getByRole('link', { exact: false, name: 'Подушка' }).click()
  await screen.getByRole('button', { name: '+100 тыс.' }).click()

  const remove = screen.getByRole('button', { name: 'Удалить цель' })
  await expectAboveToast('Цель пополнена', remove.element())

  await remove.click()

  await expect.element(screen.getByRole('heading', { level: 1, name: 'Цели' })).toBeVisible()
  await expectAboveToast('Цель удалена', screen.getByRole('link', { exact: false, name: 'Учёба' }).element())
})

test('shows a toast above the tab bar', async () => {
  onTestFinished(() => {
    toast.clear()
  })
  const screen = await renderApp()

  showUndoToast('Операция сохранена', 'Отменить', vi.fn())

  await expect.element(screen.getByRole('alertdialog')).toBeVisible()
  // Место самого тоста меняется, пока он въезжает: сверяется низ области, у которого он встанет.
  const region = screen.getByRole('region', { name: 'Уведомления' }).element().getBoundingClientRect()
  const tabBar = screen.getByRole('navigation', { name: 'Разделы' }).element().getBoundingClientRect()
  expect(region.bottom).toBeLessThan(tabBar.top)
})

// WCAG 2.4.11: пока виден тост, элемент, на который перешли клавишей Tab, прокручивается выше него.
test.for([
  { link: 'Цели', path: 'tab', screenName: 'Цели' },
  { link: 'К долгам', path: 'nested', screenName: 'Долги' },
] as const)('scrolls the focused element above a toast on a $path screen', async ({ link, screenName }) => {
  await page.viewport(375, 640)
  onTestFinished(async () => {
    toast.clear()
    await page.viewport(414, 896)
  })
  for (const name of ['Банк', 'Ипотека', 'Магазин', 'Машина', 'Отпуск', 'Телефон', 'Техника', 'Учёба']) {
    useGoalStore.getState().addGoal({ deadline: '2099-01', icon: 'home', saved: 0, target: 6_000_000, title: name })
    useDebtStore
      .getState()
      .addDebt({ endMonth: '2099-01', lender: name, payment: 100_000, paymentDay: 5, rate: 0, type: 'installment' })
  }

  const screen = await renderApp()
  await screen.getByRole('link', { name: link }).first().click()
  await expect.element(screen.getByRole('heading', { level: 1, name: screenName })).toBeVisible()

  showUndoToast('Операция сохранена', 'Отменить', vi.fn())
  const toastElement = screen.getByRole('alertdialog')
  await expect.element(toastElement).toBeVisible()
  const rows = screen.getByRole('main').getByRole('listitem').getByRole('link').elements()
  expect(rows).toHaveLength(8)
  rows[0]?.focus({ preventScroll: true })
  const covered: string[] = []

  for (const row of rows.slice(1)) {
    await userEvent.tab()
    expect(document.activeElement).toBe(row)
    if (row.getBoundingClientRect().bottom > restingToastTop(screen, toastElement.element())) {
      covered.push(row.textContent)
    }
  }

  expect(covered).toStrictEqual([])
})

// Отступ под тост (--toast-space) рассчитан на тост высотой 116px: тост с текстом длиннее
// на любом языке и на узком экране закрыл бы низ экрана, и отступ пришлось бы увеличить.
const LANGUAGES = ['ru', 'uz'] as const

test.for(LANGUAGES)('keeps every undo toast within the reserved height in %s at 320px', async (language) => {
  await page.viewport(320, 812)
  await i18n.changeLanguage(language)
  onTestFinished(async () => {
    toast.clear()
    await i18n.changeLanguage('ru')
    await page.viewport(414, 896)
  })
  const screen = await renderApp()

  // Самая длинная сумма, которую принимает поле ввода (12 цифр), в том же виде, что в тосте: с валютой
  // и неразрывными пробелами (fmt.money в GoalContribution).
  const amount = createNumberFormatters(language, {
    currency: i18n.t('common.currency'),
    units: {
      billion: i18n.t('common.units.billion'),
      million: i18n.t('common.units.million'),
      thousand: i18n.t('common.units.thousand'),
      trillion: i18n.t('common.units.trillion'),
    },
  }).money(999_999_999_999)
  const keys = [
    'addTransaction.saved',
    'debts.added',
    'debts.deleted',
    'debts.paymentRecorded',
    'editTransaction.deleted',
    'goals.added',
    'goals.deleted',
    'goals.withdrawn',
  ] as const
  const tooHigh: string[] = []

  for (const key of keys) {
    const text = i18n.t(key, { amount })
    showUndoToast(text, i18n.t('common.undo'), vi.fn())
    const toastElement = screen.getByRole('alertdialog').filter({ hasText: text })
    await expect.element(toastElement).toBeVisible()
    const { height } = toastElement.element().getBoundingClientRect()
    if (height > 116) {
      tooHigh.push(`${key}: ${String(height)}px`)
    }

    toast.clear()
    await expect.element(toastElement).not.toBeInTheDocument()
  }

  expect(tooHigh).toEqual([])
})

// Снятие показывает тост; второе, больше накопленного, — ошибку под полем: она видна выше тоста вместе с полем.
test.for(LANGUAGES)('shows the withdraw error above the toast in %s at 320px', async (language) => {
  await page.viewport(320, 640)
  await i18n.changeLanguage(language)
  onTestFinished(async () => {
    toast.clear()
    await i18n.changeLanguage('ru')
    await page.viewport(414, 896)
  })
  useGoalStore
    .getState()
    .addGoal({ deadline: '2099-01', icon: 'reserve', saved: 1_000_000, target: 6_000_000, title: 'Подушка' })
  const screen = await renderApp()
  await screen.getByRole('link', { name: i18n.t('tabs.goals') }).click()
  await screen.getByRole('link', { exact: false, name: 'Подушка' }).click()
  const field = screen.getByRole('textbox', { name: i18n.t('goals.otherAmount') })
  const withdraw = screen.getByRole('button', { name: i18n.t('goals.withdrawAria') })
  await field.fill('1000000')
  await withdraw.click()
  const toastElement = screen.getByRole('alertdialog')
  await expect.element(toastElement).toBeVisible()

  await field.fill('100000')
  await withdraw.click()

  const error = screen.getByText(i18n.t('validation.withdraw'))
  await expect.element(error).toBeVisible()
  expect(error.element().getBoundingClientRect().bottom).toBeLessThanOrEqual(
    restingToastTop(screen, toastElement.element(), i18n.t('common.notifications')),
  )
})

// Операция, запись которой тесты находят в хранилище по комментарию «Обед».
function addLunch(): void {
  useTransactionStore
    .getState()
    .addTransaction({ amount: 50_000, categoryId: 'food', date: '2026-01-10', note: 'Обед', type: 'expense' })
}

// «Повторить» читает данные заново перезапуском. Событие navigate сообщает о перезагрузке и отменяет её: иначе
// перезагрузилась бы страница теста.
function captureNavigations(): string[] {
  const navigations: string[] = []
  const cancelNavigation = (event: NavigateEvent) => {
    event.preventDefault()
    navigations.push(event.navigationType)
  }
  window.navigation.addEventListener('navigate', cancelNavigation)
  onTestFinished(() => {
    window.navigation.removeEventListener('navigate', cancelNavigation)
  })

  return navigations
}

// Отказ localStorage: хранилище переполнено.
function failWrite(): never {
  throw new DOMException('Quota exceeded', 'QuotaExceededError')
}

// Два кадра: столько RootLayout ждёт перед проверкой фокуса, и к этому времени отрисован результат действия.
function nextFrames(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        resolve()
      }),
    )
  })
}

// Приложение, в котором стор целей не прочитал свою запись: открыто с предупреждением о сбое чтения. Стор после
// такого сбоя не пишет, а предупреждение остаётся, пока запись не удалят.
async function renderAfterReadFailure(): Promise<RenderResult> {
  vi.spyOn(keyValueStorage, 'getItem').mockRejectedValueOnce(new Error('DeviceStorage did not answer'))
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  onTestFinished(() => {
    useGoalStore.persist.clearStorage()
  })
  await useGoalStore.persist.rehydrate()
  await useTransactionStore.persist.rehydrate()
  const screen = await renderApp()
  await expect.element(screen.getByRole('alert')).toMatchTextContent('Не удалось загрузить данные')

  return screen
}

test('warns that saved data could not be loaded and restarts on retry', async () => {
  const screen = await renderAfterReadFailure()

  await expect.element(screen.getByRole('heading', { level: 1 })).toBeVisible()
  // Предупреждение озвучивается (WCAG 4.1.3): у Alert HeroUI нет роли. Кнопка вне alert, роль только у текста.
  const alert = screen.getByRole('alert')
  await expect.element(alert).toMatchTextContent('Не удалось загрузить данные')
  await expect.element(alert.getByRole('button')).not.toBeInTheDocument()

  const navigations = captureNavigations()

  await screen.getByRole('button', { name: 'Повторить' }).click()

  await expect.poll(() => navigations).toStrictEqual(['reload'])
})

// Один стор не прочитал запись, другой не записал изменение: предупреждение говорит о чтении, и перезапуск стёр бы
// несохранённое. «Повторить» сначала записывает его ещё раз.
test('saves the changes that were not written before it restarts on retry', async () => {
  const screen = await renderAfterReadFailure()
  vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(failWrite)
  addLunch()
  expect(localStorage.getItem('tilla-transactions') ?? '').not.toContain('Обед')
  const navigations = captureNavigations()

  await screen.getByRole('button', { name: 'Повторить' }).click()

  await expect.poll(() => navigations).toStrictEqual(['reload'])
  expect(localStorage.getItem('tilla-transactions')).toContain('Обед')
})

// Повторная запись снова не прошла, и перезапуска нет. Предупреждение говорит уже о записи: с прежним текстом
// о чтении нажатие ничего не изменило бы на экране.
test('says that the changes are still not saved when retry fails after a read failure', async () => {
  const screen = await renderAfterReadFailure()
  // Не проходят запись операции и её первый повтор.
  vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(failWrite).mockImplementationOnce(failWrite)
  addLunch()
  const navigations = captureNavigations()
  const retry = screen.getByRole('button', { name: 'Повторить' })

  await retry.click()

  await expect.element(screen.getByRole('alert')).toMatchTextContent('Не удалось сохранить данные')
  expect(navigations).toStrictEqual([])
  await expect.element(retry).toHaveFocus()

  await retry.click()

  await expect.poll(() => navigations).toStrictEqual(['reload'])
  expect(localStorage.getItem('tilla-transactions')).toContain('Обед')
})

// Запись операции ещё идёт, когда нажата «Повторить»: повторять пока нечего, и перезапуск ждёт её исхода. Клиент
// её отклонил: перезапуска нет, и предупреждение говорит о записи, как после неудачного повтора.
test('says that the changes are not saved when a write fails while retry waits for it', async () => {
  const screen = await renderAfterReadFailure()
  const write = deferred()
  const setItem = vi.spyOn(keyValueStorage, 'setItem').mockReturnValueOnce(write.promise)
  addLunch()
  const navigations = captureNavigations()

  await screen.getByRole('button', { name: 'Повторить' }).click()
  write.reject(new Error('Client error'))

  await expect.element(screen.getByRole('alert')).toMatchTextContent('Не удалось сохранить данные')
  expect(setItem.mock.calls).toHaveLength(1)
  expect(navigations).toStrictEqual([])
})

// В Telegram запись идёт асинхронно. Перезапуск ждёт исхода повторной записи: до ответа клиента он оборвал бы её,
// а после нового отказа несохранённое пропало бы без предупреждения.
test('restarts after a read failure only when the unsaved changes are written', async () => {
  const screen = await renderAfterReadFailure()
  // Клиент отклоняет запись операции и её первый повтор, а на второй повтор отвечает не сразу.
  const write = deferred()
  const setItem = vi
    .spyOn(keyValueStorage, 'setItem')
    .mockRejectedValueOnce(new Error('Client error'))
    .mockRejectedValueOnce(new Error('Client error'))
    .mockReturnValueOnce(write.promise)
  addLunch()
  const navigations = captureNavigations()
  const retry = screen.getByRole('button', { name: 'Повторить' })

  await retry.click()
  await expect.poll(() => setItem.mock.calls).toHaveLength(2)
  await nextFrames()

  // Повтор не удался: операция осталась только в памяти, и перезапуск её стёр бы.
  expect(navigations).toStrictEqual([])
  expect(useTransactionStore.getState().transactions).toHaveLength(1)

  await retry.click()
  await expect.poll(() => setItem.mock.calls).toHaveLength(3)
  await nextFrames()

  expect(navigations).toStrictEqual([])

  write.resolve()

  await expect.poll(() => navigations).toStrictEqual(['reload'])
})

// Изменения не записались: предупреждение появляется сразу, «Повторить» записывает их ещё раз и убирает его.
test('warns that changes were not saved and saves them on retry', async () => {
  await useGoalStore.persist.rehydrate()
  const screen = await renderApp()
  await expect.element(screen.getByRole('heading', { level: 1 })).toBeVisible()
  vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(failWrite)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)

  useGoalStore.getState().addGoal({ deadline: '2099-01', icon: 'gift', saved: 0, target: 100, title: 'Подарок' })

  await expect.element(screen.getByRole('alert')).toMatchTextContent('Не удалось сохранить данные')
  expect(localStorage.getItem('tilla-goals') ?? '').not.toContain('Подарок')

  screen.getByRole('button', { name: 'Повторить' }).element().focus()
  await userEvent.keyboard('{Enter}')

  await expect.element(screen.getByText('Не удалось сохранить данные')).not.toBeInTheDocument()
  expect(localStorage.getItem('tilla-goals')).toContain('Подарок')
  // Кнопка исчезла вместе с предупреждением: фокус переходит на заголовок экрана, а не на <body>.
  await expect.element(screen.getByRole('heading', { level: 1 })).toHaveFocus()
})

// В Telegram повторная запись ждёт ответа клиента до нескольких секунд: кнопка показывает ожидание. Второе нажатие
// за это время ничего не отправляет: запись уже идёт.
test('shows that retry is in progress and ignores a second press meanwhile', async () => {
  await useGoalStore.persist.rehydrate()
  const screen = await renderApp()
  await expect.element(screen.getByRole('heading', { level: 1 })).toBeVisible()
  // Клиент отклоняет запись цели, а на повтор отвечает не сразу.
  const write = deferred()
  const setItem = vi
    .spyOn(keyValueStorage, 'setItem')
    .mockRejectedValueOnce(new Error('Client error'))
    .mockReturnValueOnce(write.promise)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  useGoalStore.getState().addGoal({ deadline: '2099-01', icon: 'gift', saved: 0, target: 100, title: 'Подарок' })
  await expect.element(screen.getByRole('alert')).toMatchTextContent('Не удалось сохранить данные')

  screen.getByRole('button', { name: 'Повторить' }).element().focus()
  await userEvent.keyboard('{Enter}')

  await expect.element(screen.getByRole('status', { name: 'Загрузка' })).toBeVisible()

  await userEvent.keyboard('{Enter}')
  await nextFrames()

  expect(setItem.mock.calls).toHaveLength(2)

  write.resolve()

  await expect.element(screen.getByText('Не удалось сохранить данные')).not.toBeInTheDocument()
})
