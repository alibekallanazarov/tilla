import { describe, expect, test, vi } from 'vitest'

import {
  confirmAction,
  followSystemColorScheme,
  getTelegramLanguageCode,
  initTelegram,
  isConfirmPopupAvailable,
  keyValueStorage,
  mountViewport,
  openExternalLink,
} from './index'

describe('outside Telegram', () => {
  test('skips SDK initialization and exposes no launch data', async () => {
    expect(initTelegram()).toBe(false)
    await expect(mountViewport()).resolves.toBeUndefined()
    expect(getTelegramLanguageCode()).toBeUndefined()
  })

  // Вне Telegram подтверждение показывает сам экран (AlertDialog), а без попапа ничего не подтверждено.
  test('has no native confirmation popup', async () => {
    expect(isConfirmPopupAvailable()).toBe(false)

    const isConfirmed = confirmAction({
      actionText: 'Delete',
      cancelText: 'Cancel',
      message: 'It cannot be undone.',
      title: 'Delete?',
    })

    await expect(isConfirmed).resolves.toBe(false)
  })

  test('opens an external link in a new tab without access to the app', () => {
    const open = vi.fn()
    vi.stubGlobal('open', open)

    openExternalLink('https://cbu.uz')

    expect(open).toHaveBeenCalledExactlyOnceWith('https://cbu.uz', '_blank', 'noopener,noreferrer')
  })

  test('keeps data in localStorage', async () => {
    await keyValueStorage.setItem('key', 'value')

    expect(localStorage.getItem('key')).toBe('value')
    // Вне Telegram хранилище синхронное: getItem возвращает значение, а не Promise.
    expect(keyValueStorage.getItem('key')).toBe('value')
  })

  test("follows the OS color scheme with HeroUI's theme attribute when it changes", () => {
    const query = new EventTarget() as EventTarget & { matches: boolean }
    query.matches = true
    vi.stubGlobal('matchMedia', () => query)

    followSystemColorScheme()

    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(document.documentElement).not.toHaveAttribute('data-telegram')

    query.dispatchEvent(Object.assign(new Event('change'), { matches: false }))

    expect(document.documentElement.dataset.theme).toBe('light')
  })
})
