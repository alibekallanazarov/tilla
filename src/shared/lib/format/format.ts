// В WebView на Chromium (Telegram на Android и десктопе) урезанный ICU: "uz" числится поддерживаемой,
// но форматируется по корневым данным ("1,800,000"). У русского и узбекского одинаковая запись чисел:
// пробел между разрядами и десятичная запятая. Поэтому числа форматируются как ru-RU, она есть в любом движке.
// Слова берутся из i18n.
const NUMBER_LOCALE = 'ru-RU'
const NBSP = '\u00a0'
// До 999 млрд: число с 13 цифрами не помещается в крупной сумме на экране 320px.
const MAX_AMOUNT_DIGITS = 12
const GROUP_SIZE = 3

const formatInteger = createNumberFormat(0)
const formatDecimal = createNumberFormat(1)

export interface FormatWords {
  currency: string
  units: { billion: string; million: string; thousand: string }
}

// В узбекском пишут 26%, русская типографика ставит неразрывный пробел: 26 %.
const PERCENT_SEPARATOR = { ru: NBSP, uz: '' } as const
export interface NumberFormatters {
  // 12 345 678: только сумма, для вёрстки, где валюта стоит отдельно.
  amount: (value: number) => string
  // 1,3 mlrd
  compact: (value: number) => string
  // Как compact, но с округлением вверх: сокращение не занижает сумму, которую нужно отложить (8 340 → 8,4 ming).
  compactUp: (value: number) => string
  // До одного знака после запятой: 6,5
  decimal: (value: number) => string
  // 12 345 678 soʻm: суммы в целых сумах.
  money: (value: number) => string
  percent: (ratio: number) => string
  // Ставка уже в процентах, до одного знака после запятой: 17,5 % (ru) / 17,5% (uz).
  rate: (percent: number) => string
}

export type NumberLocale = keyof typeof PERCENT_SEPARATOR

const COMPACT_STEPS = [
  { unit: 'billion', value: 1e9 },
  { unit: 'million', value: 1e6 },
  { unit: 'thousand', value: 1e3 },
] as const
// Ступень выбирается с учётом округления до десятых: 999 950 — это уже 1000,0 тыс., поэтому «1 mln», а не «1000 ming».
const COMPACT_ROUNDING = 1 - 0.05 / 1000

export function createNumberFormatters(locale: NumberLocale, { currency, units }: FormatWords): NumberFormatters {
  const compact = (value: number): string => {
    const step = findCompactStep(value)

    return step ? `${formatDecimal(value / step.value)}${NBSP}${units[step.unit]}` : formatInteger(value)
  }

  return {
    amount: (value) => formatInteger(Math.round(value)),
    compact,
    // Округление вверх до показанного разряда (десятой доли ступени), затем сокращение: значение уже точное.
    compactUp: (value) => {
      const step = findCompactStep(value)
      const precision = step ? step.value / 10 : 1

      return compact(Math.ceil(value / precision) * precision)
    },
    decimal: (value) => formatDecimal(value),
    money: (value) => `${formatInteger(Math.round(value))}${NBSP}${currency}`,
    percent: (ratio) => `${formatInteger(shownPercent(ratio))}${PERCENT_SEPARATOR[locale]}%`,
    rate: (percent) => `${formatDecimal(percent)}${PERCENT_SEPARATOR[locale]}%`,
  }
}

// Оставляет только цифры и группирует разряды прямо при вводе: "1250000" → "1 250 000". Дробная часть вставленной
// суммы (тийины) отбрасывается: без разделителя "650 000,00" стало бы в 100 раз больше. Перед ней стоит полная
// тройка цифр, а перед запятой, случайно поставленной внутри набранной суммы ("1 250 0,00"), — нет: такая запятая
// просто убирается.
export function formatAmountInput(input: string): string {
  const digits = input
    .replace(/(\d{3})[.,]\d{1,2}(?=\D*$)/, '$1')
    .replace(/\D/g, '')
    .replace(/^0+(?=\d)/, '')
    .slice(0, MAX_AMOUNT_DIGITS)

  return groupThousands(digits)
}

