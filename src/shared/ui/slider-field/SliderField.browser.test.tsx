import { useState } from 'react'

import { I18nProvider } from '@heroui/react'
import { assert, expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'

import { haptic } from '~/shared/lib/telegram'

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

// Дорожка тоньше пальца: нажатие принимает область 44px вокруг неё (слой components в src/app/styles/index.css).
test('accepts a tap next to the thin track', async () => {
  const screen = await render(<MonthsSlider />)
  const track = screen.container.querySelector('[data-slot="slider-track"]')
  assert(track instanceof HTMLElement)

  await userEvent.click(track, { position: { x: track.clientWidth / 2, y: -10 } })

  // Середина шкалы от 3 до 240 с шагом 3.
  await expect.element(screen.getByRole('slider', { name: 'Muddat' })).toHaveAttribute('aria-valuetext', '123 oy')
})

// По краям дорожки у HeroUI прозрачные рамки по 12px, на них лежит половина бегунка: область нажатия покрывает и их.
test('accepts a tap next to the end of the track', async () => {
  const screen = await render(<MonthsSlider />)
  const track = screen.container.querySelector('[data-slot="slider-track"]')
  assert(track instanceof HTMLElement)

  // Отсчёт — от внутреннего края рамки: точка лежит над рамкой, выше видимой дорожки.
  await userEvent.click(track, { position: { x: -10, y: -8 } })

  await expect.element(screen.getByRole('slider', { name: 'Muddat' })).toHaveAttribute('aria-valuetext', '3 oy')
})

// Отклик selectionChanged — только для смены выбора (https://core.telegram.org/bots/webapps#hapticfeedback).
test('gives haptic feedback only when the value changes', async () => {
  const selection = vi.spyOn(haptic, 'selection')
  const screen = await render(<MonthsSlider />)
  await userEvent.tab()

  await userEvent.keyboard('{End}')
  await expect.element(screen.getByRole('slider', { name: 'Muddat' })).toHaveAttribute('aria-valuetext', '240 oy')
  expect(selection).toHaveBeenCalledOnce()

  await userEvent.keyboard('{End}{ArrowRight}')

  expect(selection).toHaveBeenCalledOnce()
})
