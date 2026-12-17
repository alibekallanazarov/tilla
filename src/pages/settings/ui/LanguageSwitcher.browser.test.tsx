import i18n from 'i18next'
import { beforeEach, expect, test } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'

import { useLanguageStore } from '~/shared/config'

import { LanguageSwitcher } from './LanguageSwitcher'

// Каждый тест начинается с языка тестов: выбор пользователя хранится в сторе, а i18n следует за ним.
beforeEach(async () => {
  useLanguageStore.setState({ locale: null })
  await i18n.changeLanguage('ru')
})

test('switches the interface language and remembers the choice', async () => {
  const screen = await render(<LanguageSwitcher />)

  await screen.getByText('Oʻzbekcha').click()

  await expect.element(screen.getByRole('radiogroup', { name: 'Til' })).toBeVisible()
  await expect.element(screen.getByRole('radio', { name: 'Oʻzbekcha' })).toBeChecked()
  expect(i18n.resolvedLanguage).toBe('uz')
  expect(useLanguageStore.getState().locale).toBe('uz')
  expect(document.documentElement.lang).toBe('uz-Latn')
  expect(document.title).toBe('Tilla: moliyaviy savodxonlik')
})

test('marks each language name with its own language', async () => {
  const screen = await render(<LanguageSwitcher />)

  await expect.element(screen.getByText('Oʻzbekcha')).toHaveAttribute('lang', 'uz-Latn')
  await expect.element(screen.getByText('Русский')).toHaveAttribute('lang', 'ru')
})

test('switches the language from the keyboard', async () => {
  const screen = await render(<LanguageSwitcher />)
  const uzbek = screen.getByRole('radio', { name: 'Oʻzbekcha' })
  const russian = screen.getByRole('radio', { name: 'Русский' })
  await expect.element(russian).toBeChecked()

  // Tab переводит фокус на выбранный вариант, стрелка выбирает соседний (шаблон радиогруппы WAI-ARIA APG).
  await userEvent.tab()
  await expect.element(russian).toHaveFocus()

  await userEvent.keyboard('{ArrowLeft}')
  await expect.element(uzbek).toHaveFocus()
  await expect.element(uzbek).toBeChecked()
  expect(useLanguageStore.getState().locale).toBe('uz')
})
