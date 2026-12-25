import { useId, useImperativeHandle, useRef, type Ref } from 'react'

import { Label, ListBox, Select } from '@heroui/react'
import { getLocalTimeZone, parseDate, today, type CalendarDate } from '@internationalized/date'
import { useTranslation } from 'react-i18next'

import { useFormatters } from '~/shared/config'
import { formatMonthName } from '~/shared/lib/date'
import { useValidationMessage } from '~/shared/ui/field-error'

type DatePart = 'day' | 'month' | 'year'

interface DatePickerFieldProps {
  // Сообщение об ошибке из Zod (ключ i18n).
  errorMessage?: string
  isInvalid?: boolean
  label: string
  // Самая поздняя дата, которую можно выбрать, в формате ISO.
  max?: string
  onBlur?: () => void
  onChange: (value: string) => void
  // Для field.ref из React Hook Form: при ошибке форма переводит фокус на первый список.
  ref?: Ref<{ focus: () => void }>
  // Дата в формате ISO, YYYY-MM-DD; пустая строка, пока дата не выбрана.
  value: string
}

// Сколько лет назад (и вперёд, если самая поздняя дата не задана) предлагает список годов.
const YEAR_SPAN = 10
const MONTHS_IN_YEAR = 12

// Числа от 1 до `length`.
const range = (length: number): number[] => Array.from({ length }, (_, i) => i + 1)

// Дата тремя списками: день, месяц, год, одинаково на обоих языках. Не DatePicker HeroUI: узбекских строк
// у React Aria нет, а в данных Intl браузера нет узбекских названий месяцев («M12») и дней недели, поэтому
// календарь вышел бы на английском. Названия месяцев — из date-fns.
export function DatePickerField({
  errorMessage,
  isInvalid,
  label,
  max,
  onBlur,
  onChange,
  ref,
  value,
}: Readonly<DatePickerFieldProps>) {
  const { t } = useTranslation()
  const fmt = useFormatters()

  const maxValue = toCalendarDate(max)
  const selected = toCalendarDate(value)
  const currentDate = today(getLocalTimeZone())
  // Пока дата не выбрана, первый выбор в любом списке достраивает её от самой поздней даты или от сегодня.
  const base = selected ?? maxValue ?? currentDate
  const isMaxYear = base.year === maxValue?.year
  const lastYear = maxValue?.year ?? currentDate.year + YEAR_SPAN
  const firstYear = Math.min(base.year, currentDate.year - YEAR_SPAN)

  const handleChange = (part: DatePart, partValue: number): void => {
    // set() сам уменьшает день до длины месяца: 31 марта → 30 апреля.
    const next = base.set({ [part]: partValue })

    onChange((maxValue && next.compare(maxValue) > 0 ? maxValue : next).toString())
  }

  const groupRef = useRef<HTMLDivElement>(null)
  useImperativeHandle(ref, () => ({
    focus: () => {
      groupRef.current?.querySelector('button')?.focus()
    },
  }))

  const errorId = useId()
  const error = useValidationMessage(errorMessage)
  const partSelect = (part: DatePart, options: readonly number[], text: (option: number) => string = String) => (
    <Select
      // Ошибка связана с каждым списком: описание группы скринридеры при переходе в неё обычно не читают.
      aria-describedby={error ? errorId : undefined}
      aria-label={t(`common.${part}`)}
      fullWidth
      isInvalid={isInvalid}
      onBlur={onBlur}
      onChange={(key) => {
        if (key !== null) {
          handleChange(part, Number(key))
        }
      }}
      placeholder={t(`common.${part}`)}
      value={selected ? selected[part] : null}
      variant="secondary"
    >
      {/* Три списка в ряд на экране 320px: подписи нужно место, которое занимает отступ по умолчанию. */}
      <Select.Trigger className="px-2">
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          {options.map((option) => (
            <ListBox.Item id={option} key={option} textValue={text(option)}>
              {text(option)}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  )

  const labelId = useId()

  return (
    // Три списка — одно поле: подпись связана с группой через aria-labelledby, ошибка — с каждым списком.
    <div aria-labelledby={labelId} className="flex flex-col gap-1" ref={groupRef} role="group">
      {/* Label HeroUI вне поля React Aria — обычный <label> со стилями подписи: с группой его связывает id,
          а об ошибке он узнаёт только из isInvalid. */}
      <Label id={labelId} isInvalid={isInvalid}>
        {label}
      </Label>
      {/* Порядок как в записи даты на обоих языках: «5 декабря 2026», «5-dekabr 2026».
          Ширина колонок — по длине значений. */}
      <div className="grid grid-cols-[minmax(0,5fr)_minmax(0,9fr)_minmax(0,7fr)] gap-2">
        {partSelect(
          'day',
          range(isMaxYear && base.month === maxValue.month ? maxValue.day : base.calendar.getDaysInMonth(base)),
        )}
        {partSelect('month', range(isMaxYear ? maxValue.month : MONTHS_IN_YEAR), (month) =>
          formatMonthName(month, fmt.locale),
        )}
        {/* Сначала последние годы: дату операции обычно выбирают недавнюю. */}
        {partSelect(
          'year',
          range(lastYear - firstYear + 1).map((offset) => lastYear + 1 - offset),
        )}
      </div>
      {/* Компонентом ошибку не показать: FieldError работает только внутри поля React Aria, а ErrorMessage
          без родительского компонента React Aria (слот errorMessage) ничего не рендерит (исходник HeroUI). */}
      {error ? (
        // eslint-disable-next-line no-restricted-syntax -- причина в комментарии выше
        <p className="error-message" id={errorId}>
          {error}
        </p>
      ) : null}
    </div>
  )
}

function toCalendarDate(iso: string | undefined): CalendarDate | null {
  if (!iso) {
    return null
  }

  try {
    return parseDate(iso)
  } catch {
    return null
  }
}
