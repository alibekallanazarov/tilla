import { useState } from 'react'

import i18n from 'i18next'
import { afterEach, expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'

import { DatePickerField } from './DatePickerField'

// Значение хранится снаружи, как в форме: поле получает его обратно через value.
function DateForm({ max }: Readonly<{ max: string }>) {
  const [value, setValue] = useState('')

  return (
    <>
      <DatePickerField label="Дата" max={max} onChange={setValue} value={value} />
      <output>{value}</output>
    </>
  )
}

afterEach(async () => {
  await i18n.changeLanguage('ru')
})

// Поле одинаковое на обоих языках: меняются только подписи списков и названия месяцев.
test.for([
  { day: 'День', december: 'Декабрь', february: 'Февраль', language: 'ru', month: 'Месяц', year: 'Год' },
  { day: 'Kun', december: 'Dekabr', february: 'Fevral', language: 'uz', month: 'Oy', year: 'Yil' },
])('picks a date from three lists and does not go past the latest date ($language)', async (labels) => {
  await i18n.changeLanguage(labels.language)
  const screen = await render(<DateForm max="2026-12-07" />)
  const pick = async (list: string, option: string) => {
    await screen.getByRole('button', { exact: false, name: list }).click()
    await screen.getByRole('option', { name: option }).click()
  }

  // Первый выбор достраивает дату от самой поздней.
  await pick(labels.year, '2025')
  await expect.element(screen.getByRole('status')).toHaveTextContent('2025-12-07')

  await pick(labels.month, labels.february)
  await pick(labels.day, '28')
  await expect.element(screen.getByRole('status')).toHaveTextContent('2025-02-28')

  // В году самой поздней даты дата позже неё заменяется ею, а более поздних дней нет в списке.
  await pick(labels.year, '2026')
  await expect.element(screen.getByRole('status')).toHaveTextContent('2026-02-28')

  await pick(labels.month, labels.december)
  await expect.element(screen.getByRole('status')).toHaveTextContent('2026-12-07')

  await screen.getByRole('button', { exact: false, name: labels.day }).click()
  await expect.element(screen.getByRole('option', { name: '7' })).toBeVisible()
  await expect.element(screen.getByRole('option', { name: '8' })).not.toBeInTheDocument()
})

test('offers no months after the latest date in its year', async () => {
  const screen = await render(<DatePickerField label="Дата" max="2026-03-10" onChange={vi.fn()} value="2026-02-01" />)

  await screen.getByRole('button', { exact: false, name: 'Месяц' }).click()

  await expect.element(screen.getByRole('option').last()).toHaveTextContent('Март')
  expect(screen.getByRole('option').elements()).toHaveLength(3)
})

// Список годов начинается за 10 лет до самой поздней даты: год более давней операции в нём тоже есть, иначе поле
// было бы пустым.
test('shows a date older than the usual range of years', async () => {
  const screen = await render(<DatePickerField label="Дата" max="2026-12-07" onChange={vi.fn()} value="2010-05-05" />)

  await expect.element(screen.getByRole('button', { exact: false, name: 'Год' })).toMatchTextContent('2010')
})

test('picks a date from the keyboard', async () => {
  const screen = await render(<DateForm max="2026-12-07" />)

  await userEvent.tab()
  await expect.element(screen.getByRole('button', { exact: false, name: 'День' })).toHaveFocus()

  // Enter открывает список с фокусом на первом дне, стрелка — на втором, Enter выбирает.
  await userEvent.keyboard('{Enter}')
  await expect.element(screen.getByRole('option', { name: '1' })).toHaveFocus()

  await userEvent.keyboard('{ArrowDown}{Enter}')

  await expect.element(screen.getByRole('status')).toHaveTextContent('2026-12-02')
})

// Описание группы скринридеры при переходе в неё обычно не читают, поэтому ошибка — описание каждого списка.
test('describes each list with the error', async () => {
  const screen = await render(
    <DatePickerField
      errorMessage="validation.date"
      isInvalid
      label="Дата"
      max="2026-12-07"
      onChange={vi.fn()}
      value=""
    />,
  )

  for (const list of ['День', 'Месяц', 'Год']) {
    await expect
      .element(screen.getByRole('button', { exact: false, name: list }))
      .toHaveAccessibleDescription('Выберите сегодняшнюю или прошедшую дату')
  }
})

// Подпись поля с ошибкой краснеет, как у полей React Aria: в форме ошибка видна у каждого поля одинаково.
test('colors the label like the error', async () => {
  const screen = await render(
    <DatePickerField
      errorMessage="validation.date"
      isInvalid
      label="Дата"
      max="2026-12-07"
      onChange={vi.fn()}
      value=""
    />,
  )

  await expect.element(screen.getByText('Дата')).toBeVisible()
  const colorOf = (text: string) => getComputedStyle(screen.getByText(text).element()).color
  expect(colorOf('Дата')).toBe(colorOf('Выберите сегодняшнюю или прошедшую дату'))
})
