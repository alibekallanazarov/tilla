import { useEffect, useEffectEvent } from 'react'

import { backButton, mainButton, settingsButton } from '@tma.js/sdk-react'

import { prefersReducedMotion } from '~/shared/lib/motion'

import { isTelegramEnv } from './environment'

interface MainButtonOptions {
  hasShineEffect?: boolean
  text: string
}

// true, если у клиента есть нативная кнопка «Назад» (Mini Apps 6.1).
export function isBackButtonAvailable(): boolean {
  return isTelegramEnv() && backButton.show.isAvailable()
}

// true, если Telegram показывает нативный пункт «Настройки» в меню Mini App.
export function isSettingsButtonAvailable(): boolean {
  return isTelegramEnv() && settingsButton.show.isAvailable()
}

// Показывает нативную кнопку «Назад» Telegram, пока передан `onBack`.
export function useBackButton(onBack: (() => void) | null): void {
  const handleBack = useEffectEvent(() => onBack?.())
  const isEnabled = onBack !== null && isBackButtonAvailable()

  useEffect(() => {
    if (!isEnabled) {
      return
    }

    backButton.show()
    const off = backButton.onClick(handleBack)

    return () => {
      off()
      backButton.hide.ifAvailable()
    }
  }, [isEnabled])
}

// Управляет нативной главной кнопкой Telegram.
// Возвращает true, если работает нативная кнопка: тогда экрану не нужна своя запасная.
export function useMainButton(options: MainButtonOptions | null, onClick: () => void): boolean {
  const isNative = isTelegramEnv() && mainButton.setParams.isAvailable()
  const hasButton = options !== null
  const { hasShineEffect = false, text } = options ?? {}

  const handleClick = useEffectEvent(onClick)

  useEffect(() => {
    if (!isNative || !hasButton) {
      return
    }

    const off = mainButton.onClick(handleClick)

    return () => {
      off()
      mainButton.setParams({ isVisible: false })
    }
  }, [hasButton, isNative])

  useEffect(() => {
    if (!isNative || text === undefined) {
      return
    }

    // Клиенты до Bot API 7.10 игнорируют параметр эффекта блеска. Блеск — анимация клиента: при уменьшении
    // анимаций её не просят, как и свои анимации приложения.
    mainButton.setParams({ hasShineEffect: hasShineEffect && !prefersReducedMotion(), isVisible: true, text })
  }, [hasShineEffect, isNative, text])

  return isNative && hasButton
}

// Нативный пункт «Настройки» Telegram в меню Mini App.
// Возвращает true, если он доступен: тогда интерфейсу не нужен свой вход в настройки.
export function useSettingsButton(onClick: () => void): boolean {
  const isAvailable = isSettingsButtonAvailable()

  const handleClick = useEffectEvent(onClick)

  useEffect(() => {
    if (!isAvailable) {
      return
    }

    settingsButton.show()
    const off = settingsButton.onClick(handleClick)

    return () => {
      off()
      settingsButton.hide.ifAvailable()
    }
  }, [isAvailable])

  return isAvailable
}
