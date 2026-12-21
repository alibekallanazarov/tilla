import { CreditCard, Person, ShoppingBag, Thunderbolt } from '@gravity-ui/icons'

import type { DebtType } from './types'

// Иконки видов долга из того же набора Gravity UI, что у целей и категорий: микрозайм — быстрые деньги,
// личный долг — человек.
export const DEBT_TYPE_ICONS: Record<DebtType, typeof CreditCard> = {
  credit: CreditCard,
  installment: ShoppingBag,
  microloan: Thunderbolt,
  personal: Person,
}
