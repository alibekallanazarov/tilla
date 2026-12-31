import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import '~/app/styles'

import { Providers } from '~/app/composition'
import { router } from '~/app/router'

import { useDebtStore } from '~/entities/debt'
import { useGoalStore } from '~/entities/goal'
import { useProgressStore } from '~/entities/progress'
import { useTransactionStore } from '~/entities/transaction'

import { initI18n, useLanguageStore, useThemeStore } from '~/shared/config'
import {
  followSystemColorScheme,
  getTelegramLanguageCode,
  initTelegram,
  isLowPerformanceDevice,
  markAppReady,
  mountViewport,
  setTelegramTheme,
} from '~/shared/lib/telegram'

import { OnRendered } from './OnRendered'

// Простой текст без i18n и React: сломаться могло и то, и другое.
const ERROR_TEXT = 'Ilovani ochib boʻlmadi. Qayta urinib koʻring. / Не удалось открыть приложение. Попробуйте ещё раз.'

const PERSISTED_STORES = [
  useDebtStore,
  useGoalStore,
  useLanguageStore,
  useProgressStore,
  useThemeStore,
  useTransactionStore,
] as const

const rootElement = document.getElementById('root')

// Если чанк экрана не загрузился, роутер один раз перезагружает страницу: после публикации новой сборки прежних
// чанков нет. Без сети вместо приложения осталась бы страница ошибки браузера. Сбой загрузки роутер узнаёт по началу
// текста ошибки (isModuleNotFoundError): с другим началом он сразу показывает экран ошибки с повтором.
globalThis.addEventListener('vite:preloadError', ({ payload }) => {
  if (!navigator.onLine) {
    payload.message = `Offline: ${payload.message}`
  }
})

async function bootstrap(root: HTMLElement) {
  // 1. Сначала Telegram SDK: от него зависят хранилище и тема.
  const isTelegram = initTelegram()

  if (!isTelegram) {
    followSystemColorScheme()
  }

  // Рекомендация Telegram: на слабых Android-устройствах анимаций меньше; HeroUI учитывает этот атрибут.
  if (isTelegram && isLowPerformanceDevice()) {
    document.documentElement.dataset.reduceMotion = 'true'
  }

  // 2. Данные пользователя восстанавливаются до первого рендера, чтобы не мелькали пустые экраны. Данные
  // вьюпорта ожидаются параллельно: ожидание ответа клиента ограничено 3 секундами и у хранилища, и у вьюпорта
  // (у вьюпорта — каждого запроса, см. mountViewport), и по очереди молчащий клиент задержал бы запуск вдвое.
  // Параллельно загружается чанк первого экрана (autoCodeSplitting): иначе ready() скрыл бы заглушку Telegram
  // раньше, чем экран появится.
  await Promise.all([mountViewport(), router.load(), ...PERSISTED_STORES.map((store) => store.persist.rehydrate())])

  // 3. Язык: сохранённый выбор или language_code из Telegram. Тема внутри Telegram: выбор пользователя
  // применяется до первой отрисовки, чтобы при запуске не мелькала другая палитра, и следует за его сменой.
  initI18n(getTelegramLanguageCode())

  if (isTelegram) {
    const applyTheme = () => {
      setTelegramTheme(useThemeStore.getState().theme)
    }

    applyTheme()
    useThemeStore.subscribe(applyTheme)
  }

  // render() только ставит отрисовку в очередь: запуск ждёт эффекта после первой отрисовки, чтобы ready() ниже
  // вызывался, когда экран уже в DOM. Ошибка, которую не поймала граница ошибок, убирает экран: на его месте
  // показывается текст ошибки, а запуск, если он ещё идёт, завершается ошибкой, как при сбое до рендера.
  // Свой обработчик заменяет обработчик React по умолчанию, поэтому повторяет его: reportError, а в разработке
  // ещё предупреждение о компоненте с ошибкой (здесь — стек компонентов из errorInfo).
  await new Promise<void>((resolve, reject) => {
    createRoot(root, {
      onUncaughtError: (error, { componentStack }) => {
        showError(root)
        reject(new Error('React could not render the app', { cause: error }))
        reportError(error)

        if (import.meta.env.DEV) {
          console.warn('The app was removed after an uncaught error in:%s', componentStack)
        }
      },
    }).render(
      <StrictMode>
        <Providers />
        <OnRendered onRendered={resolve} />
      </StrictMode>,
    )
  })
}

// Текст ошибки вместо экрана: при сбое запуска и когда React убрал экран из-за непойманной ошибки.
// Роль ставится раньше текста: иначе скринридер мог бы не озвучить его появление (WCAG 4.1.3).
function showError(root: HTMLElement) {
  root.setAttribute('role', 'alert')
  root.className = 'px-6 py-8 text-center'
  root.textContent = ERROR_TEXT
}

if (rootElement) {
  try {
    await bootstrap(rootElement)
  } catch (error) {
    if (import.meta.env.DEV) {
      console.error(error)
    }

    showError(rootElement)
  }

  // Заглушка загрузки Telegram скрывается, когда интерфейс отрисован. ready() вызывается и после ошибки:
  // без ready() Telegram скрывает заглушку только после полной загрузки страницы, и текст ошибки появился бы позже.
  markAppReady()
}
