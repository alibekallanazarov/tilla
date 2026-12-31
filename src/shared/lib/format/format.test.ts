import { describe, expect, test } from 'vitest'

import {
  createNumberFormatters,
  formatAmountInput,
  formatAmountInputAt,
  parseAmount,
  roundDecimal,
  roundPercent,
} from './format'

const uzWords = {
  currency: 'soʻm',
  units: { billion: 'mlrd', million: 'mln', thousand: 'ming', trillion: 'trln' },
}

describe('number formatters', () => {
  const fmt = createNumberFormatters('uz', uzWords)

  test('formats whole soʻm with space grouping', () => {
    expect(fmt.money(1_250_000.6)).toBe('1 250 001 soʻm')
    expect(fmt.amount(1_250_000.6)).toBe('1 250 001')
  })

  test.for([
    { expected: '1,3 mlrd', value: 1_250_000_000 },
    { expected: '500 ming', value: 500_000 },
    { expected: '0', value: 0 },
    { expected: '999', value: 999 },
    // Значение, которое при округлении до десятых даёт тысячу единиц, переходит в следующую ступень.
    { expected: '1 ming', value: 999.95 },
    { expected: '999,9 ming', value: 999_940 },
    { expected: '1 mln', value: 999_950 },
    { expected: '1 mlrd', value: 999_999_999 },
    { expected: '-1 mln', value: -999_999 },
    // Сумма нескольких операций и итог вклада на пределах калькулятора больше 12 цифр.
    { expected: '999,9 mlrd', value: 999_940_000_000 },
    { expected: '1 trln', value: 999_950_000_000 },
    { expected: '7,3 trln', value: 7_250_000_000_000 },
  ])('formats $value compactly as "$expected"', ({ expected, value }) => {
    expect(fmt.compact(value)).toBe(expected.replace(' ', ' '))
  })

  // Сумма, которую нужно отложить, в сокращении не выглядит меньше настоящей.
  test.for([
    { expected: '8,4 ming', value: 8340 },
    { expected: '8,3 ming', value: 8300 },
    { expected: '1,3 mln', value: 1_234_567 },
    { expected: '1 mln', value: 999_940 },
    { expected: '84', value: 83.2 },
    { expected: '0', value: 0 },
  ])('formats $value compactly rounded up as "$expected"', ({ expected, value }) => {
    expect(fmt.compactUp(value)).toBe(expected.replace(' ', ' '))
  })

  test('formats percents and decimals', () => {
    expect(fmt.percent(0.26)).toBe('26%')
    expect(fmt.decimal(6.54)).toBe('6,5')
    expect(createNumberFormatters('ru', uzWords).percent(0.26)).toBe('26\u00a0%')
    expect(fmt.rate(17.5)).toBe('17,5%')
    expect(createNumberFormatters('ru', uzWords).rate(17)).toBe('17\u00a0%')
  })

  // Погрешность расчёта у нуля не должна показываться как «-0».
  test('shows values rounded to zero without a minus', () => {
    expect(fmt.money(-0.01)).toBe('0\u00a0soʻm')
    expect(fmt.amount(-0.4)).toBe('0')
    expect(fmt.decimal(-0.04)).toBe('0')
    expect(fmt.percent(-0.001)).toBe('0%')
    // Половина последнего разряда уже округляется от нуля, как в Intl.
    expect(fmt.decimal(-0.06)).toBe('-0,1')
    expect(fmt.money(-5)).toBe('-5\u00a0soʻm')
  })
})

