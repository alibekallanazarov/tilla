import { useRef, type BaseSyntheticEvent, type ReactNode } from 'react'

import {
  Alert,
  Card,
  Description,
  Form,
  Header,
  Input,
  Label,
  ListBox,
  Radio,
  RadioGroup,
  Select,
  TextField,
  toggleButtonVariants,
} from '@heroui/react'
import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { Trans, useTranslation } from 'react-i18next'

import { GOAL_ICON_IDS, GOAL_ICONS, monthlyNeeded, useGoalStore, type Goal, type GoalIconId } from '~/entities/goal'
import { useProgressStore, XP } from '~/entities/progress'

import { useFormatters } from '~/shared/config'
import { classNames } from '~/shared/lib/class-names'
import { monthKeyOf, shiftMonth, todayIso } from '~/shared/lib/date'
import { formatAmountInput } from '~/shared/lib/format'
import { haptic, useMainButton } from '~/shared/lib/telegram'
import { amountSchema, optionalAmountSchema } from '~/shared/lib/validation'
import { keepAmountCaret } from '~/shared/ui/amount-field'
import { FieldError } from '~/shared/ui/field-error'
import { PrimaryAction } from '~/shared/ui/screen-header'

import { goalFormSchema, TITLE_MAX_LENGTH, type GoalFormInput, type GoalFormOutput } from '../model/schema'

const DEFAULT_GOAL_MONTHS = 12
// Варианты срока: ближайшие 10 лет по месяцам. Это список месяцев, потому что у компонентов дат React Aria
// (а значит, и HeroUI) нет точности до месяца; названия месяцев идут в языке приложения, в отличие от
// нативного поля month.
const DEADLINE_HORIZON_MONTHS = 120
// Год в ключе месяца YYYY-MM.
const YEAR_LENGTH = 4

interface GoalFormProps {
  // Цель для редактирования; без неё создаётся новая.
  goal?: Goal
  // Иконка новой цели, например из совета на главной; название берётся по ней.
  icon?: GoalIconId
  onSuccess: () => void
}

