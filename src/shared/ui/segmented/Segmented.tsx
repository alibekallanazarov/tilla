import { Radio, RadioGroup, toggleButtonVariants } from '@heroui/react'

import { haptic } from '~/shared/lib/telegram'

interface SegmentedProps<T extends string> {
  label: string
  onChange: (value: T) => void
  // lang — язык подписи, если он отличается от языка интерфейса (WCAG 3.1.2).
  options: readonly { label: string; lang?: string; value: T }[]
  value: T
}

// Один вариант из нескольких: RadioGroup из HeroUI по шаблону радиогруппы (WAI-ARIA APG): Tab попадает
// на выбранный вариант, стрелки выбирают соседний. Вариант выглядит как кнопка-переключатель HeroUI
// (toggleButtonVariants): выбранный — целая «пилюля», как плитки категорий.
export function Segmented<T extends string>({ label, onChange, options, value }: Readonly<SegmentedProps<T>>) {
  return (
    <RadioGroup
      aria-label={label}
      className="flex gap-1"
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
