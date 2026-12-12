import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'

import { GoalCreatePage } from '~/pages/goal-form'

import { GOAL_ICON_IDS } from '~/entities/goal'

export const Route = createFileRoute('/goals/new')({
  component: GoalCreatePage,
  // Иконка новой цели, например подушка из совета на главной. Неверное значение отбрасывается.
  validateSearch: z.object({ icon: z.enum(GOAL_ICON_IDS).optional().catch(undefined) }),
})
