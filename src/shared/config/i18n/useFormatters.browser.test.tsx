import i18n from 'i18next'
import { afterEach, expect, test } from 'vitest'
import { render, type RenderResult } from 'vitest-browser-react'

import { useFormatters } from './useFormatters'

function Formatted() {
  const fmt = useFormatters()

  return (
    <ul aria-label={fmt.locale} role="list">
      <li>{fmt.money(1_500_000)}</li>
      <li>{fmt.percent(0.2)}</li>
      <li>{fmt.compact(2_500_000)}</li>
      <li>{fmt.month('2026-12')}</li>
      <li>{fmt.day('2026-12-05')}</li>
      <li>{fmt.duration(6)}</li>
      <li>{fmt.duration(119)}</li>
      <li>{fmt.duration(120)}</li>
      <li>{fmt.months(3)}</li>
      <li>{fmt.monthsShort(3)}</li>
      <li>{fmt.years(3)}</li>
    </ul>
  )
}

// Точный текст элементов: локаторы getByText нормализуют пробелы, а форматтеры ставят неразрывные.
function formattedValues(screen: RenderResult) {
  return screen
    .getByRole('listitem')
    .elements()
    .map((item) => item.textContent)
}

afterEach(async () => {
  await i18n.changeLanguage('ru')
})

test('binds number and date formatting to the current language', async () => {
  const screen = await render(<Formatted />)

  await expect.element(screen.getByRole('list', { name: 'ru' })).toBeVisible()
  expect(formattedValues(screen)).toStrictEqual([
    '1 500 000 сум',
    '20 %',
    '2,5 млн',
    'Декабрь 2026',
    '5 дек.',
    '6 месяцев',
    '9 лет 11 месяцев',
    '10 лет',
    '3 месяца',
    '3 мес.',
    '3 года',
  ])
})

test('formats in Uzbek after a language switch', async () => {
  const screen = await render(<Formatted />)

  await i18n.changeLanguage('uz')

  await expect.element(screen.getByRole('list', { name: 'uz' })).toBeVisible()
  expect(formattedValues(screen)).toStrictEqual([
    '1 500 000 soʻm',
    '20%',
    '2,5 mln',
    'Dekabr 2026',
    '5-dekabr',
    '6 oy',
    '9 yil 11 oy',
    '10 yil',
    '3 oy',
    '3 oy',
    '3 yil',
  ])
})
