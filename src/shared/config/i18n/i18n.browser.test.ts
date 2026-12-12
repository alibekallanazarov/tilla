import i18n from 'i18next'
import { beforeEach, expect, test } from 'vitest'

import { useLanguageStore } from './language'

// i18next уже запущен в vitest.browser.setup.ts как initI18n('ru'): язык Telegram в тестах — русский.
beforeEach(() => {
  useLanguageStore.setState({ locale: null })
})

test('switches the interface, page language and title to the chosen language', async () => {
  useLanguageStore.getState().setLocale('uz')

  await expect.poll(() => i18n.language).toBe('uz')
  expect(document.documentElement.lang).toBe('uz-Latn')
  expect(document.title).toBe('Tilla: moliyaviy savodxonlik')
})

test('returns to the Telegram language when the choice is cleared', async () => {
  useLanguageStore.getState().setLocale('uz')
  await expect.poll(() => i18n.language).toBe('uz')

  useLanguageStore.setState({ locale: null })

  await expect.poll(() => i18n.language).toBe('ru')
  expect(document.documentElement.lang).toBe('ru')
  expect(document.title).toBe('Тилла: финансовая грамотность')
})
