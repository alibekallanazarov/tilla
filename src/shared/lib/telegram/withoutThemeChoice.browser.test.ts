import { expect, test, vi } from 'vitest'

import { initTelegram } from './index'

// Отдельный файл: выбор темы запоминается в модуле, а здесь его ещё нет, как при запуске до чтения сторов.
const sdk = vi.hoisted(() => {
  // Метод SDK с проверкой доступности (fn.ifAvailable()).
  const sdkMethod = () => ({ ifAvailable: vi.fn() })

  return {
    backButton: { hide: sdkMethod(), mount: sdkMethod() },
    init: vi.fn(),
    isTMA: vi.fn(() => true),
    mainButton: { mount: sdkMethod(), setParams: sdkMethod() },
    miniApp: {
      mount: sdkMethod(),
      setBgColor: sdkMethod(),
      setBottomBarColor: sdkMethod(),
      setHeaderColor: { ...sdkMethod(), supports: vi.fn(() => true) },
    },
    retrieveLaunchParams: vi.fn(() => ({})),
    settingsButton: { hide: sdkMethod(), mount: sdkMethod() },
    swipeBehavior: { disableVertical: sdkMethod(), mount: sdkMethod() },
    themeParams: {
      bgColor: vi.fn(() => '#17212b'),
      bindCssVars: sdkMethod(),
      isDark: vi.fn(() => true),
      mount: sdkMethod(),
      state: { sub: vi.fn() },
    },
  }
})

vi.mock(import('@tma.js/sdk-react'), () => sdk as unknown as typeof import('@tma.js/sdk-react'))

// Цвета клиента не трогаются: иначе у выбравших тему Telegram шапка сменила бы цвет дважды за запуск.
test('initializes the SDK and follows the client color scheme before the theme is chosen', () => {
  expect(initTelegram()).toBe(true)

  expect(sdk.init).toHaveBeenCalledOnce()
  // До init SDK не знает версию клиента, и mount.ifAvailable() молча ничего не делает: не было бы кнопок.
  const [initOrder = 0] = sdk.init.mock.invocationCallOrder
  for (const { mount } of [
    sdk.backButton,
    sdk.mainButton,
    sdk.miniApp,
    sdk.settingsButton,
    sdk.swipeBehavior,
    sdk.themeParams,
  ]) {
    expect(mount.ifAvailable).toHaveBeenCalledOnce()
    expect(mount.ifAvailable.mock.invocationCallOrder[0]).toBeGreaterThan(initOrder)
  }
  expect(sdk.themeParams.bindCssVars.ifAvailable).toHaveBeenCalledOnce()
  expect(sdk.swipeBehavior.disableVertical.ifAvailable).toHaveBeenCalledOnce()
  expect(sdk.swipeBehavior.disableVertical.ifAvailable.mock.invocationCallOrder[0]).toBeGreaterThan(
    sdk.swipeBehavior.mount.ifAvailable.mock.invocationCallOrder[0] ?? Infinity,
  )
  expect(document.documentElement.dataset.theme).toBe('dark')
  expect(document.documentElement).not.toHaveAttribute('data-telegram')
  expect(sdk.miniApp.setHeaderColor.ifAvailable).not.toHaveBeenCalled()
})
