import { Radio, RadioGroup, toggleButtonVariants } from '@heroui/react'

import { classNames } from '~/shared/lib/class-names'
import { haptic } from '~/shared/lib/telegram'

interface SegmentedProps<T extends string> {
  // Варианты в две колонки вместо ряда: четыре варианта в ряд не помещаются на экране 320px.
  columns?: 2
  label: string
  onChange: (value: T) => void
  // lang — язык подписи, если он отличается от языка интерфейса (WCAG 3.1.2).
  options: readonly { label: string; lang?: string; value: T }[]
  value: T
}

// Один вариант из нескольких: RadioGroup из HeroUI по шаблону радиогруппы (WAI-ARIA APG): Tab попадает
// на выбранный вариант, стрелки выбирают соседний. Вариант выглядит как кнопка-переключатель HeroUI
// (toggleButtonVariants): выбранный — целая «пилюля», как плитки категорий.
export function Segmented<T extends string>({ columns, label, onChange, options, value }: Readonly<SegmentedProps<T>>) {
  return (
    <RadioGroup
      aria-label={label}
      className={classNames('gap-1', columns === 2 ? 'grid grid-cols-2' : 'flex')}
      onChange={(next) => {
        const option = options.find((item) => item.value === next)

        if (option) {
          haptic.selection()
          onChange(option.value)
        }
      }}
      orientation="horizontal"
      value={value}
    >
      {options.map((option) => (
        <Radio className="flex-1" key={option.value} value={option.value}>
          <Radio.Content className={toggleButtonVariants({ fullWidth: true, size: 'lg' })}>
            {option.lang ? <span lang={option.lang}>{option.label}</span> : option.label}
          </Radio.Content>
        </Radio>
      ))}
    </RadioGroup>
  )
}
