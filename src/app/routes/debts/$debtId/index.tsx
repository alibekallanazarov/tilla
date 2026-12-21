import { createFileRoute } from '@tanstack/react-router'

import { DebtDetailsPage } from '~/pages/debt-details'

export const Route = createFileRoute('/debts/$debtId/')({
  component: DebtDetailsPage,
})
