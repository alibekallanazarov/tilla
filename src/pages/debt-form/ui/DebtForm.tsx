import { useRef, type BaseSyntheticEvent } from 'react'

import { Card, Description, Form, Input, Label, ListBox, Select, TextField } from '@heroui/react'
import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import { DEBT_TYPES, MAX_PAYMENT_DAY, useDebtStore, type Debt } from '~/entities/debt'

import { useFormatters } from '~/shared/config'
import { monthKeyOf, shiftMonth, todayIso } from '~/shared/lib/date'
import { formatAmountInput } from '~/shared/lib/format'
import { haptic, useMainButton } from '~/shared/lib/telegram'
import { keepAmountCaret } from '~/shared/ui/amount-field'
import { FieldError } from '~/shared/ui/field-error'
import { MonthPickerField } from '~/shared/ui/month-picker-field'
import { PrimaryAction } from '~/shared/ui/screen-header'
import { Segmented } from '~/shared/ui/segmented'

import {
  debtFormSchema,
  LENDER_MAX_LENGTH,
  PAYMENTS_STARTED,
  type DebtFormInput,
  type DebtFormOutput,
} from '../model/schema'

// Годы для месяца последнего платежа: текущий и ещё 30, как самая долгая ипотека. Новая ипотека на 30 лет с первым
// платежом в следующем месяце заканчивается через 30 лет.
const END_MONTH_YEARS = 31
const PAYMENT_DAYS = Array.from({ length: MAX_PAYMENT_DAY }, (_, i) => {
  const day = String(i + 1)

  return { id: day, text: day }
})
// Сколько следующих месяцев предлагает поле первого платежа.
const START_MONTHS = 12

interface DebtFormProps {
  // Долг для редактирования; без него создаётся новый.
  debt?: Debt
  // Условия нового долга, например из калькулятора кредита.
  draft?: Partial<Pick<Debt, 'endMonth' | 'payment' | 'rate' | 'startMonth' | 'type'>>
  // id сохранённого долга: по нему экран создания отменяет его в тосте.
  onSuccess: (debtId: string) => void
}