describe('rounding as shown', () => {
  const fmt = createNumberFormatters('uz', uzWords)

  // Округлённое значение совпадает с показанным: с ним сравниваются пороги.
  test.for([
    [0, 0],
    [2.94, 2.9],
    [2.95, 3],
    [2.96, 3],
    [6.54, 6.5],
  ] as const)('rounds %f to the shown decimal %f', ([value, expected]) => {
    expect(roundDecimal(value)).toBe(expected)
    expect(fmt.decimal(expected)).toBe(fmt.decimal(value))
  })

  // Доля строго между 0 и 1 не показывается как 0% или 100%: цель на 99,9% ещё не достигнута.
  test.for([
    [0, 0],
    [0.004, 0.01],
    [0.296, 0.3],
    [0.504, 0.5],
    [0.505, 0.51],
    [0.996, 0.99],
    [0.99999, 0.99],
    [1, 1],
    [1.004, 1],
    [1.2, 1.2],
  ] as const)('rounds %f to the shown percent %f', ([ratio, expected]) => {
    expect(roundPercent(ratio)).toBe(expected)
    expect(fmt.percent(expected)).toBe(fmt.percent(ratio))
  })

  test('shows a share between none and all as neither 0% nor 100%', () => {
    expect(fmt.percent(0.0012)).toBe('1%')
    expect(fmt.percent(0.99999)).toBe('99%')
  })

  // Доля больше целого (платежи больше дохода) показывается как есть, а не обрезается до 100%.
  test('shows a share above the whole as it is', () => {
    expect(fmt.percent(1.2)).toBe('120%')
  })
})

describe('amount input', () => {
  test.for([
    { expected: 1_250_000, input: '1 250 000' },
    { expected: 1_250_000, input: '1\u00a0250\u00a0000' },
    { expected: null, input: '0' },
    { expected: null, input: '12,5' },
    { expected: null, input: '' },
    // Сумма — не больше 12 цифр.
    { expected: 999_999_999_999, input: '999 999 999 999' },
    { expected: null, input: '1 000 000 000 000' },
  ])('parses "$input" as $expected', ({ expected, input }) => {
    expect(parseAmount(input)).toBe(expected)
  })

  test.for([
    { expected: '1 250 000', input: '0012500a00' },
    { expected: '', input: '' },
    { expected: '0', input: '000' },
    { expected: '123 456 789 012', input: '1234567890123' },
    // Вставленная сумма с тийинами: без дробной части, а не в 100 раз больше.
    { expected: '650 000', input: '650 000,00' },
    { expected: '1 250 000', input: '1,250,000.50 UZS' },
    { expected: '1 250 000', input: '1250000.5' },
    // Точка или запятая между разрядами — не дробная часть.
    { expected: '1 250 000', input: '1.250.000' },
    // Запятая, случайно поставленная внутри набранной суммы, цифр не отбрасывает.
    { expected: '1 250 000', input: '1 250 0,00' },
    { expected: '650 000', input: '650 00.0' },
    { expected: '500', input: '5,00' },
  ])('formats "$input" while typing as "$expected"', ({ expected, input }) => {
    expect(formatAmountInput(input)).toBe(expected)
  })

  // Курсор отмечен символом | во вводе и в ожидаемом результате.
  test.for([
    { expected: '10 5|00', input: '1 05|00', name: 'digit inserted in the middle' },
    { expected: '1 5|00 000', input: '15|00 000', name: 'digit deleted in the middle' },
    { expected: '15| 000 000', input: '15|000 000', name: 'separator deleted with Backspace' },
    { expected: '1 000|', input: '1000|', name: 'digit typed at the end' },
    { expected: '|5', input: '0|5', name: 'caret inside dropped leading zeros' },
    { expected: '1 25|0', input: '1 2a5|0', name: 'non-digit pasted before the caret' },
    { expected: '650 000|', input: '650 000,00|', name: 'amount pasted with a fraction' },
    { expected: '|', input: '|', name: 'empty input' },
  ])('keeps the caret after the same digits: $name', ({ expected, input }) => {
    const { caret, value } = formatAmountInputAt(input.replace('|', ''), input.indexOf('|'))

    expect(`${value.slice(0, caret)}|${value.slice(caret)}`).toBe(expected)
  })
})
