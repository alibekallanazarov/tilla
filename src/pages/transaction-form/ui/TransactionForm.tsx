import { useRef, type BaseSyntheticEvent, type ReactNode } from 'react'

import {
  Card,
  Description,
  Form,
  Input,
  InputGroup,
  Label,
  Radio,
  RadioGroup,
  TextField,
  toggleButtonVariants,
} from '@heroui/react'
import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import { useProgressStore, XP } from '~/entities/progress'
import { CATEGORIES, useTransactionStore, type Transaction, type TransactionType } from '~/entities/transaction'

import { classNames } from '~/shared/lib/class-names'
import { monthKeyOf, todayIso } from '~/shared/lib/date'
import { formatAmountInput } from '~/shared/lib/format'
import { haptic, useMainButton } from '~/shared/lib/telegram'
import { keepAmountCaret } from '~/shared/ui/amount-field'
import { DatePickerField } from '~/shared/ui/date-picker-field'
import { FieldError } from '~/shared/ui/field-error'
import { PrimaryAction } from '~/shared/ui/screen-header'
import { Segmented } from '~/shared/ui/segmented'
import { showUndoToast } from '~/shared/ui/undo-toast'

import {
  DEFAULT_CATEGORY,
  NOTE_MAX_LENGTH,
  transactionFormSchema,
  type TransactionFormInput,
  type TransactionFormOutput,
} from '../model/schema'

interface TransactionFormProps {
  // Второстепенные действия под полями, например удаление редактируемой операции.
  children?: ReactNode
  // Дата новой операции; без неё — сегодня.
  date?: string
  onSuccess: () => void
  // Операция для редактирования; без неё создаётся новая.
  transaction?: Transaction
}

// С 9 цифр (11 знаков с пробелами) сумма крупным кеглем не помещается в поле на экране 320px: она набирается мельче,
// как в MoneyFigure.
const LONG_AMOUNT_LENGTH = 11

