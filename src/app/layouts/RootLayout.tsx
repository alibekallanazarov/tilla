import { useEffect, useRef, useSyncExternalStore, type PropsWithChildren } from 'react'

import { Alert, Button, I18nProvider, Toast, toastQueue } from '@heroui/react'
import { Outlet, useMatches, useNavigate, useRouter } from '@tanstack/react-router'
import { TanStackRouterDevtools } from '@tanstack/react-router-devtools'
import { useTranslation } from 'react-i18next'

import { ErrorPage } from '~/pages/error'

import { TabBar } from '~/widgets/tab-bar'

import { LOCALE_TAGS, toLocale } from '~/shared/config'
import { classNames } from '~/shared/lib/class-names'
import { useGoBack } from '~/shared/lib/router'
import { getStorageFailure, retryFailedWrites, subscribeToStorageFailure } from '~/shared/lib/store'
import { useBackButton, useSettingsButton } from '~/shared/lib/telegram'
import { focusScreenHeading } from '~/shared/ui/screen-header'

// Контейнер экрана; ту же ширину держат вкладки в src/widgets/tab-bar.
const SCREEN_CLASS_NAME = 'mx-auto max-w-xl px-4 pt-[calc(var(--safe-top)+1rem)]'
// Нижний отступ вложенного экрана: только безопасная область устройства.
const NESTED_SCREEN_CLASS_NAME = 'pb-[calc(var(--safe-bottom)+1rem)]'
// Пока виден тост, низ экрана освобождается под него: тост закрывал бы последний элемент (кнопку «Удалить цель»),
// и нажать его было бы нельзя до исчезновения тоста. 8rem — самый высокий тост (goals.deleted: две строки текста
// и кнопка, 116px на 320–375px) и зазор; отступы тоста от края — в src/app/styles/index.css (.toast-region--bottom).
const SCREEN_PADDING_CLASS_NAME = {
  nested: { default: NESTED_SCREEN_CLASS_NAME, withToast: 'pb-[calc(var(--safe-bottom)+9rem)]' },
  tab: {
    default: 'pb-[calc(var(--tab-bar-height)+var(--safe-bottom)+1.5rem)]',
    withToast: 'pb-[calc(var(--tab-bar-height)+var(--safe-bottom)+8.5rem)]',
  },
} as const

// Очередь функции toast — ToastQueue HeroUI (документация: toast, «ToastQueue»): subscribe из документации,
// visibleToasts из её типов. Оба передают вызов очереди React Aria из toast.getQueue(), по которой видимые тосты
// считает Toast.Provider, поэтому счёт совпадает. Сама toast.getQueue() не используется: она отдаёт очередь
// React Aria, экспортированную как UNSTABLE_ToastQueue.
const subscribeToToasts = (onChange: () => void): (() => void) => toastQueue.subscribe(onChange)
const hasVisibleToasts = (): boolean => toastQueue.visibleToasts.length > 0

// errorComponent корневого маршрута отрисовывается вместо RootLayout целиком, поэтому страница ошибки обёрнута
// в ту же обёртку и тот же контейнер экрана: она выглядит так же, как страница 404 внутри RootLayout.
export function RootErrorLayout() {
  // Панели вкладок на странице ошибки нет: уйти с неё позволяют кнопка «Назад» Telegram и ссылка на главный экран.
  const goBack = useGoBack('/')
  useBackButton(goBack)

  // RootLayout после неё монтируется заново и смены экрана не видит: фокус с исчезнувшей кнопки переносится здесь.
  useEffect(() => focusScreenHeading, [])

  return (
    <RootShell>
      <main className={classNames(SCREEN_CLASS_NAME, NESTED_SCREEN_CLASS_NAME)}>
        <ErrorPage />
      </main>
    </RootShell>
  )
}

