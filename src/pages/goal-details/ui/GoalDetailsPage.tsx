import { useState } from 'react'

import { CircleQuestion, Pencil } from '@gravity-ui/icons'
import { Button, buttonVariants, Card } from '@heroui/react'
import { getRouteApi, Link, useNavigate } from '@tanstack/react-router'
import { Trans, useTranslation } from 'react-i18next'

import { GOAL_ICONS, goalProgress, monthlyNeeded, useGoalStore } from '~/entities/goal'
import { useProgressStore, XP } from '~/entities/progress'

import { useFormatters } from '~/shared/config'
import { haptic } from '~/shared/lib/telegram'
import { Ring } from '~/shared/ui/charts'
import { Confetti } from '~/shared/ui/confetti'
import { EmptyState } from '~/shared/ui/empty-state'
import { IconTile } from '~/shared/ui/icon-tile'
import { ScreenHeader } from '~/shared/ui/screen-header'
import { showUndoToast } from '~/shared/ui/undo-toast'

import { GoalContribution } from './GoalContribution'

const route = getRouteApi('/goals/$goalId/')

export function GoalDetailsPage() {
  const { goalId } = route.useParams()
  const { t } = useTranslation()
  const fmt = useFormatters()
  const navigate = useNavigate()
  const goal = useGoalStore((s) => s.goals.find((g) => g.id === goalId))
  const removeGoal = useGoalStore((s) => s.removeGoal)
  const restoreGoal = useGoalStore((s) => s.restoreGoal)
  const addXp = useProgressStore((s) => s.addXp)
  const [celebrationKey, setCelebrationKey] = useState(0)

  if (!goal) {
    return (
      <EmptyState
        // Вне Telegram у вложенного экрана нет кнопки «Назад»: ссылка на главный экран — выход с него.
        action={
          <Link className={buttonVariants({ size: 'lg' })} to="/">
            {t('errors.goHome')}
          </Link>
        }
        icon={CircleQuestion}
        isPageTitle
        text={t('goals.notFoundText')}
        title={t('goals.notFound')}
      />
    )
  }

  const progress = goalProgress(goal)
  const { months, perMonth } = monthlyNeeded(goal)
  const isDone = progress >= 1

  // Сколько осталось копить: вся сумма сразу, если срок уже в этом месяце, иначе пополнение в месяц.
  const paceText =
    months === 0 ? (
      <Trans
        components={{ b: <strong className="font-semibold text-foreground tabular-nums" /> }}
        i18nKey="goals.dueText"
        values={{ amount: fmt.money(goal.target - goal.saved) }}
      />
    ) : (
      <Trans
        components={{ b: <strong className="font-semibold text-foreground tabular-nums" /> }}
        i18nKey="goals.saveMonthly"
        values={{ amount: fmt.money(perMonth), months: fmt.duration(months) }}
      />
    )

  // Удаление обратимо, поэтому без вопроса: тост называет результат и даёт вернуть цель.
  // Награда за создание уходит вместе с целью: иначе XP копились бы созданием и удалением целей.
  const handleDelete = async (): Promise<void> => {
    // Сначала экран закрывается: удалённая раньше цель успела бы отрисоваться здесь как «Цель не найдена».
    await navigate({ replace: true, to: '/goals' })

    // Цель берётся из стора сейчас, а не из рендера: пополнение, сделанное до ухода с экрана, её изменило,
    // и отмена без этого вернула бы накопления без него, а его расход остался бы в бюджете. Повторное нажатие
    // до ухода (двойное касание) цель уже не найдёт и не снимет награду второй раз.
    const { goals } = useGoalStore.getState()
    const index = goals.findIndex((g) => g.id === goal.id)
    const current = goals[index]

    if (!current) {
      return
    }

    removeGoal(current.id)
    addXp(-XP.goalCreated)
    haptic.notify('warning')
    showUndoToast(t('goals.deleted'), t('common.undo'), () => {
      restoreGoal(current, index)
      addXp(XP.goalCreated)
    })
  }

  return (
    <div className="flex flex-col gap-3">
      {celebrationKey > 0 ? <Confetti key={celebrationKey} /> : null}
      <ScreenHeader
        actions={
          <Link
            aria-label={t('goals.editGoal')}
            className={buttonVariants({ isIconOnly: true, size: 'lg', variant: 'tertiary' })}
            params={{ goalId: goal.id }}
            to="/goals/$goalId/edit"
          >
            <Pencil aria-hidden />
          </Link>
        }
        leading={<IconTile icon={GOAL_ICONS[goal.icon]} tone="accent" />}
        subtitle={t('goals.until', { month: fmt.month(goal.deadline) })}
        title={goal.title}
      />
      <Card className="items-center text-center">
        <Ring
          color={isDone ? 'success' : 'accent'}
          label={t('goals.progressAria', { share: fmt.percent(progress) })}
          sizeClassName="size-44"
          value={progress}
        >
          <strong className="font-display text-4xl font-semibold tracking-tight tabular-nums">
            {fmt.percent(progress)}
          </strong>
        </Ring>
        <p className="tabular-nums">
          <strong className="font-semibold">{fmt.amount(goal.saved)}</strong>{' '}
          <span className="text-muted">{t('goals.of', { target: fmt.money(goal.target) })}</span>
        </p>
        <p className="text-muted">{isDone ? t('goals.doneText') : paceText}</p>
      </Card>

      <GoalContribution
        goal={goal}
        onGoalReached={() => {
          setCelebrationKey((k) => k + 1)
        }}
      />

      <Button fullWidth onPress={() => void handleDelete()} size="lg" variant="danger-soft">
        {t('goals.deleteGoal')}
      </Button>
    </div>
  )
}
