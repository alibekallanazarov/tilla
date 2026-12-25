import { useId, useImperativeHandle, useRef, type Ref } from 'react'

import { Label, ListBox, Select } from '@heroui/react'
import { useTranslation } from 'react-i18next'

import { useFormatters } from '~/shared/config'
import { formatMonthName, MONTH_KEY_PATTERN } from '~/shared/lib/date'
import { useValidationMessage } from '~/shared/ui/field-error'

type MonthPart = 'month' | 'year'

interface MonthPickerFieldProps {
  // Сообщение об ошибке из Zod (ключ i18n).
  errorMessage?: string
  isInvalid?: boolean
  label: string
  // Самый ранний месяц, который можно выбрать, YYYY-MM.
  min: string
  onBlur?: () => void
  onChange: (value: string) => void
  // Для field.ref из React Hook Form: при ошибке форма переводит фокус на первый список.
  ref?: Ref<{ focus: () => void }>
  // Месяц YYYY-MM; пустая строка, пока месяц не выбран.
  value: string
  // Сколько лет, начиная с года `min`, предлагает список годов.
  years: number
}

const MONTHS_IN_YEAR = 12

interface YearMonth {
  month: number
  year: number
}

// Месяц двумя списками, месяц и год, как дата в DatePickerField: в одном списке месяцев на десятки лет вперёд
// нужный трудно найти. Названия месяцев — из date-fns, как в DatePickerField.
export function MonthPickerField({
  errorMessage,
  isInvalid,
  label,
  min,
  onBlur,
  onChange,
  ref,
  value,
  years,
}: Readonly<MonthPickerFieldProps>) {
  const { t } = useTranslation()
  const fmt = useFormatters()

  const minValue = toYearMonth(min)
  // Месяц раньше самого раннего не выбран: среди вариантов его нет (прошедший месяц сохранённой записи).
  const selected = MONTH_KEY_PATTERN.test(value) && value >= min ? toYearMonth(value) : null
  // Пока месяц не выбран, первый выбор в любом списке достраивает его от самого раннего месяца.
  const base = selected ?? minValue
  const isMinYear = base.year === minValue.year

  const handleChange = (part: MonthPart, partValue: number): void => {
    const next = { ...base, [part]: partValue }
    // Месяц раньше самого раннего заменяется им: в году самого раннего месяца прошлых месяцев нет в списке.
    const isBeforeMin = next.year === minValue.year && next.month < minValue.month

    onChange(toMonthKey(isBeforeMin ? minValue : next))
  }

  const groupRef = useRef<HTMLDivElement>(null)
  useImperativeHandle(ref, () => ({
    focus: () => {
      groupRef.current?.querySelector('button')?.focus()
    },
  }))

  const errorId = useId()
  const error = useValidationMessage(errorMessage)
  const partSelect = (part: MonthPart, options: readonly number[], text: (option: number) => string = String) => (
    <Select
      // Ошибка связана с каждым списком: описание группы скринридеры при переходе в неё обычно не читают.
      aria-describedby={error ? errorId : undefined}
      aria-label={t(`common.${part}`)}
      fullWidth
      isInvalid={isInvalid}
      // Переход между списками — ещё не уход из поля: иначе ошибка появилась бы, пока месяц выбирают.
      onBlur={(event) => {
        if (!groupRef.current?.contains(event.relatedTarget)) {
          onBlur?.()
        }
      }}
      onChange={(key) => {
        if (key !== null) {
          handleChange(part, Number(key))
        }
      }}
      placeholder={t(`common.${part}`)}
      value={selected ? selected[part] : null}
      variant="secondary"
    >
      <Select.Trigger>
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
    // Два списка — одно поле: подпись связана с группой через aria-labelledby, ошибка — с каждым списком.
    <div aria-labelledby={labelId} className="flex flex-col gap-1" ref={groupRef} role="group">
      {/* Label HeroUI вне поля React Aria — обычный <label> со стилями подписи: с группой его связывает id,
          а об ошибке он узнаёт только из isInvalid. */}
      <Label id={labelId} isInvalid={isInvalid}>
        {label}
      </Label>
      {/* Порядок как в записи месяца на обоих языках: «Декабрь 2026», «Dekabr 2026». Месяц длиннее года. */}
      <div className="grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-2">
        {partSelect('month', range(isMinYear ? minValue.month : 1, MONTHS_IN_YEAR), (month) =>
          formatMonthName(month, fmt.locale),
        )}
        {/* Сначала ближайшие годы: месяц выбирают в будущем. */}
        {partSelect('year', range(minValue.year, minValue.year + years - 1))}
      </div>
      {/* Компонентом ошибку не показать (см. DatePickerField): FieldError работает только внутри поля React Aria. */}
      {error ? (
        // eslint-disable-next-line no-restricted-syntax -- причина в комментарии выше
        <p className="error-message" id={errorId}>
          {error}
        </p>
      ) : null}
    </div>
  )
}

// Числа от `from` до `to` включительно.
function range(from: number, to: number): number[] {
  return Array.from({ length: to - from + 1 }, (_, i) => from + i)
}

function toMonthKey({ month, year }: YearMonth): string {
  return `${String(year)}-${String(month).padStart(2, '0')}`
}

// Год и номер месяца из ключа YYYY-MM.
function toYearMonth(monthKey: string): YearMonth {
  return { month: Number(monthKey.slice(5)), year: Number(monthKey.slice(0, 4)) }
}
