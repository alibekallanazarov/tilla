import {
  backButton,
  init,
  isTMA,
  mainButton,
  miniApp,
  retrieveAndroidDeviceData,
  retrieveLaunchParams,
  settingsButton,
  swipeBehavior,
  themeParams,
  viewport,
} from '@tma.js/sdk-react'

// Сколько запуск ждёт данных вьюпорта от клиента, как и чтения хранилища (storage.ts).
const VIEWPORT_TIMEOUT_MS = 3000

let isTelegram: boolean | undefined

// Вне Telegram тема следует настройке ОС, в том числе при её смене на лету.
export function followSystemColorScheme(): void {
  const query = window.matchMedia('(prefers-color-scheme: dark)')
  applyColorScheme(query.matches)
  query.addEventListener('change', (event) => {
    applyColorScheme(event.matches)
  })
}

// Имя пользователя Telegram для приветствия. Только для показа: данные не проверены.
export function getTelegramFirstName(): string | undefined {
  if (!isTelegramEnv()) {
    return undefined
  }

  return retrieveLaunchParams().tgWebAppData?.user?.first_name
}

// Языковой тег IETF пользователя Telegram, например "uz" или "ru". Только для показа: данные не проверены.
export function getTelegramLanguageCode(): string | undefined {
  if (!isTelegramEnv()) {
    return undefined
  }

  return retrieveLaunchParams().tgWebAppData?.user?.language_code
}

// Инициализирует @tma.js/sdk и монтирует компоненты, которые нужны приложению; вьюпорт — mountViewport.
// Порядок как в документации SDK: init → mount → привязка CSS-переменных.
// Вне Telegram (обычный браузер, тесты) возвращает false.
export function initTelegram(): boolean {
  if (!isTelegramEnv()) {
    return false
  }

  init()
  themeParams.mount.ifAvailable()
  themeParams.bindCssVars.ifAvailable()
  syncThemeTokens()
  themeParams.state.sub(syncThemeTokens)
  miniApp.mount.ifAvailable()
  backButton.mount.ifAvailable()
  mainButton.mount.ifAvailable()
  // После перезагрузки страницы mount берёт состояние кнопок из sessionStorage: «Назад» и Main прежнего экрана
  // остались бы видимыми без обработчиков, а приложение снова начинает с главного экрана. Экраны сами
  // показывают свои кнопки; при обычном запуске кнопки уже скрыты, и SDK ничего не отправляет клиенту.
  backButton.hide.ifAvailable()
  mainButton.setParams.ifAvailable({ isVisible: false })
  settingsButton.mount.ifAvailable()
  swipeBehavior.mount.ifAvailable()
  // Чтобы приложение не закрылось от случайного вертикального свайпа при прокрутке длинных списков.
  swipeBehavior.disableVertical.ifAvailable()

  syncAppColors()
  themeParams.secondaryBgColor.sub(syncAppColors)
  syncColorScheme()
  // Подписка на фон, а не на isDark: без фона isDark уже true, и тёмный фон, пришедший после старта,
  // не изменил бы его, подписчик не сработал бы.
  themeParams.bgColor.sub(syncColorScheme)

  return true
}

// Рекомендации Telegram: на Android-устройствах с классом производительности LOW анимаций меньше.
export function isLowPerformanceDevice(): boolean {
  return retrieveAndroidDeviceData().performanceClass === 'LOW'
}

// true, если приложение запущено внутри клиента Telegram (есть параметры запуска).
export function isTelegramEnv(): boolean {
  isTelegram ??= detectTelegram()

  return isTelegram
}

// Скрывает заглушку загрузки Telegram; вызывается, когда первый экран отрисован.
export function markAppReady(): void {
  if (isTelegramEnv()) {
    miniApp.ready.ifAvailable()
  }
}

// Запрашивает данные вьюпорта у клиента и привязывает их к CSS-переменным; вызывается после initTelegram.
// Отдельно от него: запуск (app/entrypoint/main.tsx) ждёт ответа вьюпорта вместе с чтением хранилища,
// а не перед ним. mount() может завершиться ошибкой (таймаут, сбой запроса): приложение всё равно должно
// отрисоваться, с запасными значениями в CSS вместо привязанных переменных. Без timeout SDK ждёт ответа
// клиента без ограничения, и запуск завис бы.
export async function mountViewport(): Promise<void> {
  if (!isTelegramEnv() || !viewport.mount.isAvailable()) {
    return
  }

  try {
    await viewport.mount({ timeout: VIEWPORT_TIMEOUT_MS })
    viewport.bindCssVars()
  } catch (error) {
    if (import.meta.env.DEV) {
      console.error(error)
    }
  }

  viewport.expand.ifAvailable()
}

// Ставит на <html> атрибут темы HeroUI: темой всего приложения управляет одно место.
function applyColorScheme(isDark: boolean): void {
  document.documentElement.dataset.theme = isDark ? 'dark' : 'light'
}

// isTMA ищет параметры запуска и в sessionStorage, а запрещённое хранилище бросает ошибку (SecurityError).
// Без параметров запуска работать с клиентом Telegram нельзя: приложение запускается в режиме браузера.
// Одного isTMA мало: при мосте TelegramWebviewProxy он отвечает true и без параметров запуска,
// и retrieveLaunchParams (имя и язык пользователя) бросил бы ошибку при запуске.
function detectTelegram(): boolean {
  try {
    return isTMA() && Boolean(retrieveLaunchParams())
  } catch {
    return false
  }
}

// Шапка, фон и нижняя панель берут вторичный цвет фона темы.
function syncAppColors(): void {
  miniApp.setHeaderColor.ifAvailable('secondary_bg_color')
  const color = themeParams.secondaryBgColor()

  if (color) {
    miniApp.setBgColor.ifAvailable(color)
    miniApp.setBottomBarColor.ifAvailable(color)
  }
}

// HeroUI выбирает светлые или тёмные токены по `data-theme` на <html>; нативные элементы следуют за ними
// через `color-scheme`. Внутри Telegram решает тема клиента. Без цвета фона `isDark` возвращает true,
// поэтому он учитывается, только когда у темы есть фон.
function syncColorScheme(): void {
  if (!themeParams.bgColor()) {
    return
  }

  applyColorScheme(themeParams.isDark())
}

// Переключает CSS-токены с палитры HeroUI на тему Telegram (`data-telegram`, app/styles/index.css), только когда
// пришли цвета, у которых в CSS нет запасного значения: без любого из них фон или кнопки стали бы прозрачными.
// Тема может прийти и после запуска, поэтому атрибут следует за ней.
function syncThemeTokens(): void {
  const colors = [
    themeParams.bgColor,
    themeParams.buttonColor,
    themeParams.buttonTextColor,
    themeParams.hintColor,
    themeParams.linkColor,
    themeParams.secondaryBgColor,
    themeParams.textColor,
  ]
  const isComplete = themeParams.isCssVarsBound() && colors.every((color) => color() !== undefined)

  document.documentElement.toggleAttribute('data-telegram', isComplete)
}
