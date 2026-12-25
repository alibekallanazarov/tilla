import { useState } from 'react'

import i18n from 'i18next'
import { afterEach, expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'

import { MonthPickerField } from './MonthPickerField'

// Значение хранится снаружи, как в форме: поле получает его обратно через value.
function MonthForm({ initial = '' }: Readonly<{ initial?: string }>) {
  const [value, setValue] = useState(initial)

  return (
    <>
      <MonthPickerField label="Срок" min="2026-12" onChange={setValue} value={value} years={30} />
      <output>{value}</output>
    </>
  )
}

afterEach(async () => {
  await i18n.changeLanguage('ru')
})

// Поле одинаковое на обоих языках: меняются только подписи списков и названия месяцев.
test.for([
  { december: 'Декабрь', language: 'ru', march: 'Март', month: 'Месяц', november: 'Ноябрь', year: 'Год' },
  { december: 'Dekabr', language: 'uz', march: 'Mart', month: 'Oy', november: 'Noyabr', year: 'Yil' },
])('picks a month from two lists and not earlier than the first month ($language)', async (labels) => {
  await i18n.changeLanguage(labels.language)
  const screen = await render(<MonthForm />)
  const pick = async (list: string, option: string) => {
    await screen.getByRole('button', { exact: false, name: list }).click()
    await screen.getByRole('option', { name: option }).click()
  }

  // Первый выбор достраивает месяц от самого раннего.
  await pick(labels.year, '2030')
  await expect.element(screen.getByRole('status')).toHaveTextContent('2030-12')

  await pick(labels.month, labels.march)
  await expect.element(screen.getByRole('status')).toHaveTextContent('2030-03')

  // В году самого раннего месяца более ранний заменяется им, а прошлых месяцев нет в списке.
  await pick(labels.year, '2026')
  await expect.element(screen.getByRole('status')).toHaveTextContent('2026-12')

  await screen.getByRole('button', { exact: false, name: labels.month }).click()
  await expect.element(screen.getByRole('option', { name: labels.december })).toBeVisible()
  await expect.element(screen.getByRole('option', { name: labels.november })).not.toBeInTheDocument()
})

// Прошедший месяц сохранённой записи среди вариантов не найти: поле пустое, выбор начинается с самого раннего.
test('shows a month earlier than the first one as not chosen', async () => {
  const screen = await render(<MonthForm initial="2026-10" />)

  await expect.element(screen.getByRole('button', { exact: false, name: 'Месяц' })).toHaveTextContent('Месяц')
  await expect.element(screen.getByRole('button', { exact: false, name: 'Год' })).toHaveTextContent('Год')

  await screen.getByRole('button', { exact: false, name: 'Год' }).click()
  await screen.getByRole('option', { name: '2027' }).click()

  await expect.element(screen.getByRole('status')).toHaveTextContent('2027-12')
})

test('offers the given number of years', async () => {
  const screen = await render(<MonthForm />)

  await screen.getByRole('button', { exact: false, name: 'Год' }).click()

  await expect.element(screen.getByRole('option', { name: '2055' })).toBeInTheDocument()
  await expect.element(screen.getByRole('option', { name: '2056' })).not.toBeInTheDocument()
})

test('picks a month from the keyboard', async () => {
  const screen = await render(<MonthForm />)

  await userEvent.tab()
  await expect.element(screen.getByRole('button', { exact: false, name: 'Месяц' })).toHaveFocus()

  // Пока год не выбран, список месяцев начинается с самого раннего: Enter выбирает первый.
  await userEvent.keyboard('{Enter}')
  await expect.element(screen.getByRole('option', { name: 'Декабрь' })).toHaveFocus()

  await userEvent.keyboard('{Enter}')

  await expect.element(screen.getByRole('status')).toHaveTextContent('2026-12')
})

// Два списка — одно поле: форма проверяет его после ухода из поля, а не между списками.
test('reports blur only when focus leaves both lists', async () => {
  const onBlur = vi.fn()
  await render(
    <>
      <MonthPickerField label="Срок" min="2026-12" onBlur={onBlur} onChange={vi.fn()} value="" years={30} />
      <button type="button">Дальше</button>
    </>,
  )

  await userEvent.tab()
  await userEvent.tab()
  expect(onBlur).not.toHaveBeenCalled()

  await userEvent.tab()
  expect(onBlur).toHaveBeenCalledOnce()
})

// Описание группы скринридеры при переходе в неё обычно не читают, поэтому ошибка — описание каждого списка.
test('describes each list with the error', async () => {
  const screen = await render(
    <MonthPickerField
      errorMessage="validation.deadlineMissing"
      isInvalid
      label="Срок"
      min="2026-12"
      onChange={vi.fn()}
      value=""
      years={30}
    />,
  )

  for (const list of ['Месяц', 'Год']) {
    await expect
      .element(screen.getByRole('button', { exact: false, name: list }))
      .toHaveAccessibleDescription('Выберите месяц')
  }
})

// Подпись поля с ошибкой краснеет, как у полей React Aria: в форме ошибка видна у каждого поля одинаково.
test('colors the label like the error', async () => {
  const screen = await render(
    <MonthPickerField
      errorMessage="validation.deadlineMissing"
      isInvalid
      label="Срок"
      min="2026-12"
      onChange={vi.fn()}
      value=""
      years={30}
    />,
  )

  await expect.element(screen.getByText('Срок')).toBeVisible()
  const colorOf = (text: string) => getComputedStyle(screen.getByText(text).element()).color
  expect(colorOf('Срок')).toBe(colorOf('Выберите месяц'))
})
