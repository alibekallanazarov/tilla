import { CircleQuestion } from '@gravity-ui/icons'
import { buttonVariants } from '@heroui/react'
import { getRouteApi, Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { useGoalStore } from '~/entities/goal'

import { useGoBack } from '~/shared/lib/router'
import { EmptyState } from '~/shared/ui/empty-state'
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

  return (
    <div className="flex flex-col gap-3">
      <ScreenHeader title={t('goals.editGoal')} />
      <GoalForm goal={goal} onSuccess={goBack} />
    </div>
  )
}
