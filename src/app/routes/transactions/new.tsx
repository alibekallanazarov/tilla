import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'

import { TransactionCreatePage } from '~/pages/transaction-form'

export const Route = createFileRoute('/transactions/new')({
  component: TransactionCreatePage,
  // Дата новой операции, например последний день прошлого месяца из бюджета. Неверное значение отбрасывается.
  validateSearch: z.object({ date: z.iso.date().optional().catch(undefined) }),
})
