import { MIN_FUND_MONTHS, RULE_50_30_20 } from '~/shared/lib/finance'
import { roundPercent } from '~/shared/lib/format'

import type { MonthSummary } from './stats'

// Доля дохода на праздники, после которой появляется совет планировать их заранее.
const CELEBRATIONS_TIP_SHARE = 0.1

export type Insight =
  | { amount: number; kind: 'savingsLow' }
  | { kind: 'allGood' | 'celebrations' | 'empty' | 'lowFund' | 'overspend' }
  | { kind: 'needsOver' | 'wantsOver'; share: number }

// Советы за текущий месяц: считаются по правилам на устройстве. Пустой список — советовать нечего.
// fundMonths — null, пока месяцев подушки не посчитать (расходов, кроме сбережений, нет).
export function buildInsights(summary: MonthSummary, fundMonths: null | number, hasTransactions: boolean): Insight[] {
  if (!hasTransactions) {
    return [{ kind: 'empty' }]
  }

  const { balance, buckets, byCategory, expenses, income } = summary
  const celebrations = byCategory.find((c) => c.categoryId === 'celebrations')?.amount ?? 0
  // Сколько не хватает сбережениям до ориентира правила, в целых сумах, как сумма в совете:
  // нехватку 0,2 сума совет показал бы как «0 сум».
  const savingsShortfall = Math.round(RULE_50_30_20.savings * income - buckets.savings)
  const insights: Insight[] = []

  const isOverspent = income > 0 && expenses > income

  if (isOverspent) {
    insights.push({ kind: 'overspend' })
  }

  // При перерасходе главный совет один; доли необходимого и желаний показывает карточка правила выше.
  // Доля сравнивается такой, какой её видно в совете: 50,2% видно как «50%», и это ещё не больше половины.
  if (income > 0 && !isOverspent && roundPercent(buckets.needs / income) > RULE_50_30_20.needs) {
    insights.push({ kind: 'needsOver', share: buckets.needs / income })
  }

  if (income > 0 && !isOverspent && roundPercent(buckets.wants / income) > RULE_50_30_20.wants) {
    insights.push({ kind: 'wantsOver', share: buckets.wants / income })
  }

  // Остаток месяца ещё не сбережения: совет отложить, пока на это хватает остатка. Если не хватает,
  // причину обычно называют советы о перерасходе, необходимом и желаниях. Доля сравнивается такой, какой её видно
  // в карточке правила: при «20% / 20%» совет «дойти до 20%» спорил бы с ней.
  const isSavingsLow = income > 0 && roundPercent(buckets.savings / income) < RULE_50_30_20.savings

  if (isSavingsLow && savingsShortfall > 0 && balance >= savingsShortfall) {
    insights.push({ amount: savingsShortfall, kind: 'savingsLow' })
  }

  if (income > 0 && celebrations / income > CELEBRATIONS_TIP_SHARE) {
    insights.push({ kind: 'celebrations' })
  }

  if (fundMonths !== null && fundMonths < MIN_FUND_MONTHS) {
    insights.push({ kind: 'lowFund' })
  }

  // Без дохода с правилом сравнить нечего: «всё в порядке» было бы неправдой, а записать доход
  // уже просит карточка правила 50/30/20. Без расходов доли 0 % тоже ещё ничего не говорят,
  // а записать их просит карточка сбережений. Сбережения ниже ориентира без совета о них (остатка не хватает,
  // а доли необходимого и желаний лишь округляются до нормы) — тоже не «укладывается в правило».
  if (insights.length > 0 || income <= 0 || fundMonths === null || isSavingsLow) {
    return insights
  }

  return [{ kind: 'allGood' }]
}
