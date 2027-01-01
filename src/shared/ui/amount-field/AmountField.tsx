import { memo, useState } from 'react'

import { Description, FieldError, Input, Label, TextField } from '@heroui/react'
import { useTranslation } from 'react-i18next'

import { formatAmountInput } from '~/shared/lib/format'

import { keepAmountCaret } from './keepAmountCaret'

interface AmountFieldProps {
  // Без единицы измерения: «, сум» добавляет само поле.
  label: string
  max: number
  min: number
  onChange: (value: number) => void
  value: number
}

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value))

// Денежная сумма в калькуляторе, которую вводят точно. Слайдер на телефоне так не умеет: на диапазоне
// 1 млн–1 млрд сумов один пиксель дорожки равен нескольким миллионам. Поле такое же, как в формах:
// TextField с разрядами от `formatAmountInput`, а не NumberField, у которого группировка зависит от данных
// локали в WebView (см. shared/lib/format). Результат обновляется при вводе; пустое значение или значение
// вне диапазона исправляется при уходе из поля и по клавише Enter, поэтому диапазон показан под полем.
function AmountFieldView({ label, max, min, onChange, value }: Readonly<AmountFieldProps>) {
  const { t } = useTranslation()
  const [text, setText] = useState(() => formatAmountInput(String(value)))
  const typed = Number(text.replaceAll(' ', ''))
  // Сумма больше максимума: результат посчитан по максимуму, поле должно сказать об этом сразу. Меньше
  // минимума — нет: новые цифры её увеличат, а ошибка на каждой цифре мешала бы вводу.
  const isOverMax = typed > max
  const maxText = formatAmountInput(String(max))
  // Результат уже посчитан по сумме в диапазоне: поле показывает её же.
  const showValue = (): void => {
    setText(formatAmountInput(String(value)))
  }

  return (
    <TextField
      fullWidth
      isInvalid={isOverMax}
      onBlur={showValue}
      onChange={(next) => {
        const formatted = formatAmountInput(next)
        setText(formatted)

        if (formatted !== '') {
          onChange(clamp(Number(formatted.replaceAll(' ', '')), min, max))
        }
      }}
      value={text}
      variant="secondary"
    >
      <Label className="text-muted">
        {label}, {t('common.currency')}
      </Label>
      <Input
        className="font-semibold tabular-nums"
        enterKeyHint="done"
        inputMode="numeric"
        onChange={keepAmountCaret}
        // «Готово» на экранной клавиатуре скрывает её, но фокус остаётся в поле: сумма исправляется, как при уходе.
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            showValue()
          }
        }}
      />
      <Description className="tabular-nums">
        {formatAmountInput(String(min))} – {maxText}
      </Description>
      {/* Ошибка появляется при вводе, а при уходе из поля исчезает вместе с исправленной суммой: без роли скринридер
          её не прочитал бы (WCAG 4.1.3). Роль на вложенном элементе: FieldError свою роль в DOM не передаёт. */}
      <FieldError>
        <span role="alert">{t('common.amountMax', { max: maxText })}</span>
      </FieldError>
    </TextField>
  )
}

// memo: поле не перерисовывается на каждом шаге слайдера рядом (см. SliderField), поэтому onChange передаётся
// с постоянной ссылкой.
export const AmountField = memo(AmountFieldView)