// Одна форма для новой цели и для редактирования сохранённой. Накопления сохранённой цели меняются пополнением.
export function GoalForm({ goal, icon, onSuccess }: Readonly<GoalFormProps>) {
  const { t } = useTranslation()
  const fmt = useFormatters()
  const currentMonth = monthKeyOf(todayIso())
  const deadlineMonths = Array.from({ length: DEADLINE_HORIZON_MONTHS }, (_, i) => shiftMonth(currentMonth, i + 1))
  // Месяцы собраны в разделы по годам: в сплошном списке из 120 строк год трудно найти.
  const deadlineYears = new Map<string, string[]>()
  for (const month of deadlineMonths) {
    const year = month.slice(0, YEAR_LENGTH)
    deadlineYears.set(year, [...(deadlineYears.get(year) ?? []), month])
  }

  const { control, formState, getFieldState, handleSubmit, trigger } = useForm<GoalFormInput, unknown, GoalFormOutput>({
    defaultValues: goal
      ? {
          // Прошедшего срока нет среди вариантов: поле открывается пустым и просит новый.
          deadline: goal.deadline > currentMonth ? goal.deadline : '',
          icon: goal.icon,
          // При редактировании не показывается и не сохраняется: накопления меняются пополнением цели.
          saved: '',
          target: formatAmountInput(String(goal.target)),
          title: goal.title,
        }
      : {
          deadline: shiftMonth(currentMonth, DEFAULT_GOAL_MONTHS),
          // Без иконки по умолчанию: первая, подушка безопасности, сделала бы подушкой любую цель (главная).
          icon,
          saved: '',
          target: '',
          title: icon ? t(`goals.icons.${icon}`) : '',
        },
    // Ошибки появляются после ухода из поля или при отправке, дальше обновляются при вводе.
    mode: 'onTouched',
    resolver: zodResolver(goalFormSchema),
  })
  const submitText = goal ? t('common.save') : t('goals.create')

  const [target, saved, deadline] = useWatch({ control, name: ['target', 'saved', 'deadline'] })
  const parsedTarget = amountSchema.safeParse(target)
  // У сохранённой цели поля накоплений нет: расчёт берёт её текущие накопления, как экран цели.
  const parsedSaved = goal ? { data: goal.saved, success: true } : optionalAmountSchema.safeParse(saved)
  const perMonth =
    formState.isValid && parsedTarget.success && parsedSaved.success
      ? monthlyNeeded({ deadline, saved: parsedSaved.data, target: parsedTarget.data }).perMonth
      : null

  let previewText: ReactNode = t('goals.previewEmpty')
  if (perMonth === 0) {
    // Сумму сохранённой цели уменьшили до накопленного: откладывать «0 сум в месяц» не просят.
    previewText = t('goals.done')
  } else if (perMonth !== null) {
    previewText = (
      <Trans
        components={{ b: <strong className="font-semibold tabular-nums" /> }}
        i18nKey="goals.preview"
        values={{ amount: fmt.money(perMonth) }}
      />
    )
  }

  // Форма закрывается после первого сохранения; второе нажатие до закрытия (двойное касание, кнопка Main
  // Telegram) создало бы цель ещё раз. handleSubmit вызывается в обработчике, а не при рендере:
  // так флаг читается только при отправке (react-hooks/refs).
  const isSaved = useRef(false)
  const addGoal = useGoalStore((s) => s.addGoal)
  const updateGoal = useGoalStore((s) => s.updateGoal)
  const addXp = useProgressStore((s) => s.addXp)
  const submit = (event?: BaseSyntheticEvent) =>
    handleSubmit(
      ({ saved, ...values }) => {
        if (isSaved.current) {
          return
        }

        isSaved.current = true

        if (goal) {
          updateGoal(goal.id, values)
        } else {
          addGoal({ ...values, saved })
          addXp(XP.goalCreated)
        }

        haptic.notify('success')
        onSuccess()
      },
      () => {
        haptic.notify('error')
      },
    )(event)

  const isNative = useMainButton({ text: submitText }, () => void submit())

  // Ошибка накоплений зависит и от суммы цели, поэтому при её изменении поле накоплений проверяется заново, по тому
  // же правилу, что и сами поля (mode: 'onTouched'): после ухода из поля суммы цели ошибка может появиться, а при
  // вводе — только исчезнуть. deps react-hook-form проверял бы накопления на каждом символе, и ошибка мигала бы,
  // пока сумма цели набирается.
  const revalidateSaved = (isLeaving: boolean) => {
    const { invalid, isTouched } = getFieldState('saved', formState)

    if (invalid || (isLeaving && isTouched)) {
      void trigger('saved')
    }
  }

  // Без примера суммы в плейсхолдере: число в пустом поле читается как уже введённое значение.
  const amountField = (name: 'saved' | 'target', label: string, placeholder?: string) => (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <TextField
          fullWidth
          isInvalid={fieldState.invalid}
          name={field.name}
          onBlur={() => {
            field.onBlur()

            if (name === 'target') {
              revalidateSaved(true)
            }
          }}
          onChange={(value) => {
            field.onChange(formatAmountInput(value))

            if (name === 'target') {
              revalidateSaved(false)
            }
          }}
          value={field.value}
          variant="secondary"
        >
          <Label>{label}</Label>
          <Input inputMode="numeric" onChange={keepAmountCaret} placeholder={placeholder} ref={field.ref} />
          <FieldError message={fieldState.error?.message} />
        </TextField>
      )}
    />
  )

  return (
    <Form className="flex flex-col gap-3 pb-2" onSubmit={(event) => void submit(event)} validationBehavior="aria">
      <Controller
        control={control}
        name="icon"
        render={({ field, fieldState }) => (
          // Иконки — радиокнопки (см. Segmented).
          <RadioGroup
            aria-label={t('goals.iconLabel')}
            className="grid grid-cols-4 gap-1.5 sm:grid-cols-8"
            isInvalid={fieldState.invalid}
            name={field.name}
            onChange={(next) => {
              const id = GOAL_ICON_IDS.find((item) => item === next)

              if (id) {
                haptic.selection()
                field.onChange(id)
              }
            }}
            // При ошибке фокус встаёт на первую иконку: у самой группы фокуса нет.
            ref={(element) => {
              field.ref(element?.querySelector('input'))
            }}
            value={field.value ?? null}
          >
            {GOAL_ICON_IDS.map((id) => {
              const Icon = GOAL_ICONS[id]

              return (
                <Radio className="flex" key={id} value={id}>
                  <Radio.Content
                    className={classNames(toggleButtonVariants({ fullWidth: true, isIconOnly: true }), 'h-12')}
                  >
                    <Icon aria-hidden className="size-6" />
                    <span className="sr-only">{t(`goals.icons.${id}`)}</span>
                  </Radio.Content>
                </Radio>
              )
            })}
            {/* Ошибка во всю ширину сетки иконок, а не в одной её ячейке. */}
            <div className="col-span-full">
              <FieldError message={fieldState.error?.message} />
            </div>
          </RadioGroup>
        )}
      />
      <Card className="gap-4">
        <Controller
          control={control}
          name="title"
          render={({ field, fieldState }) => (
            <TextField
              fullWidth
              isInvalid={fieldState.invalid}
              maxLength={TITLE_MAX_LENGTH}
              name={field.name}
              onBlur={field.onBlur}
              onChange={field.onChange}
              value={field.value}
              variant="secondary"
            >
              <Label>{t('goals.name')}</Label>
              <Input placeholder={t('goals.namePlaceholder')} ref={field.ref} />
              {/* Счётчик, как в документации TextField: иначе ввод сверх maxLength молча обрезается. */}
              <Description className="tabular-nums">
                {field.value.length}/{TITLE_MAX_LENGTH}
              </Description>
              <FieldError message={fieldState.error?.message} />
            </TextField>
          )}
        />
        {amountField('target', t('goals.target'))}
        {goal ? null : amountField('saved', t('goals.saved'), t('common.optional'))}
        <Controller
          control={control}
          name="deadline"
          render={({ field, fieldState }) => (
            <Select
              fullWidth
              isInvalid={fieldState.invalid}
              name={field.name}
              onBlur={field.onBlur}
              onChange={(key) => {
                field.onChange(key === null ? '' : String(key))
              }}
              // Пустое поле (прошедший срок) иначе показало бы строку React Aria, а узбекской у него нет.
              placeholder={t('common.month')}
              value={field.value}
              variant="secondary"
            >
              <Label>{t('goals.deadline')}</Label>
              <Select.Trigger ref={field.ref}>
                <Select.Value />
                <Select.Indicator />
              </Select.Trigger>
              <Select.Popover>
                <ListBox>
                  {[...deadlineYears].map(([year, months]) => (
                    <ListBox.Section key={year}>
                      <Header>{year}</Header>
                      {months.map((month) => (
                        <ListBox.Item id={month} key={month} textValue={fmt.month(month)}>
                          {fmt.month(month)}
                          <ListBox.ItemIndicator />
                        </ListBox.Item>
                      ))}
                    </ListBox.Section>
                  ))}
                </ListBox>
              </Select.Popover>
              <FieldError message={fieldState.error?.message} />
            </Select>
          )}
        />
      </Card>
      {/* Строка видна с самого начала, пока суммы нет — с пояснением словами: появляясь при вводе, она сдвигала бы
          кнопку под пальцем. role="status": сумма меняется при вводе, без роли скринридер о ней не сказал бы
          (WCAG 4.1.3), а role="alert" перебивала бы его на каждом символе. */}
      <Alert status="accent">
        <Alert.Indicator />
        <Alert.Content>
          <Alert.Description role="status">{previewText}</Alert.Description>
        </Alert.Content>
      </Alert>
      <PrimaryAction isNative={isNative} text={submitText} type="submit" />
    </Form>
  )
}
