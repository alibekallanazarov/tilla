// Категории отражают типичный семейный бюджет в Узбекистане. Названия лежат в словарях i18n.
export const CATEGORY_IDS = [
  'cafe',
  'celebrations',
  'clothes',
  'education',
  'food',
  'fun',
  'gift',
  'health',
  'loan',
  'mobile',
  'other-expense',
  'other-income',
  'remittance',
  'rent',
  'salary',
  'savings',
  'side',
  'transport',
  'utilities',
] as const

export type CategoryId = (typeof CATEGORY_IDS)[number]
