import { createFileRoute } from '@tanstack/react-router'

import { DebtEditPage } from '~/pages/debt-form'

export const Route = createFileRoute('/debts/$debtId/edit')({
  component: DebtEditPage,
})
