import { createInstance } from 'i18next'
import { beforeAll, describe, expect, test } from 'vitest'

import { DSTI_LIMIT, MIN_FUND_MONTHS, RULE_50_30_20 } from '~/shared/lib/finance'

import { ru } from './ru'
import { uz } from './uz'

const DICTIONARIES = [
  ['ru', ru],
  ['uz', uz],
] as const
const PLURAL_SUFFIX = /_(zero|one|two|few|many|other)$/

// Обычный пробел внутри суммы: после цифры — перед разрядами, сокращением или валютой, после сокращения — перед
// валютой.
const BREAKABLE_SUM = [
  /\d (?:\d{3}(?!\d)|ming|mln|mlrd|soʻm|trln|млн|млрд|сум|трлн|тыс\.)/u,
  /(?:ming|mln|mlrd|trln|млн|млрд|трлн|тыс\.) (?:soʻm|сум)/u,
]
// Длинное тире (AGENTS.md, «Тексты»). Короткое тире между числами («3–6») — диапазон, его правило не касается.
const LONG_DASH = '—'
// Канцелярит (AGENTS.md, «Тексты»). Слово ищется с его начала: «появляется» под шаблон не подпадает.
const OFFICIALESE = [
  // «Данный» вместо «этот», только единственное число: формы множественного те же, что у существительного «данные».
  /(?<!\p{L})данн(?:ая|ого|ое|ой|ом|ому|ую|ый)(?!\p{L})/iu,
  /(?<!\p{L})осуществ/iu,
  // «Составляет» в значении «равно»; «составьте список» под шаблон не подпадает.
  /(?<!\p{L})составля(?:ет|ют)(?!\p{L})/iu,
  /(?<!\p{L})явля(?:ет|ют)ся(?!\p{L})/iu,
]
// Похвала: слово целиком в любом регистре. «Отличается» и «супермаркет» под шаблон не подпадают.
const PRAISE = /(?<![\p{L}ʻʼ])(?:ajoyib|barakalla|ofarin|браво|молодец|молодцы|отлично|супер)(?![\p{L}ʻʼ])/iu
// Подписи, которые не называют ни действия, ни места: «Готово», «Далее», «ОК» (латиницей и кириллицей)
// и их узбекские соответствия.
const VAGUE_LABELS = ['davom etish', 'keyingi', 'ok', 'tayyor', 'готово', 'далее', 'ок']

