import { createFileRoute } from '@tanstack/react-router'

import { GoalDetailsPage } from '~/pages/goal-details'

export const Route = createFileRoute('/goals/$goalId/')({
  component: GoalDetailsPage,
})
