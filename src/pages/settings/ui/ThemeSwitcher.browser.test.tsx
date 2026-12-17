import { beforeEach, expect, test } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'

import { useThemeStore } from '~/shared/config'

import { ThemeSwitcher } from './ThemeSwitcher'

beforeEach(() => {
  useThemeStore.setState({ theme: 'app' })
})

test('starts with the app theme and switches to Telegram', async () => {
  const screen = await render(<ThemeSwitcher />)

  await expect.element(screen.getByRole('radio', { name: 'Тилла' })).toBeChecked()

  await screen.getByText('Telegram').click()

  await expect.element(screen.getByRole('radio', { name: 'Telegram' })).toBeChecked()
  expect(useThemeStore.getState().theme).toBe('telegram')
})

test('switches the theme from the keyboard', async () => {
  const screen = await render(<ThemeSwitcher />)
  const app = screen.getByRole('radio', { name: 'Тилла' })
  const telegram = screen.getByRole('radio', { name: 'Telegram' })

  // Tab переводит фокус на выбранный вариант, стрелка выбирает соседний (шаблон радиогруппы WAI-ARIA APG).
  await userEvent.tab()
  await expect.element(app).toHaveFocus()

  await userEvent.keyboard('{ArrowRight}')
  await expect.element(telegram).toHaveFocus()
  await expect.element(screen.getByRole('radiogroup', { name: 'Тема' })).toBeVisible()
  await expect.element(telegram).toBeChecked()
  expect(useThemeStore.getState().theme).toBe('telegram')
})
