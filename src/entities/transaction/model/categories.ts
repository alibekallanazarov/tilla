import {
  Box,
  Briefcase,
  Car,
  CirclePlus,
  CreditCard,
  Cup,
  Gift,
  GraduationCap,
  House,
  Pill,
  PlanetEarth,
  Sack,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Thunderbolt,
  Ticket,
  TShirt,
  Wrench,
} from '@gravity-ui/icons'

import type { BudgetBucket } from '~/shared/lib/finance'

import type { CategoryId } from './categoryIds'
import type { TransactionType } from './types'

export interface Category {
  // Корзина в правиле 50/30/20 (только у расходов).
  bucket?: BudgetBucket
  icon: CategoryIcon
  id: CategoryId
  type: TransactionType
}

// Компонент иконки из Gravity UI.
export type CategoryIcon = typeof House

export const CATEGORIES: readonly Category[] = [
  { icon: Briefcase, id: 'salary', type: 'income' },
  { icon: Wrench, id: 'side', type: 'income' },
  { icon: PlanetEarth, id: 'remittance', type: 'income' },
  { icon: Gift, id: 'gift', type: 'income' },
  { icon: CirclePlus, id: 'other-income', type: 'income' },

  { bucket: 'needs', icon: House, id: 'rent', type: 'expense' },
  { bucket: 'needs', icon: Thunderbolt, id: 'utilities', type: 'expense' },
  { bucket: 'needs', icon: ShoppingCart, id: 'food', type: 'expense' },
  { bucket: 'needs', icon: Car, id: 'transport', type: 'expense' },
  { bucket: 'needs', icon: Smartphone, id: 'mobile', type: 'expense' },
  { bucket: 'needs', icon: Pill, id: 'health', type: 'expense' },
  { bucket: 'needs', icon: GraduationCap, id: 'education', type: 'expense' },
  // Минимальные платежи по кредиту обязательны, поэтому относятся к необходимому.
  { bucket: 'needs', icon: CreditCard, id: 'loan', type: 'expense' },
  { bucket: 'wants', icon: Cup, id: 'cafe', type: 'expense' },
  { bucket: 'wants', icon: TShirt, id: 'clothes', type: 'expense' },
  { bucket: 'wants', icon: Ticket, id: 'fun', type: 'expense' },
  { bucket: 'wants', icon: Sparkles, id: 'celebrations', type: 'expense' },
  { bucket: 'savings', icon: Sack, id: 'savings', type: 'expense' },
  { bucket: 'wants', icon: Box, id: 'other-expense', type: 'expense' },
]

// Для проверенных данных недостижимо; нужно, чтобы поиск в Map не возвращал undefined.
const FALLBACK: Category = { bucket: 'wants', icon: Box, id: 'other-expense', type: 'expense' }

const byId = new Map<CategoryId, Category>(CATEGORIES.map((c) => [c.id, c]))

export function getCategory(id: CategoryId): Category {
  return byId.get(id) ?? FALLBACK
}
