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

// Тема внутри Telegram: палитра приложения ('app') или цвета клиента ('telegram').
export const THEMES = ['app', 'telegram'] as const
export type Theme = (typeof THEMES)[number]

// Сколько запуск ждёт ответа клиента на запрос данных вьюпорта, как и чтения хранилища (storage.ts).
// viewport.mount() передаёт timeout каждому из последовательных запросов (безопасные области, на мобильных ещё
// размеры): молчащий клиент прерывает ожидание через 3 секунды, а медленный, но отвечающий может задержать дольше.
const VIEWPORT_TIMEOUT_MS = 3000

let isTelegram: boolean | undefined
// Выбор пользователя известен после чтения сторов: до него цвета клиента (шапка, фон) не меняются,
// иначе у выбравших тему Telegram шапка сменила бы цвет дважды за запуск.
let theme: Theme | undefined

// Вне Telegram тема следует настройке ОС, в том числе при её смене на лету.
export function followSystemColorScheme(): void {
  const query = window.matchMedia('(prefers-color-scheme: dark)')
  applyColorScheme(query.matches)

  query.addEventListener('change', (event) => {
    applyColorScheme(event.matches)
  })
}

// Имя пользователя Telegram для приветствия. Только для показа: данные не проверены.
// Имя без букв (точка, эмодзи) не годится для обращения: тогда приветствие обходится без имени.
export function getTelegramFirstName(): string | undefined {
  if (!isTelegramEnv()) {
    return undefined
  }

  const name = retrieveLaunchParams().tgWebAppData?.user?.first_name.trim()

  return name && /\p{L}/u.test(name) ? name : undefined
}

// Языковой тег IETF пользователя Telegram, например "ru" или "uz". Только для показа: данные не проверены.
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

  // Параметры запуска есть, а клиента рядом нет (адрес мини-приложения открыли в обычной вкладке): init() бросает
  // ошибку, и приложение работает в режиме браузера, как без параметров.
  try {
    init()
  } catch (error) {
    if (import.meta.env.DEV) {
      console.error(error)
    }

    isTelegram = false

    return false
  }

  themeParams.mount.ifAvailable()
  themeParams.bindCssVars.ifAvailable()
  miniApp.mount.ifAvailable()
  backButton.mount.ifAvailable()
  mainButton.mount.ifAvailable()
  // После перезагрузки страницы mount берёт состояние кнопок из sessionStorage: «Назад» и Main прежнего экрана
  // остались бы видимыми без обработчиков, а приложение снова начинает с главного экрана. Экраны сами
  // показывают свои кнопки; при обычном запуске кнопки уже скрыты, и SDK ничего не отправляет клиенту.
  backButton.hide.ifAvailable()
  mainButton.setParams.ifAvailable({ isVisible: false })
  settingsButton.mount.ifAvailable()
  // Клиент для Android при перезагрузке страницы сам убирает пункт «Настройки», а SDK считает его показанным
  // и повторный show() клиенту не отправил бы.
  settingsButton.hide.ifAvailable()
  swipeBehavior.mount.ifAvailable()
  // Чтобы приложение не закрылось от случайного вертикального свайпа при прокрутке длинных списков.
  swipeBehavior.disableVertical.ifAvailable()

  // Одна синхронизация на всё состояние темы: цвет шапки зависит и от выбора, и от светлой или тёмной темы.
  // Подписка на всю тему, а не на isDark: без фона isDark уже true, и тёмный фон, пришедший после старта,
  // не изменил бы его, подписчик не сработал бы. Синхронизация откладывается до конца рассылки: SDK сообщает о новой
  // теме (state) раньше, чем обновляет отдельные цвета и isDark, и сразу здесь прочитались бы прежние.
  syncTheme()
  themeParams.state.sub(() => {
    queueMicrotask(syncTheme)
  })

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

