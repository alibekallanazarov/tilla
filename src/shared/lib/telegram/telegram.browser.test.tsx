import { afterEach, beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'

import {
  confirmAction,
  getTelegramFirstName,
  getTelegramLanguageCode,
  haptic,
  initTelegram,
  isLowPerformanceDevice,
  keyValueStorage,
  markAppReady,
  mountViewport,
  openExternalLink,
  setTelegramTheme,
  StorageTimeoutError,
  useBackButton,
  useMainButton,
  useSettingsButton,
} from './index'

// Подмена SDK: в браузере теста нет клиента Telegram, который отвечает на его запросы.
const fake = vi.hoisted(() => {
  // Метод SDK с проверками доступности и поддержки опций (fn.ifAvailable(), fn.isAvailable(), fn.supports()).
  function sdkMethod<Args extends unknown[], Result>(implementation?: (...args: Args) => Result) {
    const method = vi.fn(implementation)

    return Object.assign(method, {
      ifAvailable: vi.fn((...args: Args) => method(...args)),
      isAvailable: vi.fn(() => true),
      supports: vi.fn<(option: string) => boolean>(() => true),
    })
  }

  const clickListeners = new Map<string, () => void>()

  function button(name: string) {
    return {
      hide: sdkMethod(),
      mount: sdkMethod(),
      onClick: vi.fn((listener: () => void) => {
        clickListeners.set(name, listener)

        return () => clickListeners.delete(name)
      }),
      setParams: sdkMethod(),
      show: sdkMethod(),
    }
  }

  // Цвет темы клиента: подписка на него не нужна, приложение подписано на всю тему (themeParams.state).
  function themeColor(value: string) {
    return vi.fn<() => string | undefined>(() => value)
  }

  const storage = new Map<string, string>()

  const sdk = {
    backButton: button('back'),
    deviceStorage: {
      deleteItem: vi.fn((key: string) => {
        storage.delete(key)

        return Promise.resolve()
      }),
      getItem: sdkMethod((key: string) => Promise.resolve(storage.get(key) ?? null)),
      setItem: vi.fn((key: string, value: string) => {
        storage.set(key, value)

        return Promise.resolve()
      }),
    },
    hapticFeedback: {
      impactOccurred: sdkMethod(),
      notificationOccurred: sdkMethod(),
      selectionChanged: sdkMethod(),
    },
    init: vi.fn(),
    isTMA: vi.fn(() => true),
    mainButton: button('main'),
    miniApp: {
      mount: sdkMethod(),
      ready: sdkMethod(),
      setBgColor: sdkMethod(),
      setBottomBarColor: sdkMethod(),
      setHeaderColor: sdkMethod(),
    },
    openLink: sdkMethod(),
    popup: { isOpened: vi.fn(() => false), show: sdkMethod((): Promise<string | undefined> => Promise.resolve('ok')) },
    retrieveAndroidDeviceData: () => ({ performanceClass: 'LOW' }),
    retrieveLaunchParams: vi.fn(() => ({ tgWebAppData: { user: { first_name: 'Aziz', language_code: 'uz' } } })),
    settingsButton: button('settings'),
    swipeBehavior: { disableVertical: sdkMethod(), mount: sdkMethod() },
    themeParams: {
      bgColor: themeColor('#17212b'),
      bindCssVars: sdkMethod(),
      buttonColor: themeColor('#5288c1'),
      buttonTextColor: themeColor('#ffffff'),
      hintColor: themeColor('#708499'),
      isCssVarsBound: vi.fn(() => true),
      isDark: vi.fn(() => true),
      linkColor: themeColor('#6ab3f3'),
      mount: sdkMethod(),
      secondaryBgColor: themeColor('#f2f2f7'),
      state: { sub: vi.fn<(listener: () => void) => void>() },
      textColor: themeColor('#f5f5f5'),
    },
    viewport: { bindCssVars: vi.fn(), expand: sdkMethod(), mount: sdkMethod(() => Promise.resolve()) },
  }

  return { clickListeners, sdk }
})

// Подмена покрывает только то, чем пользуется приложение, поэтому её тип приведён к типу модуля.
vi.mock(import('@tma.js/sdk-react'), () => fake.sdk as unknown as typeof import('@tma.js/sdk-react'))

const { clickListeners, sdk } = fake

interface MainButtonUserProps {
  hasShineEffect?: boolean
  onClick: () => void
  text?: null | string
}

function BackButtonUser({ onBack }: Readonly<{ onBack: (() => void) | null }>) {
  useBackButton(onBack)

  return null
}

function MainButtonUser({ hasShineEffect, onClick, text = 'Save' }: Readonly<MainButtonUserProps>) {
  const isNative = useMainButton(text === null ? null : { hasShineEffect, text }, onClick)

  return <p>{isNative ? 'Native button' : 'Own button'}</p>
}

function SettingsButtonUser({ onClick }: Readonly<{ onClick: () => void }>) {
  const isAvailable = useSettingsButton(onClick)

  return <p>{isAvailable ? 'Native settings' : 'Own settings'}</p>
}

// Акцент палитры приложения (`--accent` и `--accent-foreground` в src/app/styles/index.css) в #RRGGBB.
const APP_ACCENT = { background: '#f8d659', text: '#0f0b00' }

// Фон палитры приложения (`--background` в src/app/styles/index.css) в #RRGGBB: светлый и тёмный.
const APP_BACKGROUND = { dark: '#060605', light: '#f5f5f4' }

// Цвета, которые получил клиент: шапка, фон и нижняя панель.
function clientColors() {
  return {
    background: sdk.miniApp.setBgColor.ifAvailable.mock.lastCall?.[0],
    bottomBar: sdk.miniApp.setBottomBarColor.ifAvailable.mock.lastCall?.[0],
    header: sdk.miniApp.setHeaderColor.ifAvailable.mock.lastCall?.[0],
  }
}

// Цвета кнопки Main, которые получил клиент.
function mainButtonColors() {
  return sdk.mainButton.setParams.ifAvailable.mock.lastCall?.[0]
}

// Последний подписчик на тему клиента: так SDK сообщает о её смене после запуска.
async function onThemeChange(): Promise<void> {
  sdk.themeParams.state.sub.mock.lastCall?.[0]()
  // Приложение применяет тему в микрозадаче.
  await Promise.resolve()
}

describe('Telegram environment', () => {
  // Атрибуты <html> остаются от прежнего теста.
  beforeEach(() => {
    document.documentElement.removeAttribute('data-telegram')
  })

  test('keeps the app palette and paints the client in the app background', () => {
    initTelegram()
    setTelegramTheme('app')

    expect(document.documentElement).not.toHaveAttribute('data-telegram')
    expect(clientColors()).toEqual({
      background: APP_BACKGROUND.dark,
      bottomBar: APP_BACKGROUND.dark,
      header: APP_BACKGROUND.dark,
    })
  })

  // Без своего цвета клиент красит кнопку Main в цвет кнопок своей темы, а не в акцент приложения.
  test('paints the Main button in the accent of the chosen theme', () => {
    initTelegram()

    setTelegramTheme('app')

    expect(mainButtonColors()).toEqual({ bgColor: APP_ACCENT.background, textColor: APP_ACCENT.text })

    setTelegramTheme('telegram')

    expect(mainButtonColors()).toEqual({ bgColor: '#5288c1', textColor: '#ffffff' })
  })

  // Цвет шапки в #RRGGBB клиент принимает с Mini Apps 6.9; раньше он понимает только ключ темы и пропустил бы цвет.
  test('paints the header with the closest theme key when the client does not take RGB colors', () => {
    sdk.miniApp.setHeaderColor.supports.mockImplementation((option) => option !== 'rgb')

    initTelegram()
    setTelegramTheme('app')

    expect(clientColors()).toEqual({
      background: APP_BACKGROUND.dark,
      bottomBar: APP_BACKGROUND.dark,
      header: 'secondary_bg_color',
    })
  })

  test('switches to the Telegram colors when chosen and back', () => {
    initTelegram()

    setTelegramTheme('telegram')

    expect(document.documentElement).toHaveAttribute('data-telegram')
    expect(clientColors()).toEqual({ background: '#f2f2f7', bottomBar: '#f2f2f7', header: 'secondary_bg_color' })

    setTelegramTheme('app')

    expect(document.documentElement).not.toHaveAttribute('data-telegram')
    expect(clientColors().header).toBe(APP_BACKGROUND.dark)
  })

  // После перезагрузки SDK восстанавливает видимые кнопки прежнего экрана, а приложение начинает с главного.
  test('hides the native buttons restored after a reload', () => {
    initTelegram()

    expect(sdk.backButton.hide.ifAvailable).toHaveBeenCalledOnce()
    expect(sdk.settingsButton.hide.ifAvailable).toHaveBeenCalledOnce()
    expect(sdk.mainButton.setParams.ifAvailable).toHaveBeenCalledWith({ isVisible: false })
    // Скрывать имеет смысл только смонтированные кнопки: до mount SDK не знает их состояния.
    expect(sdk.backButton.mount.ifAvailable.mock.invocationCallOrder[0]).toBeLessThan(
      sdk.backButton.hide.ifAvailable.mock.invocationCallOrder[0] ?? 0,
    )
    expect(sdk.mainButton.mount.ifAvailable.mock.invocationCallOrder[0]).toBeLessThan(
      sdk.mainButton.setParams.ifAvailable.mock.invocationCallOrder[0] ?? 0,
    )
  })

  test('binds the viewport variables and expands the app', async () => {
    await mountViewport()

    expect(sdk.viewport.bindCssVars).toHaveBeenCalledOnce()
    expect(sdk.viewport.expand.ifAvailable).toHaveBeenCalledOnce()
  })

  // SDK сам ответа не дожидается только с timeout: без него запуск ждал бы молчащего клиента бесконечно.
  test('starts even when the viewport does not answer', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    sdk.viewport.mount.mockRejectedValueOnce(new Error('Timeout'))

    await expect(mountViewport()).resolves.toBeUndefined()

    expect(sdk.viewport.mount).toHaveBeenCalledWith({ timeout: 3000 })
    expect(sdk.viewport.bindCssVars).not.toHaveBeenCalled()
    expect(sdk.viewport.expand.ifAvailable).toHaveBeenCalledOnce()
  })

  // Цвет шапки зависит и от выбора, и от светлой или тёмной темы: он следует за обоими.
  test('follows the theme of the Telegram client when it changes', async () => {
    initTelegram()
    setTelegramTheme('app')

    sdk.themeParams.bgColor.mockReturnValue('#ffffff')
    sdk.themeParams.isDark.mockReturnValue(false)
    await onThemeChange()

    expect(document.documentElement.dataset.theme).toBe('light')
    expect(clientColors().header).toBe(APP_BACKGROUND.light)
  })

  // Без цвета фона isDark в SDK всегда true: такая тема не учитывается.
  test('keeps the current theme when the Telegram theme has no background', () => {
    document.documentElement.dataset.theme = 'light'
    sdk.themeParams.bgColor.mockReturnValue(undefined)

    initTelegram()

    expect(document.documentElement.dataset.theme).toBe('light')
  })

  // isDark в SDK остаётся true и с пустым фоном, и с тёмным: смену видно только по фону.
  test('applies a dark background that arrives after start', async () => {
    document.documentElement.dataset.theme = 'light'
    sdk.themeParams.bgColor.mockReturnValue(undefined)
    initTelegram()

    sdk.themeParams.bgColor.mockReturnValue('#17212b')
    await onThemeChange()

    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  // У токенов темы Telegram в CSS нет запасных значений: без цвета клиента фон и кнопки стали бы прозрачными.
  test.for([
    'bgColor',
    'buttonColor',
    'buttonTextColor',
    'hintColor',
    'linkColor',
    'secondaryBgColor',
    'textColor',
  ] as const)('keeps the app palette when the Telegram theme lacks %s', (color) => {
    sdk.themeParams[color].mockReturnValue(undefined)

    initTelegram()
    setTelegramTheme('telegram')

    expect(document.documentElement).not.toHaveAttribute('data-telegram')
    expect(mainButtonColors()).toEqual({ bgColor: APP_ACCENT.background, textColor: APP_ACCENT.text })
  })

  // Прозрачный пиксель холста — это чёрный цвет с нулевой непрозрачностью.
  test('does not paint the client black when the WebView cannot read the app palette', () => {
    document.documentElement.style.setProperty('--background', 'unknown(1 2 3)')
    onTestFinished(() => {
      document.documentElement.style.removeProperty('--background')
    })

    initTelegram()
    setTelegramTheme('app')

    expect(clientColors().background).not.toBe('#000000')
    expect(clientColors().header).not.toBe('#000000')
  })

  test('keeps the app palette when theme variables are not bound', () => {
    sdk.themeParams.isCssVarsBound.mockReturnValue(false)

    initTelegram()
    setTelegramTheme('telegram')

    expect(document.documentElement).not.toHaveAttribute('data-telegram')
  })

  test('switches to the Telegram colors when the theme arrives after start', async () => {
    sdk.themeParams.textColor.mockReturnValue(undefined)
    initTelegram()
    setTelegramTheme('telegram')

    expect(document.documentElement).not.toHaveAttribute('data-telegram')

    sdk.themeParams.textColor.mockReturnValue('#f5f5f5')
    await onThemeChange()

    expect(document.documentElement).toHaveAttribute('data-telegram')
  })

  test('hides the loading placeholder when the app is ready', () => {
    markAppReady()

    expect(sdk.miniApp.ready.ifAvailable).toHaveBeenCalledOnce()
  })

  test('reads display data from launch parameters', () => {
    expect(getTelegramLanguageCode()).toBe('uz')
    expect(getTelegramFirstName()).toBe('Aziz')
    expect(isLowPerformanceDevice()).toBe(true)
  })

  // Обращение по такому имени выглядит как ошибка («Доброе утро, .»), поэтому приветствие обходится без него.
  test.for([' ', '.', '123', '🙂'])('skips the name %j without letters', (firstName) => {
    sdk.retrieveLaunchParams.mockReturnValue({ tgWebAppData: { user: { first_name: firstName, language_code: 'uz' } } })

    expect(getTelegramFirstName()).toBeUndefined()
  })
})

describe('Telegram actions', () => {
  // Попап возвращает id нажатой кнопки: у кнопки отмены id пустой, а при закрытии попапа id нет.
  test.for([
    ['ok', true],
    ['', false],
    [undefined, false],
  ] as const)('confirms via the native popup when the answer is %j', async ([buttonId, isConfirmed]) => {
    sdk.popup.show.mockResolvedValueOnce(buttonId)

    await expect(
      confirmAction({ actionText: 'Delete', cancelText: 'Cancel', message: 'It cannot be undone.', title: 'Delete?' }),
    ).resolves.toBe(isConfirmed)

    expect(sdk.popup.show).toHaveBeenCalledExactlyOnceWith({
      buttons: [
        { id: 'ok', text: 'Delete', type: 'destructive' },
        { text: 'Cancel', type: 'default' },
      ],
      message: 'It cannot be undone.',
      title: 'Delete?',
    })
  })

  // Второе касание до появления попапа: SDK отклонил бы второй вызов, ответ даст уже открытый попап.
  test('does not open a second popup while one is open', async () => {
    sdk.popup.isOpened.mockReturnValueOnce(true)

    await expect(
      confirmAction({ actionText: 'Delete', cancelText: 'Cancel', message: 'It cannot be undone.', title: 'Delete?' }),
    ).resolves.toBe(false)

    expect(sdk.popup.show).not.toHaveBeenCalled()
  })

  test('treats a popup the client refused to show as not confirmed', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    sdk.popup.show.mockRejectedValueOnce(new Error('Invalid arguments'))

    await expect(
      confirmAction({ actionText: 'Delete', cancelText: 'Cancel', message: 'It cannot be undone.', title: 'Delete?' }),
    ).resolves.toBe(false)
  })

  // Во внешнем браузере: мини-приложение остаётся открытым.
  test('opens an external link through Telegram', () => {
    const open = vi.fn()
    vi.stubGlobal('open', open)

    openExternalLink('https://cbu.uz')

    expect(sdk.openLink).toHaveBeenCalledExactlyOnceWith('https://cbu.uz')
    expect(open).not.toHaveBeenCalled()
  })

  test('opens an external link in a new tab when the client has no openLink', () => {
    sdk.openLink.isAvailable.mockReturnValue(false)
    const open = vi.fn()
    vi.stubGlobal('open', open)

    openExternalLink('https://cbu.uz')

    expect(open).toHaveBeenCalledExactlyOnceWith('https://cbu.uz', '_blank', 'noopener,noreferrer')
    expect(sdk.openLink).not.toHaveBeenCalled()
  })

  test('sends haptic feedback', () => {
    haptic.impact('medium')
    haptic.notify('success')
    haptic.selection()

    expect(sdk.hapticFeedback.impactOccurred.ifAvailable).toHaveBeenCalledExactlyOnceWith('medium')
    expect(sdk.hapticFeedback.notificationOccurred.ifAvailable).toHaveBeenCalledExactlyOnceWith('success')
    expect(sdk.hapticFeedback.selectionChanged.ifAvailable).toHaveBeenCalledOnce()
  })
})

describe('Telegram buttons', () => {
  beforeEach(() => {
    clickListeners.clear()
  })

  afterEach(() => {
    delete document.documentElement.dataset.reduceMotion
  })

  test('shows the Main button, forwards clicks and hides it on unmount', async () => {
    const onClick = vi.fn()
    const screen = await render(<MainButtonUser onClick={onClick} />)

    await expect.element(screen.getByText('Native button')).toBeVisible()
    expect(sdk.mainButton.setParams).toHaveBeenLastCalledWith({
      hasShineEffect: false,
      isVisible: true,
      text: 'Save',
    })

    clickListeners.get('main')?.()

    expect(onClick).toHaveBeenCalledOnce()

    await screen.unmount()

    expect(sdk.mainButton.setParams).toHaveBeenLastCalledWith({ isVisible: false })
  })

  // Блеск — анимация клиента: при уменьшении анимаций (настройка ОС, слабое Android-устройство) её не просят.
  test.for([
    { isMotionReduced: false, isShining: true },
    { isMotionReduced: true, isShining: false },
  ])(
    'asks for the shine of the Main button unless motion is reduced (reduced: $isMotionReduced)',
    async ({ isMotionReduced, isShining }) => {
      if (isMotionReduced) {
        document.documentElement.dataset.reduceMotion = 'true'
      }

      const screen = await render(<MainButtonUser hasShineEffect onClick={vi.fn()} />)

      await expect.element(screen.getByText('Native button')).toBeVisible()
      expect(sdk.mainButton.setParams).toHaveBeenLastCalledWith({
        hasShineEffect: isShining,
        isVisible: true,
        text: 'Save',
      })
    },
  )

  // Так урок меняет подпись кнопки между шагами («Следующий вопрос» → «Показать результат»), не размонтируя экран.
  test('updates the Main button text and keeps forwarding clicks', async () => {
    const onClick = vi.fn()
    const screen = await render(<MainButtonUser onClick={onClick} />)

    await screen.rerender(<MainButtonUser onClick={onClick} text="Result" />)

    expect(sdk.mainButton.setParams).toHaveBeenLastCalledWith({
      hasShineEffect: false,
      isVisible: true,
      text: 'Result',
    })

    clickListeners.get('main')?.()

    expect(onClick).toHaveBeenCalledOnce()
  })

  // Так фаза вопросов урока убирает кнопку, не размонтируя экран.
  test('hides the Main button and stops forwarding clicks when the screen drops it', async () => {
    const onClick = vi.fn()
    const screen = await render(<MainButtonUser onClick={onClick} />)

    await screen.rerender(<MainButtonUser onClick={onClick} text={null} />)

    await expect.element(screen.getByText('Own button')).toBeVisible()
    expect(sdk.mainButton.setParams).toHaveBeenLastCalledWith({ isVisible: false })
    expect(clickListeners.has('main')).toBe(false)
  })

  test('shows the Back button while there is a handler', async () => {
    const onBack = vi.fn()
    const screen = await render(<BackButtonUser onBack={onBack} />)

    expect(sdk.backButton.show).toHaveBeenCalled()

    clickListeners.get('back')?.()

    expect(onBack).toHaveBeenCalledOnce()

    // В StrictMode эффект уже вызывался дважды: считается только скрытие после смены обработчика.
    const hideCalls = sdk.backButton.hide.ifAvailable.mock.calls.length
    await screen.rerender(<BackButtonUser onBack={null} />)

    expect(sdk.backButton.hide.ifAvailable).toHaveBeenCalledTimes(hideCalls + 1)
    expect(clickListeners.has('back')).toBe(false)
  })

  test('wires the Settings button', async () => {
    const onClick = vi.fn()
    const screen = await render(<SettingsButtonUser onClick={onClick} />)

    await expect.element(screen.getByText('Native settings')).toBeVisible()

    clickListeners.get('settings')?.()

    expect(onClick).toHaveBeenCalledOnce()

    const hideCalls = sdk.settingsButton.hide.ifAvailable.mock.calls.length
    await screen.unmount()

    expect(sdk.settingsButton.hide.ifAvailable).toHaveBeenCalledTimes(hideCalls + 1)
    expect(clickListeners.has('settings')).toBe(false)
  })
})

describe('Telegram storage', () => {
  test('persists through DeviceStorage inside Telegram', async () => {
    await keyValueStorage.setItem('key', 'value')

    // Чтение откатилось бы на localStorage, поэтому запись проверяется и по вызову SDK.
    expect(sdk.deviceStorage.setItem).toHaveBeenCalledWith('key', 'value')
    expect(localStorage.getItem('key')).toBeNull()
    await expect(keyValueStorage.getItem('key')).resolves.toBe('value')

    await keyValueStorage.removeItem('key')

    await expect(keyValueStorage.getItem('key')).resolves.toBeNull()
  })

  test('reads what an older client left in localStorage', async () => {
    localStorage.setItem('legacy', 'kept')

    await expect(keyValueStorage.getItem('legacy')).resolves.toBe('kept')
  })

  // Иначе удалённое (сброс всех данных) вернулось бы из запасной копии, пока DeviceStorage пуст.
  test('removes the older client copy together with the record', async () => {
    localStorage.setItem('legacy', 'kept')

    await keyValueStorage.removeItem('legacy')

    await expect(keyValueStorage.getItem('legacy')).resolves.toBeNull()
  })

  // Клиент до Bot API 9.0: DeviceStorage нет, данные остаются в localStorage.
  test('keeps data in localStorage when the client has no DeviceStorage', async () => {
    sdk.deviceStorage.getItem.isAvailable.mockReturnValue(false)

    await keyValueStorage.setItem('key', 'value')

    expect(localStorage.getItem('key')).toBe('value')
    expect(sdk.deviceStorage.setItem).not.toHaveBeenCalled()
  })

  // Чтение ждёт запуск, а о записи без ответа safePersist предупреждает пользователя.
  test.for([
    {
      call: () => keyValueStorage.getItem('key'),
      name: 'read',
      silence: () => sdk.deviceStorage.getItem.mockReturnValueOnce(new Promise<null | string>(() => undefined)),
    },
    {
      call: () => keyValueStorage.setItem('key', 'value'),
      name: 'write',
      silence: () => sdk.deviceStorage.setItem.mockReturnValueOnce(new Promise<void>(() => undefined)),
    },
  ])('fails the $name instead of waiting forever for a silent client', async ({ call, silence }) => {
    vi.useFakeTimers()
    silence()

    // Обработчик отклонения подписывается до перевода таймеров, иначе оно осталось бы необработанным.
    const failure = Promise.resolve(call()).catch((error: unknown) => error)
    await vi.advanceTimersByTimeAsync(3000)

    await expect(failure).resolves.toBeInstanceOf(StorageTimeoutError)
  })

  // Запись после сброса ждёт удаления: без ответа на него новые данные не сохранялись бы никогда.
  test('finishes the delete when the client is silent', async () => {
    vi.useFakeTimers()
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    sdk.deviceStorage.deleteItem.mockReturnValueOnce(new Promise<void>(() => undefined))
    const onDeleted = vi.fn()

    void Promise.resolve(keyValueStorage.removeItem('key')).then(onDeleted)
    await vi.advanceTimersByTimeAsync(3000)

    expect(onDeleted).toHaveBeenCalledOnce()
  })

  // Запрос после таймаута не отменён: safePersist узнаёт его исход и снимает предупреждение, если запись прошла.
  test('passes on the late request with the timeout error', async () => {
    vi.useFakeTimers()
    const request = new Promise<void>(() => undefined)
    sdk.deviceStorage.setItem.mockReturnValueOnce(request)

    const failure = Promise.resolve(keyValueStorage.setItem('key', 'value')).catch((error: unknown) => error)
    await vi.advanceTimersByTimeAsync(3000)
    const error = await failure

    expect(error).toBeInstanceOf(StorageTimeoutError)
    expect((error as StorageTimeoutError).request).toBe(request)
  })

  // Удаление никто не ждёт: отказ клиента не должен стать необработанной ошибкой. Отказ записи получает
  // safePersist и сообщает о нём пользователю.
  test('swallows a rejected delete and passes on a rejected write', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    sdk.deviceStorage.setItem.mockRejectedValueOnce(new Error('Quota exceeded'))
    sdk.deviceStorage.deleteItem.mockRejectedValueOnce(new Error('Client error'))

    await expect(keyValueStorage.setItem('key', 'value')).rejects.toThrow('Quota exceeded')
    await expect(keyValueStorage.removeItem('key')).resolves.toBeUndefined()
  })
})
