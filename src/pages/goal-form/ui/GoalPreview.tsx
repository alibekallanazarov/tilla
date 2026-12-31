import type { ReactNode } from 'react'

import { Alert } from '@heroui/react'
import { useFormState, useWatch, type Control } from 'react-hook-form'
import { Trans, useTranslation } from 'react-i18next'

import { monthlyNeeded, type Goal } from '~/entities/goal'

import { useFormatters } from '~/shared/config'
import { amountSchema, optionalAmountSchema } from '~/shared/lib/validation'

import type { GoalFormInput, GoalFormOutput } from '../model/schema'

interface GoalPreviewProps {
  control: Control<GoalFormInput, unknown, GoalFormOutput>
  // Цель для редактирования, как в GoalForm.
  goal?: Goal
}

// Сколько откладывать в месяц. Отдельный компонент: на введённые значения подписан только он, иначе на каждом символе
// суммы перерисовывалась бы вся форма вместе со списком из 120 месяцев.
export function GoalPreview({ control, goal }: Readonly<GoalPreviewProps>) {
  const { t } = useTranslation()
  const fmt = useFormatters()

  const { isValid } = useFormState({ control })
  const [target, saved, deadline] = useWatch({ control, name: ['target', 'saved', 'deadline'] })
  const parsedTarget = amountSchema.safeParse(target)
  // У сохранённой цели поля накоплений нет: расчёт берёт её текущие накопления, как экран цели.
  const parsedSaved = goal ? { data: goal.saved, success: true } : optionalAmountSchema.safeParse(saved)
  const plan =
    isValid && parsedTarget.success && parsedSaved.success
      ? monthlyNeeded({ deadline, saved: parsedSaved.data, target: parsedTarget.data })
      : null

  let previewText: ReactNode = t('goals.previewEmpty')
  if (plan?.perMonth === 0) {
    // Сумму сохранённой цели уменьшили до накопленного: откладывать «0 сум в месяц» не просят.
    previewText = t('goals.done')
  } else if (plan) {
    previewText = (
      <Trans
        components={{ b: <strong className="font-semibold tabular-nums" /> }}
        // Срок сохранённой цели наступил: месяцев на пополнения нет, нужен весь остаток, как на экране цели.
        i18nKey={plan.months === 0 ? 'goals.dueText' : 'goals.preview'}
        values={{ amount: fmt.money(plan.perMonth) }}
      />
    )
  }

  // Строка видна с самого начала, пока суммы нет — с пояснением словами: появляясь при вводе, она сдвигала бы
  // кнопку под пальцем. role="status": сумма меняется при вводе, без роли скринридер о ней не сказал бы
  // (WCAG 4.1.3), а role="alert" перебивала бы его на каждом символе.
  return (
    <Alert status="accent">
      <Alert.Indicator />
      <Alert.Content>
        <Alert.Description role="status">{previewText}</Alert.Description>
      </Alert.Content>
    </Alert>
  )
}
