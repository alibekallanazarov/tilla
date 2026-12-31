import { memo, useLayoutEffect, useRef } from 'react'

import { Label, Slider } from '@heroui/react'

import { haptic } from '~/shared/lib/telegram'

interface SliderFieldProps {
  // Видимое значение в числовом формате приложения.
  format: (value: number) => string
  label: string
  max: number
  min: number
  onChange: (value: number) => void
  step: number
  value: number
  // Как скринридер озвучивает значение (aria-valuetext), если не так, как видимое (без сокращений).
  valueText?: (value: number) => string
}

// Slider из HeroUI с подписью и текущим значением.
function SliderFieldView({
  format,
  label,
  max,
  min,
  onChange,
  step,
  value,
  valueText = format,
}: Readonly<SliderFieldProps>) {
  // React Aria строит aria-valuetext через Intl, а в его данных нет узбекских названий единиц («24 months»
  // вместо «24 oy»). Своего текста слайдер не принимает: текст ставится на поле после каждой отрисовки.
  const inputRef = useRef<HTMLInputElement>(null)
  const text = valueText(value)

  useLayoutEffect(() => {
    inputRef.current?.setAttribute('aria-valuetext', text)
  })

  return (
    <Slider
      className="w-full"
      maxValue={max}
      minValue={min}
      onChange={(next) => {
        // Массив приходит только от слайдера с двумя бегунками. То же значение React Aria повторно не сообщает.
        if (typeof next === 'number') {
          haptic.selection()
          onChange(next)
        }
      }}
      step={step}
      value={value}
    >
      <Label className="text-muted">{label}</Label>
      <Slider.Output className="font-semibold tabular-nums">{format(value)}</Slider.Output>
      <Slider.Track>
        <Slider.Fill />
        <Slider.Thumb inputRef={inputRef} />
      </Slider.Track>
    </Slider>
  )
}

// memo: калькулятор перерисовывается на каждом шаге любого слайдера, а поле с прежними значением, подписью
// и функциями — нет (на среднем телефоне это около половины времени шага). Поэтому format, onChange и valueText
// передаются с постоянной ссылкой.
export const SliderField = memo(SliderFieldView)
