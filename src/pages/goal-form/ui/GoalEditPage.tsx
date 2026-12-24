import { getRouteApi } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { useGoalStore } from '~/entities/goal'

import { useGoBack } from '~/shared/lib/router'
import { NotFoundState } from '~/shared/ui/empty-state'
import { ScreenHeader } from '~/shared/ui/screen-header'

import { GoalForm } from './GoalForm'

const route = getRouteApi('/goals/$goalId/edit')

export function GoalEditPage() {
  const { goalId } = route.useParams()
  const { t } = useTranslation()
  const goal = useGoalStore((s) => s.goals.find((g) => g.id === goalId))
  // Возвращает к цели, с которой открыли форму.
  const goBack = useGoBack('/goals')

  if (!goal) {
    return <NotFoundState text={t('goals.notFoundText')} title={t('goals.notFound')} />
  }

  return (
    <div className="flex flex-col gap-3">
      <ScreenHeader title={t('goals.editGoal')} />
      <GoalForm goal={goal} onSuccess={goBack} />
    </div>
  )
}
