import { useEffect, useRef } from 'react'

import { Minus, Plus } from '@gravity-ui/icons'
import { Button, Card, Form, Input, Label, TextField, toast } from '@heroui/react'
import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'

import { useGoalStore, type Goal } from '~/entities/goal'
import { useTransactionStore } from '~/entities/transaction'

import { useFormatters } from '~/shared/config'
import { todayIso } from '~/shared/lib/date'
import { formatAmountInput } from '~/shared/lib/format'
import { haptic } from '~/shared/lib/telegram'
import { amountSchema } from '~/shared/lib/validation'
import { keepAmountCaret } from '~/shared/ui/amount-field'
import { CardHeading } from '~/shared/ui/card-heading'
import { FieldError } from '~/shared/ui/field-error'
import { showUndoToast } from '~/shared/ui/undo-toast'

// Суммы быстрого пополнения в сумах.
const QUICK_AMOUNTS = [100_000, 500_000, 1_000_000] as const

// Второе касание двойного нажатия приходит, когда сумма уже записана, а поле очищено: ошибка о пустой сумме
// говорила бы, что пополнение или снятие не удалось.
const REPEAT_PAUSE_MS = 400

const customAmountSchema = z.object({ amount: amountSchema })

interface GoalContributionProps {
  goal: Goal
  // Вызывается, когда пополнение закрывает цель.
  onGoalReached: () => void
}