// Применяет выбор темы; app-слой вызывает её после чтения сторов (до первой отрисовки) и при смене выбора.
// Вне Telegram выбирать не из чего: там палитра приложения.
export function setTelegramTheme(next: Theme): void {
  theme = next

  if (isTelegramEnv()) {
    syncTheme()
  }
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

// Цвет палитры приложения (переменная CSS) в виде #RRGGBB: клиент Telegram принимает только его или ключ темы,
// а палитра задана в oklch. Холст переводит любой цвет CSS в sRGB. Цвет, который WebView не разобрал,
// оставляет пиксель прозрачным: тогда цвета клиента не меняются.
function readAppColor(variable: string): `#${string}` | undefined {
  const value = getComputedStyle(document.documentElement).getPropertyValue(variable).trim()
  const context = document.createElement('canvas').getContext('2d')

  if (!value || !context) {
    return undefined
  }

  context.fillStyle = 'transparent'
  context.fillStyle = value
  context.fillRect(0, 0, 1, 1)
  const [red = 0, green = 0, blue = 0, alpha = 0] = context.getImageData(0, 0, 1, 1).data

  if (alpha === 0) {
    return undefined
  }

  return `#${[red, green, blue].map((channel) => channel.toString(16).padStart(2, '0')).join('')}`
}

// Применяет тему клиента и выбор пользователя; тема может прийти и после запуска, поэтому вызывается
// при каждом её изменении.
// Светлая или тёмная тема: HeroUI выбирает токены по `data-theme` на <html>, нативные элементы следуют за ними
// через `color-scheme`. Решает тема клиента; без цвета фона `isDark` возвращает true, поэтому тема
// учитывается, только когда у неё есть фон.
// Тема Telegram (`data-telegram`, app/styles/index.css) включается по выбору и только когда пришли цвета,
// у которых в CSS нет запасного значения: без любого из них фон или кнопки стали бы прозрачными.
// Кнопка Main — в цвет акцента выбранной темы.
// Шапка, фон и нижняя панель клиента — в цвет фона экрана: вторичный цвет фона темы Telegram или фон
// палитры приложения. Цвет шапки в #RRGGBB клиент принимает с Mini Apps 6.9 (проверка supports('rgb')
// по документации SDK); раньше шапка получает ближайший к фону палитры ключ темы, secondary_bg_color.
function syncTheme(): void {
  if (themeParams.bgColor()) {
    applyColorScheme(themeParams.isDark())
  }

  if (theme === undefined) {
    return
  }

  const colors = [
    themeParams.bgColor,
    themeParams.buttonColor,
    themeParams.buttonTextColor,
    themeParams.hintColor,
    themeParams.linkColor,
    themeParams.secondaryBgColor,
    themeParams.textColor,
  ]
  const isTelegramTheme =
    theme === 'telegram' && themeParams.isCssVarsBound() && colors.every((color) => color() !== undefined)

  document.documentElement.toggleAttribute('data-telegram', isTelegramTheme)

  // Цвета палитры читаются после смены атрибутов: getComputedStyle возвращает уже новые.
  // Кнопка Main — в цвет акцента, как главное действие вне Telegram (PrimaryAction): без своего цвета клиент
  // красит её в button_color своей темы, и в палитре приложения она была бы чужого цвета. В теме Telegram
  // акцент и есть button_color.
  const buttonColor = isTelegramTheme ? themeParams.buttonColor() : readAppColor('--accent')
  const buttonTextColor = isTelegramTheme ? themeParams.buttonTextColor() : readAppColor('--accent-foreground')

  if (buttonColor && buttonTextColor) {
    mainButton.setParams.ifAvailable({ bgColor: buttonColor, textColor: buttonTextColor })
  }

  const background = isTelegramTheme ? themeParams.secondaryBgColor() : readAppColor('--background')

  if (!background) {
    return
  }

  const isRgbHeader = !isTelegramTheme && miniApp.setHeaderColor.supports('rgb')

  miniApp.setHeaderColor.ifAvailable(isRgbHeader ? background : 'secondary_bg_color')
  miniApp.setBgColor.ifAvailable(background)
  miniApp.setBottomBarColor.ifAvailable(background)
}