export function RootLayout() {
  const { t } = useTranslation()

  // Путь отрисованного экрана. Не useLocation: location меняется раньше, чем готов следующий экран,
  // и покидаемый экран смонтировался бы заново (повторились бы его эффекты, кнопка Main и анимация появления).
  const pathname = useMatches({ select: (matches) => matches.at(-1)?.pathname })
  const isTabRoute = useMatches({ select: (matches) => matches.at(-1)?.staticData.isTab ?? false })

  const goBack = useGoBack('/')
  useBackButton(isTabRoute ? null : goBack)

  // Тост с отменой относится к экрану, на котором появился. На открытом после него вложенном экране он
  // 10 секунд перекрывал бы низ формы вместе с главным действием, поэтому там тосты закрываются. Исключение —
  // вложенный список с keepsToasts: на него возвращаются после удаления, и тост с отменой нужен там.
  const keepsToasts = useMatches({ select: (matches) => matches.at(-1)?.staticData.keepsToasts ?? false })
  useEffect(() => {
    if (!isTabRoute && !keepsToasts) {
      toastQueue.clear()
    }
  }, [isTabRoute, keepsToasts, pathname])

  // Фокус был на элементе прошлого экрана (ссылка, кнопка «Сохранить») и вместе с ним упал на <body>
  // (WCAG 2.4.3): он переходит на поле, которое экран фокусирует при открытии ([data-autofocus]), иначе
  // на заголовок, и скринридер назовёт экран. Уцелевший фокус (вкладка в панели) не меняется.
  // Поле фокусируется здесь, а не через его autoFocus: при виртуальном нажатии (скринридер) React Aria
  // ставит такой фокус позже (focusSafely) и отменяет его, если фокус уже сдвинули сюда, на заголовок.
  // Пока чанк экрана грузится дольше defaultPendingMs, путь уже новый, но в main только RoutePending без h1:
  // фокус ждёт, пока экран отрисуется.
  const mainRef = useRef<HTMLElement>(null)
  const shownPathname = useRef(pathname)
  const isPending = useMatches({ select: (matches) => matches.at(-1)?.status === 'pending' })
  useEffect(() => {
    if (isPending || shownPathname.current === pathname) {
      return
    }

    shownPathname.current = pathname

    if (document.activeElement === document.body) {
      const screen = mainRef.current
      const target = screen?.querySelector<HTMLElement>('[data-autofocus]') ?? screen?.querySelector('h1')
      target?.focus({ preventScroll: true })
    }
  }, [isPending, pathname])

  const navigate = useNavigate()
  const hasSettingsButton = useSettingsButton(() => {
    void navigate({ to: '/settings' })
  })

  // Нативный пункт «Настройки» переходит через navigate, а не Link, и предзагрузка по намерению его не касается:
  // экран настроек загружается заранее, чтобы пункт открывал его без ожидания чанка.
  const router = useRouter()
  useEffect(() => {
    if (hasSettingsButton) {
      void router.preloadRoute({ to: '/settings' })
    }
  }, [hasSettingsButton, router])

  const hasToasts = useSyncExternalStore(subscribeToToasts, hasVisibleToasts)
  const padding = SCREEN_PADDING_CLASS_NAME[isTabRoute ? 'tab' : 'nested']

  const storageFailure = useSyncExternalStore(subscribeToStorageFailure, getStorageFailure)
  // Предупреждение исчезает вместе с кнопкой «Повторить», на которой стоял фокус.
  useEffect(() => (storageFailure ? focusScreenHeading : undefined), [storageFailure])

  return (
    <RootShell>
      {/* key по пути заново проигрывает анимацию появления; она есть только у вложенных экранов,
          корневые экраны вкладок переключаются на месте. */}
      <main
        // Нижний отступ: панель вкладок на корневых экранах вкладок, на вложенных — только безопасная область;
        // пока виден тост — и место под него.
        className={classNames(
          SCREEN_CLASS_NAME,
          hasToasts ? padding.withToast : padding.default,
          !isTabRoute && 'motion-safe:animate-screen-in',
        )}
        key={pathname}
        ref={mainRef}
      >
        {/* Данные не прочитались (приложение работает с пустым состоянием и ничего не сохраняет) или изменения
            не записались (пропадут после закрытия): пользователь должен об этом знать. Повтор чтения —
            перезапуск, повтор записи — та же запись ещё раз. */}
        {storageFailure && (
          <Alert className="mb-3" status="warning">
            <Alert.Indicator />
            <Alert.Content>
              {/* У Alert HeroUI нет роли: без role="alert" появившееся предупреждение не озвучивается
                  (WCAG 4.1.3). Роль только у текста, кнопка вне её, как в EmptyState. Раскладка повторяет
                  Alert.Content: иначе описание (span) встало бы в строку со своей высотой. */}
              <div className="flex flex-col items-start" role="alert">
                <Alert.Title>{t(`errors.${storageFailure}FailedTitle`)}</Alert.Title>
                <Alert.Description>{t(`errors.${storageFailure}FailedText`)}</Alert.Description>
              </div>
              <Button
                className="mt-2 self-start"
                onPress={() => {
                  if (storageFailure === 'read') {
                    globalThis.location.reload()
                  } else {
                    retryFailedWrites()
                  }
                }}
                size="lg"
                variant="tertiary"
              >
                {t('errors.retry')}
              </Button>
            </Alert.Content>
          </Alert>
        )}
        <Outlet />
      </main>
      {isTabRoute && <TabBar />}
    </RootShell>
  )
}