// Одна форма для нового долга и для редактирования сохранённого.
export function DebtForm({ debt, draft, onSuccess }: Readonly<DebtFormProps>) {
  const { t } = useTranslation()
  const fmt = useFormatters()
  const currentMonth = monthKeyOf(todayIso())
  const startOptions = [
    { id: PAYMENTS_STARTED, text: t('debts.paymentsStarted') },
    ...Array.from({ length: START_MONTHS }, (_, i) => {
      const month = shiftMonth(currentMonth, i + 1)

      return { id: month, text: fmt.month(month) }
    }),
  ]

  // Чего нет ни в долге, ни в условиях, остаётся пустым: это берут из договора, а не угадывают. Кроме первого
  // платежа: большинство записанных долгов уже платят.
  const initial: Partial<Debt> = debt ?? draft ?? {}
  const { control, formState, handleSubmit, trigger } = useForm<DebtFormInput, unknown, DebtFormOutput>({
    defaultValues: {
      // Прошедший месяц поле показывает невыбранным, а схема при сохранении просит этот или более поздний.
      endMonth: initial.endMonth ?? '',
      lender: initial.lender ?? '',
      payment: formatAmountInput(String(initial.payment ?? '')),
      paymentDay: String(initial.paymentDay ?? ''),
      rate: initial.rate ? fmt.decimal(initial.rate) : '',
      // Месяца не из вариантов поле не показало бы, а долг сохранился бы с ним. Наступивший месяц первого платежа
      // (платежи уже идут) и месяц позже вариантов (условия из адреса, часы перевели назад) заменяет вариант
      // по умолчанию.
      startMonth: startOptions.find(({ id }) => id === initial.startMonth)?.id ?? PAYMENTS_STARTED,
      type: initial.type ?? 'credit',
    },
    // Ошибки появляются после ухода из поля или при отправке, дальше обновляются при вводе.
    mode: 'onTouched',
    resolver: zodResolver(debtFormSchema),
  })
  const submitText = debt ? t('common.save') : t('debts.add')

  // Второе нажатие до закрытия формы (двойное касание, кнопка Main Telegram) создало бы долг ещё раз (как в GoalForm).
  const isSaved = useRef(false)
  const addDebt = useDebtStore((s) => s.addDebt)
  const updateDebt = useDebtStore((s) => s.updateDebt)
  const submit = (event?: BaseSyntheticEvent) =>
    handleSubmit(
      (values) => {
        if (isSaved.current) {
          return
        }

        isSaved.current = true
        let debtId = debt?.id

        if (debtId) {
          updateDebt(debtId, values)
        } else {
          debtId = addDebt(values)
        }

        haptic.notify('success')
        onSuccess(debtId)
      },
      () => {
        haptic.notify('error')
      },
    )(event)

  const isNative = useMainButton({ text: submitText }, () => void submit())

  const selectField = (
    name: 'paymentDay' | 'startMonth',
    label: string,
    options: readonly { id: string; text: string }[],
    placeholder: string,
  ) => (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Select
          fullWidth
          isInvalid={fieldState.invalid}
          name={field.name}
          onBlur={field.onBlur}
          onChange={(key) => {
            if (key !== null) {
              field.onChange(String(key))
            }
          }}
          placeholder={placeholder}
          value={field.value}
          variant="secondary"
        >
          <Label>{label}</Label>
          <Select.Trigger ref={field.ref}>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              {options.map(({ id, text }) => (
                <ListBox.Item id={id} key={id} textValue={text}>
                  {text}
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>
          <FieldError message={fieldState.error?.message} />
        </Select>
      )}
    />
  )

  // Ошибка первого платежа зависит и от месяца последнего, поэтому при его изменении первый проверяется заново: после
  // ухода из поля последнего ошибка может появиться, а при выборе — только исчезнуть (как накопления в GoalForm).
  // Месяц и год выбирают по очереди, и до выбора второго ошибка была бы преждевременной. Состояние формы читается при
  // рендере: так React Hook Form подписывает на него компонент, иначе обработчик видел бы устаревшее.
  const { errors, touchedFields } = formState

  return (
    <Form className="flex flex-col gap-3 pb-2" onSubmit={(event) => void submit(event)} validationBehavior="aria">
      <Controller
        control={control}
        name="type"
        render={({ field }) => (
          <Segmented
            // Четыре вида в ряд не помещаются на экране 320px: сетка 2 × 2.
            columns={2}
            label={t('debts.typeLabel')}
            onChange={field.onChange}
            options={DEBT_TYPES.map((type) => ({ label: t(`debts.types.${type}`), value: type }))}
            value={field.value}
          />
        )}
      />
      <Card className="gap-4">
        <Controller
          control={control}
          name="lender"
          render={({ field, fieldState }) => (
            <TextField
              fullWidth
              isInvalid={fieldState.invalid}
              maxLength={LENDER_MAX_LENGTH}
              name={field.name}
              onBlur={field.onBlur}
              onChange={field.onChange}
              value={field.value}
              variant="secondary"
            >
              <Label>{t('debts.lender')}</Label>
              <Input placeholder={t('debts.lenderPlaceholder')} ref={field.ref} />
              {/* Счётчик, как у названия цели: иначе ввод сверх maxLength молча обрезается. */}
              <Description className="tabular-nums">
                {field.value.length}/{LENDER_MAX_LENGTH}
              </Description>
              <FieldError message={fieldState.error?.message} />
            </TextField>
          )}
        />
        <Controller
          control={control}
          name="payment"
          render={({ field, fieldState }) => (
            <TextField
              fullWidth
              isInvalid={fieldState.invalid}
              name={field.name}
              onBlur={field.onBlur}
              onChange={(value) => {
                field.onChange(formatAmountInput(value))
              }}
              value={field.value}
              variant="secondary"
            >
              <Label>{t('debts.payment')}</Label>
              <Input inputMode="numeric" onChange={keepAmountCaret} ref={field.ref} />
              <FieldError message={fieldState.error?.message} />
            </TextField>
          )}
        />
        {/* placeholder — строка приложения: иначе пустое поле показало бы строку React Aria, а узбекской у него нет.
            Месяц первого платежа пропадает из вариантов, если наступил при открытой форме: платежи уже идут. */}
        {selectField('paymentDay', t('debts.paymentDay'), PAYMENT_DAYS, t('common.day'))}
        {selectField('startMonth', t('debts.startMonth'), startOptions, t('debts.paymentsStarted'))}
        <Controller
          control={control}
          name="endMonth"
          render={({ field, fieldState }) => (
            <MonthPickerField
              errorMessage={fieldState.error?.message}
              isInvalid={fieldState.invalid}
              label={t('debts.endMonth')}
              min={currentMonth}
              onBlur={() => {
                field.onBlur()

                if (touchedFields.startMonth) {
                  void trigger('startMonth')
                }
              }}
              onChange={(month) => {
                field.onChange(month)

                if (errors.startMonth) {
                  void trigger('startMonth')
                }
              }}
              ref={field.ref}
              value={field.value}
              years={END_MONTH_YEARS}
            />
          )}
        />
        <Controller
          control={control}
          name="rate"
          render={({ field, fieldState }) => (
            <TextField
              fullWidth
              isInvalid={fieldState.invalid}
              name={field.name}
              onBlur={field.onBlur}
              onChange={field.onChange}
              value={field.value}
              variant="secondary"
            >
              <Label>{t('debts.rate')}</Label>
              <Input inputMode="decimal" placeholder={t('common.optional')} ref={field.ref} />
              <FieldError message={fieldState.error?.message} />
            </TextField>
          )}
        />
      </Card>
      <PrimaryAction isNative={isNative} text={submitText} type="submit" />
    </Form>
  )
}
