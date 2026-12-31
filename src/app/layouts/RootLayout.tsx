import { useEffect, useRef, useState, useSyncExternalStore, type PropsWithChildren } from 'react'

import { Alert, Button, I18nProvider, Spinner, Toast, toastQueue } from '@heroui/react'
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
// Нижний отступ вложенного экрана — только безопасная область устройства, экрана вкладки — ещё и панель вкладок.
const NESTED_SCREEN_CLASS_NAME = 'pb-[calc(var(--safe-bottom)+1rem)]'
const TAB_SCREEN_CLASS_NAME = 'pb-[calc(var(--tab-bar-height)+var(--safe-bottom)+1.5rem)]'
// Пока виден тост, низ экрана освобождается под него: тост закрывал бы последний элемент (кнопку «Удалить цель»),
// и нажать его было бы нельзя до исчезновения тоста. Отступ тоста от края (--toast-bottom), место под него
// (--toast-space) и прокрутка к фокусу с тем же запасом (scroll-padding-bottom) — в src/app/styles/index.css.
const TOAST_SCREEN_CLASS_NAME = 'pb-[calc(var(--toast-bottom)+var(--toast-space))]'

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

  // Страница ошибки заменяет RootLayout целиком, и смены экрана он не видит ни при её появлении, ни после неё
  // (он монтируется заново): фокус с исчезнувшей ссылки или кнопки оба раза переносится здесь.
  useEffect(() => {
    focusScreenHeading()

    return focusScreenHeading
  }, [])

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
  const isPending = useMatches({ select: (matches) => matches.at(-1)?.status === 'pending' })
  // Путь экрана, который отрисован; null, пока вместо него индикатор загрузки. После индикатора любой экран
  // отрисован заново, а фокус уже на <body>: и тот, с которого уходили (кнопка «Назад» во время загрузки, путь
  // прежний), и первый после «Повторить» на странице ошибки (с индикатора RootLayout тогда начинает).
  const screenPath = isPending ? null : pathname
  const shownPath = useRef(screenPath)
  useEffect(() => {
    if (shownPath.current === screenPath) {
      return
    }

    shownPath.current = screenPath

    if (screenPath !== null && document.activeElement === document.body) {
      const screen = mainRef.current
      const target = screen?.querySelector<HTMLElement>('[data-autofocus]') ?? screen?.querySelector('h1')
      target?.focus({ preventScroll: true })
    }
  }, [screenPath])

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
  const paddingClassName = isTabRoute ? TAB_SCREEN_CLASS_NAME : NESTED_SCREEN_CLASS_NAME

  const storageFailure = useSyncExternalStore(subscribeToStorageFailure, getStorageFailure)
  // Предупреждение исчезает вместе с кнопкой «Повторить», на которой стоял фокус.
  useEffect(() => (storageFailure ? focusScreenHeading : undefined), [storageFailure])
  // В Telegram повторная запись ждёт ответа клиента до нескольких секунд: кнопка показывает ожидание, иначе
  // до ответа экран не менялся бы, и нажатие выглядело бы несработавшим.
  const [isRetrying, setIsRetrying] = useState(false)

  return (
    <RootShell>
      {/* key по пути заново проигрывает анимацию появления; она есть только у вложенных экранов,
          корневые экраны вкладок переключаются на месте. */}
      <main
        className={classNames(
          SCREEN_CLASS_NAME,
          hasToasts ? TOAST_SCREEN_CLASS_NAME : paddingClassName,
          !isTabRoute && 'motion-safe:animate-screen-in',
        )}
        key={pathname}
        ref={mainRef}
      >
        {/* Данные не прочитались (приложение работает с пустым состоянием и ничего не сохраняет) или изменения
            не записались (пропадут после закрытия): пользователь должен об этом знать. Повтор чтения —
            перезапуск, повтор записи — та же запись ещё раз. При сбое чтения одного стора мог не записаться
            и другой: его запись повторяется до перезапуска, а перезапуск ждёт её исхода. Пока она не прошла,
            перезапуска нет: изменения остались бы только в памяти и пропали бы. Предупреждение тогда говорит
            о записи, поэтому сбой чтения проверяется после повтора, а не по тексту на момент нажатия. */}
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
                isPending={isRetrying}
                onPress={() => {
                  setIsRetrying(true)
                  void retryFailedWrites()
                    .then((isSaved) => {
                      if (isSaved && getStorageFailure() === 'read') {
                        globalThis.location.reload()
                      }
                    })
                    .finally(() => {
                      setIsRetrying(false)
                    })
                }}
                size="lg"
                variant="tertiary"
              >
                {/* Индикатор и состояние ожидания — как в документации HeroUI (button, «Loading»); подпись своя:
                    встроенная у Spinner английская. */}
                {({ isPending: isButtonPending }) => (
                  <>
                    {isButtonPending ? <Spinner aria-label={t('common.loading')} color="current" size="sm" /> : null}
                    {t('errors.retry')}
                  </>
                )}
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
          индикатор, заголовок, действие; описания, индикатора загрузки и своей иконки у тостов приложения нет.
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
