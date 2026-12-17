import { useState } from 'react'

import { I18nProvider } from '@heroui/react'
import { expect, test } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'

import { SliderField } from './SliderField'

function MonthsSlider() {
  const [value, setValue] = useState(24)

  return (
    <SliderField
      format={(count) => `${String(count)} oy`}
      label="Muddat"
      max={240}
      min={3}
      onChange={setValue}
      step={3}
      value={value}
    />
  )
}

// В данных Intl нет узбекских названий единиц: значение с единицей озвучивалось бы на языке браузера.
test('announces the value in the app language, not the browser one', async () => {
  const screen = await render(
    <I18nProvider locale="uz-Latn">
      <MonthsSlider />
    </I18nProvider>,
  )
  const slider = screen.getByRole('slider', { name: 'Muddat' })

  await expect.element(slider).toHaveAttribute('aria-valuetext', '24 oy')

  await userEvent.tab()
  await expect.element(slider).toHaveFocus()

  await userEvent.keyboard('{ArrowRight}')

  await expect.element(slider).toHaveAttribute('aria-valuetext', '27 oy')
})