// То же, что formatAmountInput, и позиция курсора в результате: курсор остаётся после тех же цифр, что
// и до форматирования. Удаление пробела между разрядами только переносит курсор через него.
export function formatAmountInputAt(input: string, caret: number): { caret: number; value: string } {
  const value = formatAmountInput(input)
  const digits = input.replace(/\D/g, '')
  const leadingZeros = digits.length - digits.replace(/^0+(?=\d)/, '').length
  const digitsBeforeCaret = input.slice(0, caret).replace(/\D/g, '').length - leadingZeros
  const digitCount = value.replaceAll(' ', '').length
  const target = Math.min(Math.max(digitsBeforeCaret, 0), digitCount)

  let position = 0
  let seen = 0
  while (seen < target) {
    if (value[position] !== ' ') {
      seen += 1
    }

    position += 1
  }

  return { caret: position, value }
}

// Разбирает "1 250 000" в целые сумы; null, если ввод некорректен или сумма не положительная.
export function parseAmount(input: string): null | number {
  const normalized = input.replace(/\s/g, '')

  if (!new RegExp(`^\\d{1,${String(MAX_AMOUNT_DIGITS)}}$`).test(normalized)) {
    return null
  }

  const amount = Number(normalized)

  return amount > 0 ? amount : null
}

// Число до десятых, как его показывает `decimal`: порог сравнивают с тем же числом, что видно на экране
// (2,96 месяца видно как «3», и совета «меньше 3 месяцев» рядом быть не должно). Только для неотрицательных:
// Math.round округляет −2,5 к −2, а Intl — к −3.
export function roundDecimal(value: number): number {
  return Math.round(value * 10) / 10
}

// Доля до целого процента, как её показывает `percent`: 0,504 видно как «50%», и это не «больше половины».
// Тоже только для неотрицательных.
export function roundPercent(ratio: number): number {
  return shownPercent(ratio) / 100
}

// Форматирует число с разделителями ru-RU, без «-0»: Intl пишет минус у отрицательного числа, которое
// округлилось до нуля (−0,01 → «-0»). Опция signDisplay: 'negative' сделала бы то же, но её нет в Firefox
// до 116, а он входит в цель сборки Vite (firefox114), и конструктор бросил бы RangeError при загрузке.
// Порог — половина последнего показанного разряда: меньше него Intl округляет к нулю (halfExpand).
function createNumberFormat(maximumFractionDigits: number): (value: number) => string {
  const format = new Intl.NumberFormat(NUMBER_LOCALE, { maximumFractionDigits })
  const roundsToZeroBelow = 0.5 / 10 ** maximumFractionDigits

  return (value) => format.format(Math.abs(value) < roundsToZeroBelow ? 0 : value)
}

function findCompactStep(value: number): (typeof COMPACT_STEPS)[number] | undefined {
  return COMPACT_STEPS.find((s) => Math.abs(value) >= s.value * COMPACT_ROUNDING)
}

// Режет строку цифр на тройки с конца. Цикл вместо регулярного выражения с просмотром вперёд:
// у того время работы растёт нелинейно.
function groupThousands(digits: string): string {
  const groups: string[] = []

  for (let end = digits.length; end > 0; end -= GROUP_SIZE) {
    groups.unshift(digits.slice(Math.max(0, end - GROUP_SIZE), end))
  }

  return groups.join(' ')
}

// Целый процент для показа. Доля строго между 0 и 1 не становится 0% или 100%: цель на 99,9% ещё
// не достигнута, а «100% платежа уходит на проценты» при 99,99% неверно.
function shownPercent(ratio: number): number {
  const percent = Math.round(ratio * 100)

  return ratio > 0 && ratio < 1 ? Math.min(Math.max(percent, 1), 99) : percent
}