// Одна форма для новой операции и для редактирования сохранённой.
export function TransactionForm({ children, date, onSuccess, transaction }: Readonly<TransactionFormProps>) {
  const { t } = useTranslation()

  const { control, getValues, handleSubmit, setValue } = useForm<TransactionFormInput, unknown, TransactionFormOutput>({
    // Режим по умолчанию: ошибки появляются при отправке, дальше обновляются при вводе. Не 'onTouched': сумма
    // в фокусе с открытия, и первое же нажатие мимо (переключатель типа) пометило бы её touched и показало
    // ошибку слишком рано.
    defaultValues: transaction
      ? { ...transaction, amount: formatAmountInput(String(transaction.amount)) }
      : { amount: '', categoryId: DEFAULT_CATEGORY.expense, date: date ?? todayIso(), note: '', type: 'expense' },
    resolver: zodResolver(transactionFormSchema),
  })

  // Последняя категория каждого типа: тип, переключённый по ошибке и обратно, возвращает выбор, а не категорию
  // по умолчанию.
  const lastCategories = useRef(DEFAULT_CATEGORY)
  const type = useWatch({ control, name: 'type' })
  const categories = CATEGORIES.filter((c) => c.type === type)
  const typeOptions = [
    { label: t('addTransaction.expense'), value: 'expense' },
    { label: t('addTransaction.income'), value: 'income' },
  ] as const

  // Форма закрывается после первого сохранения; второе нажатие до закрытия (двойное касание, кнопка Main
  // Telegram) записало бы операцию ещё раз. handleSubmit вызывается в обработчике, а не при рендере:
  // так флаг читается только при отправке (react-hooks/refs).
  const isSaved = useRef(false)
  const addTransaction = useTransactionStore((s) => s.addTransaction)
  const updateTransaction = useTransactionStore((s) => s.updateTransaction)
  const removeTransaction = useTransactionStore((s) => s.removeTransaction)
  const addXp = useProgressStore((s) => s.addXp)
  const submit = (event?: BaseSyntheticEvent) =>
    handleSubmit(
      (values) => {
        if (isSaved.current) {
          return
        }

        isSaved.current = true

        if (transaction) {
          updateTransaction(transaction.id, values)

          // Правку в том же месяце видно строкой в списке бюджета, а перенесённая в другой месяц операция
          // из него пропадает: тост называет результат и даёт вернуть прежние значения.
          if (monthKeyOf(values.date) !== monthKeyOf(transaction.date)) {
            const { id, ...previous } = transaction
            showUndoToast(t('addTransaction.saved'), t('common.undo'), () => {
              updateTransaction(id, previous)
            })
          }
        } else {
          const id = addTransaction(values)
          addXp(XP.transaction)
          // Форма закрывается, а запись видна только по изменившимся суммам: тост называет результат
          // и даёт отменить его вместе с наградой.
          showUndoToast(t('addTransaction.saved'), t('common.undo'), () => {
            removeTransaction(id)
            addXp(-XP.transaction)
          })
        }

        haptic.notify('success')
        onSuccess()
      },
      () => {
        haptic.notify('error')
      },
    )(event)

  const isNative = useMainButton({ text: t('common.save') }, () => void submit())

  return (
    <Form className="flex flex-col gap-3 pb-2" onSubmit={(event) => void submit(event)} validationBehavior="aria">
      <Controller
        control={control}
        name="type"
        render={({ field }) => (
          <Segmented
            label={t('addTransaction.typeLabel')}
            onChange={(next: TransactionType) => {
              lastCategories.current = { ...lastCategories.current, [field.value]: getValues('categoryId') }
              field.onChange(next)
              setValue('categoryId', lastCategories.current[next], { shouldValidate: true })
            }}
            options={typeOptions}
            value={field.value}
          />
        )}
      />

      <Controller
        control={control}
        name="amount"
        render={({ field, fieldState }) => (
          <TextField
            // Новая операция начинается с суммы, единственного обязательного ввода; редактирование открывается
            // без клавиатуры.
            // eslint-disable-next-line jsx-a11y/no-autofocus -- причина в комментарии выше
            autoFocus={!transaction}
            fullWidth
            isInvalid={fieldState.invalid}
            name={field.name}
            onBlur={field.onBlur}
            onChange={(value) => {
              field.onChange(formatAmountInput(value))
            }}
            value={field.value}
          >
            <Label className="sr-only">{t('addTransaction.amountLabel')}</Label>
            {/* InputGroup: кольца фокуса и ошибки обводят сумму вместе с валютой. */}
            <InputGroup fullWidth>
              {/* Сумма дохода зелёная, как в списке операций: тип виден и по самой сумме. */}
              <InputGroup.Input
                // ps-1: на экране 320px длинной сумме нужен почти весь отступ слева, а ширина поля зависит от
                // системного шрифта, которым набрана валюта.
                className={classNames(
                  'min-w-0 py-3 ps-1 text-end font-display font-semibold tracking-tight tabular-nums',
                  field.value.length >= LONG_AMOUNT_LENGTH ? 'text-2xl' : 'text-figure',
                  type === 'income' && 'text-success-soft-foreground',
                )}
                // Метка для RootLayout: при открытии экрана фокус ставится сюда, а не на заголовок.
                data-autofocus={transaction ? undefined : true}
                enterKeyHint="done"
                inputMode="numeric"
                onChange={keepAmountCaret}
                placeholder="0"
                ref={field.ref}
              />
              {/* Валюта уже названа в подписи поля. */}
              <InputGroup.Suffix aria-hidden className="text-xl font-medium text-muted">
                {t('common.currency')}
              </InputGroup.Suffix>
            </InputGroup>
            <FieldError message={fieldState.error?.message} />
          </TextField>
        )}
      />

      {/* Плитки категорий — радиокнопки (см. Segmented); подпись, ошибку и подсказку React Aria связывает
          с группой сам. */}
      <Controller
        control={control}
        name="categoryId"
        render={({ field, fieldState }) => (
          <RadioGroup
            className="flex flex-col gap-2"
            isInvalid={fieldState.invalid}
            name={field.name}
            onChange={(next) => {
              const category = categories.find((item) => item.id === next)

              if (category) {
                haptic.selection()
                field.onChange(category.id)
              }
            }}
            value={field.value}
          >
            <Label className="px-1 text-muted">{t('addTransaction.category')}</Label>
            <div className="grid grid-cols-3 gap-2">
              {categories.map((category) => (
                <Radio className="flex" key={category.id} value={category.id}>
                  <Radio.Content
                    className={classNames(
                      toggleButtonVariants({ fullWidth: true }),
                      // text-center: у <label>, в отличие от <button>, перенесённая подпись не по центру.
                      'h-auto flex-col gap-1.5 rounded-2xl px-1.5 py-3 text-center text-xs whitespace-normal',
                    )}
                  >
                    <category.icon aria-hidden className="size-6" />
                    {t(`categories.${category.id}`)}
                  </Radio.Content>
                </Radio>
              ))}
            </div>
            <FieldError message={fieldState.error?.message} />
            {/* Подсказка в DOM всегда, пустая скрыта: React Aria связывает её с группой (aria-describedby),
                только если она есть при первой отрисовке. Пополнение цели записывается операцией «Сбережения»,
                но дальше они независимы (удаление цели операции сохраняет): подсказка говорит, что правка операции
                накопления цели не меняет. Категория берётся из поля, а не подпиской формы: её выбор перерисовывает
                только плитки, а не всю форму со списками даты. */}
            <Description className="px-1 empty:hidden">
              {field.value === 'savings' ? t('addTransaction.savingsHint') : null}
            </Description>
          </RadioGroup>
        )}
      />

      <Card className="gap-4">
        <Controller
          control={control}
          name="note"
          render={({ field, fieldState }) => (
            <TextField
              fullWidth
              isInvalid={fieldState.invalid}
              maxLength={NOTE_MAX_LENGTH}
              name={field.name}
              onBlur={field.onBlur}
              onChange={field.onChange}
              value={field.value}
              variant="secondary"
            >
              <Label>{t('addTransaction.note')}</Label>
              <Input placeholder={t('common.optional')} ref={field.ref} />
              {/* Счётчик, как в документации TextField: иначе ввод сверх maxLength молча обрезается. */}
              <Description className="tabular-nums">
                {field.value.length}/{NOTE_MAX_LENGTH}
              </Description>
              <FieldError message={fieldState.error?.message} />
            </TextField>
          )}
        />
        <Controller
          control={control}
          name="date"
          render={({ field, fieldState }) => (
            <DatePickerField
              errorMessage={fieldState.error?.message}
              isInvalid={fieldState.invalid}
              label={t('addTransaction.date')}
              max={todayIso()}
              onBlur={field.onBlur}
              onChange={field.onChange}
              ref={field.ref}
              value={field.value}
            />
          )}
        />
      </Card>

      {children}
      <PrimaryAction isNative={isNative} text={t('common.save')} type="submit" />
    </Form>
  )
}
