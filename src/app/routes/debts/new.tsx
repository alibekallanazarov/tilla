import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'

import { DebtCreatePage } from '~/pages/debt-form'

import { debtSchema } from '~/entities/debt'

const { endMonth, payment, rate, startMonth, type } = debtSchema.shape

export const Route = createFileRoute('/debts/new')({
  component: DebtCreatePage,
  // Условия нового долга из калькулятора кредита или рассрочки. Неверное значение отбрасывается, остальные действуют.
  validateSearch: z.object({
    endMonth: endMonth.optional().catch(undefined),
    payment: payment.optional().catch(undefined),
    rate: rate.optional().catch(undefined),
    startMonth: startMonth.catch(undefined),
    type: type.optional().catch(undefined),
  }),
})
