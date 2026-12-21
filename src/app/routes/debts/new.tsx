import { createFileRoute } from '@tanstack/react-router'

import { DebtCreatePage } from '~/pages/debt-form'

export const Route = createFileRoute('/debts/new')({
  component: DebtCreatePage,
})
