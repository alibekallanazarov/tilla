import { describe, expect, test } from 'vitest'

import { ru } from './ru'
import { uz } from './uz'

const PLURAL_SUFFIX = /_(zero|one|two|few|many|other)$/

// Строки словаря по полному ключу: { 'home.fundAria': '…' }.
function entriesOf(value: unknown, prefix = ''): [string, string][] {
  if (typeof value !== 'object' || value === null) {
    return [[prefix, String(value)]]
  }

  return Object.entries(value).flatMap(([key, nested]) => entriesOf(nested, prefix ? `${prefix}.${key}` : key))
}

// Части строк, найденные по шаблону: { 'goals.preview': {'</b> <b> {{amount}}'} }. Плюральные формы одного ключа
// собраны вместе (у языков разные плюральные категории), но не склеены: форма, потерявшая часть, даст второй вариант.
function partsOf(dictionary: unknown, pattern: RegExp): Record<string, Set<string>> {
  const parts: Record<string, Set<string>> = {}

  for (const [key, text] of entriesOf(dictionary)) {
    const variants = (parts[key.replace(PLURAL_SUFFIX, '')] ??= new Set())
    const found = Array.from(text.matchAll(pattern), ([part]) => part.replaceAll(/\s/g, ''))
    variants.add(found.toSorted((a, b) => a.localeCompare(b)).join(' '))
  }

  return parts
}

// Плюральные формы каждого ключа: { 'common.months': ['few', 'many', 'one', 'other'] }.
function pluralForms(value: unknown, prefix = ''): Record<string, string[]> {
  if (typeof value !== 'object' || value === null) {
    const [, base = '', form] = /^(.*)_(zero|one|two|few|many|other)$/.exec(prefix) ?? []

    return form ? { [base]: [form] } : {}
  }

  const forms: Record<string, string[]> = {}
  for (const [key, nested] of Object.entries(value)) {
    for (const [base, list] of Object.entries(pluralForms(nested, prefix ? `${prefix}.${key}` : key))) {
      forms[base] = [...(forms[base] ?? []), ...list].toSorted((a, b) => a.localeCompare(b))
    }
  }

  return forms
}

describe('dictionaries', () => {
  // Типы проверяют подстановки только русских строк: с опечаткой в узбекской на экране осталось бы «{{amount}}».
  test('uz and ru have the same keys, placeholders and tags', () => {
    const pattern = /\{\{\w+\}\}|<\/?\w+>/g

    expect(partsOf(uz, pattern)).toStrictEqual(partsOf(ru, pattern))
  })

  // Норму или предел, исправленные в одном языке, второй показывал бы прежними.
  test('uz and ru have the same numbers', () => {
    const pattern = /\d+(?:[\s,]\d+)*/g

    expect(partsOf(uz, pattern)).toStrictEqual(partsOf(ru, pattern))
  })

  // i18next выбирает форму по Intl.PluralRules: без нужной формы он показал бы ключ вместо текста.
  test.for([
    ['ru', ru],
    ['uz', uz],
  ] as const)('%s has every plural form of its language', ([locale, dictionary]) => {
    const categories = new Intl.PluralRules(locale)
      .resolvedOptions()
      .pluralCategories.toSorted((a, b) => a.localeCompare(b))
    const forms = pluralForms(dictionary)
    const expected = Object.fromEntries(Object.keys(forms).map((key) => [key, categories]))

    expect(Object.keys(forms)).not.toHaveLength(0)
    expect(forms).toStrictEqual(expected)
  })

  // Строки *Aria читает только скринридер: диапазон «3–6» он может прочитать как «3 тире 6», поэтому его
  // пишут словами («от 3 до 6»).
  test.for([
    ['ru', ru],
    ['uz', uz],
  ] as const)('%s spells out number ranges in screen reader texts', ([, dictionary]) => {
    const ariaTexts = entriesOf(dictionary).filter(([key]) => key.endsWith('Aria'))

    expect(ariaTexts).not.toHaveLength(0)
    expect(ariaTexts.filter(([, text]) => /\d\s*–\s*\d/.test(text))).toStrictEqual([])
  })

  // Один термин для одного понятия (AGENTS.md, «Тексты»): добавленные деньги — «пополнение» (toʻldirish),
  // вложенные за всё время — «вложено» (kiritilgan), а не «взнос» (badal).
  test('use the app terms for contributions', () => {
    expect(JSON.stringify(ru)).not.toMatch(/взнос/iu)
    expect(JSON.stringify(uz)).not.toMatch(/badal/iu)
  })

  // Без непонятных сокращений (AGENTS.md, «Тексты»): банк называется полностью, как в узбекском «Markaziy bank».
  test('name the Central Bank in full', () => {
    expect(JSON.stringify(ru)).not.toMatch(/ЦБ/u)
  })

  // Термин переводится одним словом: строка с термином на русском содержит его перевод и на узбекском.
  test.for([
    ['долг', 'qarz'],
    ['операци', 'operatsiya'],
    ['ориентир', 'moʻljal'],
    ['подушк', 'zaxira'],
    ['пополн', 'toʻldir'],
    ['рассрочк', 'nasiya'],
  ] as const)('translate «%s» with one Uzbek term («%s»)', ([ruTerm, uzTerm]) => {
    const uzTexts = new Map(entriesOf(uz))
    const mismatches = entriesOf(ru)
      .filter(([, text]) => text.toLowerCase().includes(ruTerm))
      .filter(([key]) => !uzTexts.get(key)?.toLowerCase().includes(uzTerm))
      .map(([key]) => key)

    expect(mismatches).toStrictEqual([])
  })

  test('use official Uzbek apostrophes (ʻ, ʼ) instead of ASCII quotes', () => {
    // oʻ/gʻ (U+02BB) и tutuq belgisi (U+02BC) стоят между буквами; ASCII-кавычки там запрещены.
    expect(JSON.stringify(uz)).not.toMatch(/\p{L}['`‘’]\p{L}/u)
  })

  // ʻ (U+02BB) — только знак букв oʻ и gʻ; после других букв нужен tutuq belgisi ʼ (U+02BC), и наоборот.
  test('put ʻ only after o and g, and ʼ not after them', () => {
    const text = JSON.stringify(uz)

    expect(text).not.toMatch(/(?<![og])ʻ/iu)
    expect(text).not.toMatch(/[og]ʼ/iu)
  })
})
