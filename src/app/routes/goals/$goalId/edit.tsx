import { createFileRoute } from '@tanstack/react-router'

import { GoalEditPage } from '~/pages/goal-form'

export const Route = createFileRoute('/goals/$goalId/edit')({
  component: GoalEditPage,
})
