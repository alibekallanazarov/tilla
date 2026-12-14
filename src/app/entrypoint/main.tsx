import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import '~/app/styles'

import { Providers } from '~/app/composition'
import { router } from '~/app/router'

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

// Простой текст без i18n и React: сломаться при запуске могло и то, и другое.
const STARTUP_ERROR_TEXT =
  'Ilovani ochib boʻlmadi. Qayta urinib koʻring. / Не удалось открыть приложение. Попробуйте ещё раз.'

const PERSISTED_STORES = [useGoalStore, useLanguageStore, useProgressStore, useThemeStore, useTransactionStore] as const

const rootElement = document.getElementById('root')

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
  // вьюпорта ожидаются параллельно: каждое ожидание ограничено 3 секундами, и по очереди молчащий клиент
  // задержал бы запуск вдвое. Параллельно загружается чанк первого экрана (autoCodeSplitting): иначе ready()
  // скрыл бы заглушку Telegram раньше, чем экран появится.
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
  // вызывался, когда экран уже в DOM. Ошибка, которую не поймала граница ошибок, убирает экран: тогда
  // запуск завершается ошибкой, как при сбое до рендера. reportError — то, что React по умолчанию делает
  // в production (в разработке он ещё выводит предупреждение с именем компонента): ошибки после запуска
  // сообщаются как прежде.
  await new Promise<void>((resolve, reject) => {
    const onUncaughtError = (error: unknown) => {
      reject(new Error('React could not render the app', { cause: error }))
      reportError(error)
    }

    createRoot(root, { onUncaughtError }).render(
      <StrictMode>
        <Providers />
        <OnRendered onRendered={resolve} />
      </StrictMode>,
    )
  })
}

if (rootElement) {
  try {
    await bootstrap(rootElement)
  } catch (error) {
    if (import.meta.env.DEV) {
      console.error(error)
    }

    rootElement.className = 'px-6 py-8 text-center'
    rootElement.textContent = STARTUP_ERROR_TEXT
  }

  // Заглушка загрузки Telegram скрывается, когда интерфейс отрисован. ready() вызывается и после ошибки:
  // без ready() Telegram оставляет заглушку на экране.
  markAppReady()
}