export function GoalContribution({ goal, onGoalReached }: Readonly<GoalContributionProps>) {
  const { t } = useTranslation()
  const fmt = useFormatters()

  // «Отменить» относится к этой цели: при уходе с её экрана тост закрывается. Иначе он перекрывал бы
  // другие экраны, а отмена после удаления цели убрала бы из бюджета её пополнение.
  const undoToastId = useRef<null | string>(null)
  useEffect(
    () => () => {
      closeToast(undoToastId.current)
    },
    [],
  )

  const contributeToGoal = useGoalStore((s) => s.contribute)
  const addTransaction = useTransactionStore((s) => s.addTransaction)
  const removeTransaction = useTransactionStore((s) => s.removeTransaction)
  // Сумма снятия уже проверена: накоплений на неё хватает.
  const contribute = (amount: number): void => {
    // Отменить можно только последнее действие: накопления не уходят ниже нуля, и отмена старого действия
    // после нового вернула бы не ту сумму (пополнение, снятие, отмена пополнения, отмена снятия — у цели
    // остались бы деньги без операции «Сбережения»).
    closeToast(undoToastId.current)

    const isReachedNow = goal.saved < goal.target && goal.saved + amount >= goal.target
    contributeToGoal(goal.id, amount)
    // Пополнение — деньги, отложенные из бюджета этого месяца, поэтому оно записывается расходом «Сбережения».
    // Снятие — не доход: деньги потратят позже и запишут тогда, обычным расходом.
    const transactionId =
      amount > 0
        ? addTransaction({
            amount,
            categoryId: 'savings',
            date: todayIso(),
            note: goal.title,
            type: 'expense',
          })
        : null

    // Деньги меняются одним нажатием, поэтому результат назван и его можно отменить.
    undoToastId.current = showUndoToast(
      t(amount > 0 ? 'goals.added' : 'goals.withdrawn', { amount: fmt.money(Math.abs(amount)) }),
      t('common.undo'),
      () => {
        contributeToGoal(goal.id, -amount)

        if (transactionId) {
          removeTransaction(transactionId)
        }
      },
    )

    if (isReachedNow) {
      haptic.notify('success')
      onGoalReached()
    } else {
      haptic.impact('medium')
    }
  }

  const { clearErrors, control, handleSubmit, reset, setError } = useForm<
    z.input<typeof customAmountSchema>,
    unknown,
    z.output<typeof customAmountSchema>
  >({
    defaultValues: { amount: '' },
    resolver: zodResolver(customAmountSchema),
  })

  // Время последнего пополнения или снятия через форму; 0, пока его не было. Пауза идёт от конца отрисовки: на слабом
  // телефоне она бывает дольше паузы, и второе касание обрабатывается только после неё. Быстрое пополнение и отмена
  // начинают паузу заново: вреда нет, она скрывает только ошибку пустой суммы.
  const submittedAt = useRef(0)
  useEffect(() => {
    if (submittedAt.current > 0) {
      submittedAt.current = Date.now()
    }
  }, [goal.saved])

  // Накопленное изменилось (быстрое пополнение, отмена): прежняя ошибка поля, например «не больше накопленной», могла
  // устареть, а поле само перепроверится только при вводе или отправке.
  useEffect(() => {
    clearErrors('amount')
  }, [clearErrors, goal.saved])

  const submitWithSign = (sign: -1 | 1) =>
    handleSubmit(
      ({ amount }) => {
        // Снять больше накопленного нельзя: ошибка вместо молчаливого снятия меньшей суммы или ничего.
        if (sign < 0 && amount > goal.saved) {
          setError('amount', { message: 'validation.withdraw' }, { shouldFocus: true })
          haptic.notify('error')

          return
        }

        contribute(sign * amount)
        submittedAt.current = Date.now()
        reset()
      },
      () => {
        // reset() внутри обработчика убирает и ошибку: React Hook Form после него её не показывает.
        // Модуль разности: часы телефона могли перевестись назад.
        if (Math.abs(Date.now() - submittedAt.current) < REPEAT_PAUSE_MS) {
          reset()

          return
        }

        haptic.notify('error')
      },
    )

  return (
    <Card>
      <Card.Header>
        <CardHeading>{t('goals.contribute')}</CardHeading>
        <Card.Description>{t('goals.contributeHint')}</Card.Description>
      </Card.Header>
      <div className="grid grid-cols-3 gap-2">
        {QUICK_AMOUNTS.map((amount) => (
          <Button
            // Три суммы в ряд на экране 320px: подписи нужно место, которое занимает отступ по умолчанию.
            className="px-1 text-sm"
            fullWidth
            key={amount}
            onPress={() => {
              contribute(amount)
            }}
            size="lg"
            variant="tertiary"
          >
            +{fmt.compact(amount)}
          </Button>
        ))}
      </div>
      {/* Enter в поле пополняет цель: это кнопка отправки формы; снятие — отдельной кнопкой.
          Подпись, ввод и ошибка поля — строки этой сетки (у поля display: contents): кнопки стоят вровень с вводом.
          Вложенная сетка со строками родителя для этого не годится: она появилась в Chrome 117, а README обещает
          Chrome 111. */}
      <Form
        className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-x-2 gap-y-1"
        onSubmit={(event) => void submitWithSign(1)(event)}
        validationBehavior="aria"
      >
        <Controller
          control={control}
          name="amount"
          render={({ field, fieldState }) => (
            <TextField
              className="contents"
              isInvalid={fieldState.invalid}
              name={field.name}
              onBlur={field.onBlur}
              onChange={(value) => {
                field.onChange(formatAmountInput(value))
              }}
              value={field.value}
              variant="secondary"
            >
              {/* Подпись занимает первую строку целиком: ввод встаёт во вторую, к кнопкам, ошибка — в третью. */}
              <Label className="col-span-full">{t('goals.otherAmount')}</Label>
              {/* min-w-0: в сетке поле не сжимается уже своей ширины по умолчанию и заходит под кнопку снятия.
                  scroll-mb-12: при ошибке фокус прокручивает поле выше тоста вместе с текстом ошибки под ним. */}
              <Input className="min-w-0 scroll-mb-12" inputMode="numeric" onChange={keepAmountCaret} ref={field.ref} />
              <FieldError message={fieldState.error?.message} />
            </TextField>
          )}
        />
        <Button
          aria-label={t('goals.withdrawAria')}
          className="col-start-2 row-start-2"
          isIconOnly
          onPress={() => void submitWithSign(-1)()}
          size="lg"
          variant="tertiary"
        >
          <Minus aria-hidden />
        </Button>
        <Button
          aria-label={t('goals.contribute')}
          className="col-start-3 row-start-2"
          isIconOnly
          size="lg"
          type="submit"
        >
          <Plus aria-hidden />
        </Button>
      </Form>
    </Card>
  )
}

function closeToast(toastId: null | string): void {
  if (toastId) {
    toast.close(toastId)
  }
}