// Общая обёртка всех страниц корня: и обычных (в том числе страницы 404), и страницы ошибки.
// Задаёт локаль React Aria: компоненты HeroUI форматируют и озвучивают числа на языке интерфейса.
function RootShell({ children }: Readonly<PropsWithChildren>) {
  const { i18n, t } = useTranslation()

  return (
    <I18nProvider locale={LOCALE_TAGS[toLocale(i18n.resolvedLanguage)]}>
      {children}
      {/* Подписи области тостов и кнопки закрытия заданы сами: их перевод берётся из React Aria, а узбекского
          у него нет, скринридер прочитал бы «1 notification.» и «Close». Для кнопки нужна своя разметка тоста
          (документация Toast, «Custom Toast»); из разметки по умолчанию повторены используемые части:
          индикатор, заголовок, описание, действие; индикатора загрузки и своей иконки нет.
          Кнопка исчезает вместе с тостом. Фокус с клавиатуры HeroUI переводит на ближайший оставшийся тост
          (в layout-эффекте уходящего), а фокус после касания или клика, как и фокус в последнем тосте, снимает:
          его подхватывает focusScreenHeading. При prefers-reduced-motion тост уходит без анимации и без этого
          эффекта: фокус возвращает React Aria на элемент, где он был до тоста, а на <body> он падает, только если
          того элемента уже нет. */}
      <Toast.Provider aria-label={t('common.notifications')} placement="bottom">
        {({ toast: item }) => (
          <Toast toast={item} variant={item.content.variant}>
            <Toast.Indicator variant={item.content.variant} />
            <Toast.Content>
              <Toast.Title>{item.content.title}</Toast.Title>
              {item.content.description ? <Toast.Description>{item.content.description}</Toast.Description> : null}
            </Toast.Content>
            {item.content.actionProps ? (
              <Toast.ActionButton
                {...item.content.actionProps}
                onPress={(event) => {
                  item.content.actionProps?.onPress?.(event)
                  focusScreenHeading()
                }}
              />
            ) : null}
            <Toast.CloseButton aria-label={t('common.close')} onPress={focusScreenHeading} />
          </Toast>
        )}
      </Toast.Provider>
      {/* Кнопка инструментов сверху: внизу её перекрывала бы панель вкладок. В production-сборку не попадает. */}
      <TanStackRouterDevtools position="top-right" />
    </I18nProvider>
  )
}