// Доля целым числом процентов, как в тексте: 0,5 → «50».
const percentOf = (share: number): string => String(Math.round(share * 100))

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
  test.for(DICTIONARIES)('%s has every plural form of its language', ([locale, dictionary]) => {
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
  test.for(DICTIONARIES)('%s spells out number ranges in screen reader texts', ([, dictionary]) => {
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

  // Строка, которую забыли перевести, осталась бы русской: кириллицы в узбекском словаре нет.
  test('uz has no text left in Cyrillic', () => {
    expect(entriesOf(uz).filter(([, text]) => /\p{Script=Cyrillic}/u.test(text))).toStrictEqual([])
  })

  // Без длинных тире, восклицательных знаков и похвалы (AGENTS.md, «Тексты»).
  test.for(DICTIONARIES)('%s has no long dashes, exclamation marks or praise', ([, dictionary]) => {
    const texts = entriesOf(dictionary)

    expect(texts.filter(([, text]) => text.includes(LONG_DASH))).toStrictEqual([])
    expect(texts.filter(([, text]) => text.includes('!'))).toStrictEqual([])
    expect(texts.filter(([, text]) => PRAISE.test(text))).toStrictEqual([])
  })

  test('ru has no officialese', () => {
    const texts = entriesOf(ru)

    expect(texts.filter(([, text]) => OFFICIALESE.some((word) => word.test(text)))).toStrictEqual([])
  })

  // Сумму из форматтеров строка не разрывает (shared/lib/format). Сумма, набранная в тексте вручную, тоже остаётся
  // на одной строке: разряды, сокращение и валюта соединены неразрывным пробелом.
  test.for(DICTIONARIES)('%s lets no sum typed by hand break across lines', ([, dictionary]) => {
    const breakable = entriesOf(dictionary).filter(([, text]) => BREAKABLE_SUM.some((space) => space.test(text)))

    expect(breakable).toStrictEqual([])
  })

  // Процент, набранный вручную, записан как у форматтеров (shared/lib/format): «50 %» с неразрывным пробелом в русском,
  // «50%» в узбекском (AGENTS.md, «Тексты»).
  test.for([
    ['ru', ru, '\u00a0%'],
    ['uz', uz, '%'],
  ] as const)('%s writes percents like the formatters', ([, dictionary, percent]) => {
    const signs = entriesOf(dictionary).flatMap(([key, text]) =>
      Array.from(text.matchAll(/(?<=\d)\s*%/gu), ([sign]) => [key, sign]),
    )

    expect(signs).not.toHaveLength(0)
    expect(signs.filter(([, sign]) => sign !== percent)).toStrictEqual([])
  })

  // Кнопка называет действие («Создать цель») или место, куда ведёт («К урокам») (AGENTS.md, «Тексты»).
  test.for(DICTIONARIES)('%s has no label that is just «Done», «Next» or «OK»', ([, dictionary]) => {
    const vague = entriesOf(dictionary).filter(([, text]) => VAGUE_LABELS.includes(text.trim().toLowerCase()))

    expect(vague).toStrictEqual([])
  })

  // Попап Telegram с текстом длиннее лимита не открывается (popup.show в @tma.js/sdk отклоняет заголовок и подпись
  // кнопки длиннее 64 знаков и сообщение длиннее 256), и удаление всех данных молча не подтверждалось бы.
  test.for(DICTIONARIES)('%s keeps the texts of the Telegram popup within its limits', ([, { common, settings }]) => {
    const short = [common.cancel, settings.reset, settings.resetTitle]

    expect(short.filter((label) => label.length > 64)).toStrictEqual([])
    expect(settings.resetText.length).toBeLessThanOrEqual(256)
  })

  // Ошибка поля начинается с действия (AGENTS.md, «Тексты»): «Введите…», «Выберите…», а не «Значение не может быть…».
  // В узбекском глагол стоит в конце предложения, поэтому там строка действием заканчивается. Новый глагол
  // добавляется в шаблон своего языка.
  test.for([
    ['ru', ru, /^(?:Введите|Выберите|Проверьте)(?!\p{L})/u],
    ['uz', uz, /(?<![\p{L}ʻʼ])(?:kiriting|tanlang|tekshiring)$/u],
  ] as const)('%s field errors name the action to take', ([, dictionary, action]) => {
    const errors = entriesOf(dictionary).filter(([key]) => key.startsWith('validation.') || key === 'common.amountMax')

    expect(errors).not.toHaveLength(0)
    expect(errors.filter(([, text]) => !action.test(text))).toStrictEqual([])
  })

  // Нормы записаны в строках числами. Строка называет то же число, что и константа, по которой считает приложение:
  // после изменения одной константы экран спорил бы сам с собой. Перед «%» в русском стоит неразрывный пробел.
  test.for([
    {
      keys: [
        'debts.shareHigh',
        'debts.shareOk',
        'tools.dstiDebtsHigh',
        'tools.dstiHigh',
        'tools.dstiHighLongTerm',
        'tools.dstiOk',
        'tools.installmentDebtsHigh',
        'tools.installmentHigh',
      ],
      name: 'the debt load limit',
      number: new RegExp(String.raw`(?<!\d)${percentOf(DSTI_LIMIT)}\s?%`, 'u'),
    },
    {
      keys: ['buckets.noIncome', 'budget.ruleTitle', 'home.insights.allGood'],
      name: 'the shares of the budget rule',
      number: new RegExp(
        String.raw`(?<!\d)${percentOf(RULE_50_30_20.needs)}/${percentOf(RULE_50_30_20.wants)}/` +
          String.raw`${percentOf(RULE_50_30_20.savings)}(?!\d)`,
        'u',
      ),
    },
    {
      keys: [
        'home.fundAria',
        'home.fundTarget',
        'home.fundUnknownAria',
        'home.insights.lowFund',
        'home.insights.lowFundGoal',
        'home.lessonReasons.lowFund',
      ],
      name: 'the smallest emergency fund',
      number: new RegExp(String.raw`(?<!\d)${String(MIN_FUND_MONTHS)}(?!\d)`, 'u'),
    },
  ])('name $name by the number the app counts with', ({ keys, number }) => {
    const mismatches = DICTIONARIES.flatMap(([locale, dictionary]) => {
      const texts = new Map(entriesOf(dictionary))

      return keys.filter((key) => !number.test(texts.get(key) ?? '')).map((key) => `${locale}: ${key}`)
    })

    expect(mismatches).toStrictEqual([])
  })
})

// Форму по числу выбирает i18next, как в приложении: проверяется текст, который увидит пользователь.
describe('plural forms', () => {
  const i18n = createInstance()

  beforeAll(async () => {
    await i18n.init({
      interpolation: { escapeValue: false },
      resources: { ru: { translation: ru }, uz: { translation: uz } },
    })
  })

  // В русском три формы: 1 и 21 — одна, 2 и 22 — другая, 5 и 11 — третья.
  test.for([
    [1, 'месяц', 'год', 'платёж', 'вопрос', 'урока'],
    [2, 'месяца', 'года', 'платежа', 'вопроса', 'уроков'],
    [5, 'месяцев', 'лет', 'платежей', 'вопросов', 'уроков'],
    [11, 'месяцев', 'лет', 'платежей', 'вопросов', 'уроков'],
    [21, 'месяц', 'год', 'платёж', 'вопрос', 'урока'],
    [22, 'месяца', 'года', 'платежа', 'вопроса', 'уроков'],
  ] as const)('ru picks the plural form for %i («%s»)', ([count, month, year, payment, question, lesson]) => {
    const t = i18n.getFixedT('ru')

    expect(t('common.months', { count })).toBe(`${String(count)} ${month}`)
    expect(t('common.years', { count })).toBe(`${String(count)} ${year}`)
    expect(t('debts.paymentsLeft', { amount: '1 000 сум', count })).toBe(`${String(count)} ${payment} по 1 000 сум`)
    expect(t('learn.questions', { count, minutes: 3 })).toBe(`3 мин, ${String(count)} ${question}`)
    expect(t('learn.completed', { count, done: 0 })).toBe(`Пройдено 0 из ${String(count)} ${lesson}`)
  })

  // В узбекском после числительного существительное стоит в единственном числе: форма одна для любого числа.
  test.for([1, 2, 5, 11, 21, 22])('uz keeps the same form for %i', (count) => {
    const t = i18n.getFixedT('uz')

    expect(t('common.months', { count })).toBe(`${String(count)} oy`)
    expect(t('common.years', { count })).toBe(`${String(count)} yil`)
    expect(t('debts.paymentsLeft', { amount: '1 000 soʻm', count })).toBe(`1 000 soʻmdan ${String(count)} ta toʻlov`)
    expect(t('learn.questions', { count, minutes: 3 })).toBe(`3 daqiqa, ${String(count)} ta savol`)
    expect(t('learn.completed', { count, done: 0 })).toBe(`${String(count)} ta darsdan 0 tasi tugallandi`)
  })
})
