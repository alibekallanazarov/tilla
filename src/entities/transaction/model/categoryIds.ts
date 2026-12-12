// Категории отражают типичный семейный бюджет в Узбекистане. Названия лежат в словарях i18n.
export const CATEGORY_IDS = [
  'salary',
  'side',
  'remittance',
  'gift',
  'other-income',
  'rent',
  'utilities',
  'food',
  'transport',
  'mobile',
  'health',
  'education',
  'loan',
  'cafe',
  'clothes',
  'fun',
  'celebrations',
  'savings',
  'other-expense',
] as const

export type CategoryId = (typeof CATEGORY_IDS)[number]
