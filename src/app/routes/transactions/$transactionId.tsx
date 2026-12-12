import { createFileRoute } from '@tanstack/react-router'

import { TransactionEditPage } from '~/pages/transaction-form'

export const Route = createFileRoute('/transactions/$transactionId')({
  component: TransactionEditPage,
})
