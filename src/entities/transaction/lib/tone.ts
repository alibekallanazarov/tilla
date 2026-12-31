import type { BudgetBucket } from '~/shared/lib/finance'
import type { Tone } from '~/shared/ui/icon-tile'

import type { Category } from '../model/categories'

// Корзины 50/30/20 в семантических цветах HeroUI; это соответствие общее для всех экранов бюджета.
// Необходимое нейтрального цвета, чтобы не выглядеть как акцент кнопок и ссылок.
export const BUCKET_TONE = { needs: 'default', savings: 'success', wants: 'warning' } as const satisfies Record<
  BudgetBucket,
  Tone
>

type CategoryTone = (typeof BUCKET_TONE)[BudgetBucket]

export function categoryTone(category: Category): CategoryTone {
  return category.bucket ? BUCKET_TONE[category.bucket] : 'success'
}

// Сплошная заливка полос в том же тоне, что и плитки иконок.
export const TONE_BAR_CLASS: Record<CategoryTone, string> = {
  default: 'bg-muted',
  success: 'bg-success',
  warning: 'bg-warning',
}
