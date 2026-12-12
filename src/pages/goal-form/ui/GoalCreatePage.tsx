import { getRouteApi, useNavigate } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { ScreenHeader } from '~/shared/ui/screen-header'

import { GoalForm } from './GoalForm'

const route = getRouteApi('/goals/new')

export function GoalCreatePage() {
  const { icon } = route.useSearch()
  const { t } = useTranslation()
  const navigate = useNavigate()

  return (
    <div className="flex flex-col gap-3">
      <ScreenHeader title={t('goals.newGoal')} />
      <GoalForm icon={icon} onSuccess={() => void navigate({ replace: true, to: '/goals' })} />
    </div>
  )
}
