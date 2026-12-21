import { createFileRoute } from '@tanstack/react-router'

import { DebtsPage } from '~/pages/debts'

// Отдельной вкладки у долгов нет: вход — карточка «Долги» на главной.
export const Route = createFileRoute('/debts/')({
  component: DebtsPage,
  // Сюда возвращаются после удаления долга: тост с отменой остаётся.
  staticData: { keepsToasts: true },
})
