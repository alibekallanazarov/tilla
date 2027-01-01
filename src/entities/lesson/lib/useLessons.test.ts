import { describe, expect, test } from 'vitest'

import { LOCALES, type Locale } from '~/shared/config'
import {
  annuityRate,
  annuitySchedule,
  DSTI_LIMIT,
  extraPaymentSavings,
  MIN_FUND_MONTHS,
  realValue,
  requiredMonthlySaving,
  RULE_50_30_20,
  ruleOf72,
} from '~/shared/lib/finance'

import type { Lesson } from '../model/types'
import { getLessons } from './useLessons'

// Шаблоны те же, что у словарей интерфейса (resources.test.ts).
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

const NBSP = '\u00a0'
// Знак процента после числа, как у форматтеров приложения (shared/lib/format): «50 %» в русском, «50%» в узбекском.
const PERCENT: Record<Locale, string> = { ru: `${NBSP}%`, uz: '%' }

// Доля целым числом процентов, как в тексте: 0,5 → «50».
const percentOf = (share: number): string => String(Math.round(share * 100))

// Строки уроков по пути: [['0.sections.1.text', '…'], …].
function textsOf(value: unknown, path = ''): [string, string][] {
  if (typeof value === 'string') {
    return [[path, value]]
  }

  if (typeof value !== 'object' || value === null) {
    return []
  }

  return Object.entries(value).flatMap(([key, nested]) => textsOf(nested, path ? `${path}.${key}` : key))
}

describe('lessons content', () => {
  test('has the same structure and correct answers in both languages', () => {
    const [uz, ru] = [getLessons('uz'), getLessons('ru')]

    expect(uz.map((lesson) => lesson.id)).toStrictEqual(ru.map((lesson) => lesson.id))
    // Те же разделы, вопросы и варианты ответов: пути всех строк совпадают.
    expect(textsOf(uz).map(([path]) => path)).toStrictEqual(textsOf(ru).map(([path]) => path))

    for (const [lessonIndex, lesson] of uz.entries()) {
      const twin = ru[lessonIndex]

      for (const [questionIndex, question] of lesson.quiz.entries()) {
        expect(question.correctIndex).toBe(twin?.quiz[questionIndex]?.correctIndex)
        // Верный ответ указывает на существующий вариант.
        expect(question.options[question.correctIndex]).toBeTypeOf('string')
      }
    }
  })

  // Сумму, срок или норму, исправленные в одном языке, второй показывал бы прежними.
  test('has the same numbers in both languages', () => {
    const numbersOf = (language: 'ru' | 'uz') =>
      textsOf(getLessons(language)).map(([path, text]) => [
        path,
        Array.from(text.matchAll(/\d+(?:[\s,]\d+)*/g), ([number]) => number.replaceAll(/\s/g, '')).toSorted((a, b) =>
          a.localeCompare(b),
        ),
      ])

    expect(numbersOf('uz')).toStrictEqual(numbersOf('ru'))
  })

  // Зачёт — половина верных ответов (isLessonPassed в entities/progress). Если половина верных ответов урока
  // стоит на одной позиции, его проходит тот, кто всегда выбирает один и тот же по счёту вариант. Позиции
  // в обоих языках одинаковые (тест выше), поэтому проверяется русская версия.
  test('does not let one answer position pass a lesson', () => {
    const passedByOnePosition = getLessons('ru')
      .filter(({ quiz }) => {
        const positions = quiz.map((question) => question.correctIndex)

        return positions.some((position) => positions.filter((p) => p === position).length * 2 >= quiz.length)
      })
      .map((lesson) => lesson.id)

    expect(passedByOnePosition).toStrictEqual([])
  })

  // Зачёт — не меньше половины верных ответов: урок без вопросов был бы пройден с результатом 0 из 0.
  test.for(LOCALES)('has questions in every %s lesson', (locale) => {
    const lessons = getLessons(locale)

    expect(lessons).not.toHaveLength(0)
    expect(lessons.filter(({ quiz }) => quiz.length === 0).map(({ id }) => id)).toStrictEqual([])
  })

  // Минуты заданы вручную: самый длинный урок не обещает меньше времени, чем более короткий.
  test.for(LOCALES)('promises the most minutes for the longest %s lesson', (locale) => {
    const lengthOf = (lesson: Lesson): number =>
      textsOf([lesson.sections, lesson.keyTakeaway, lesson.quiz]).reduce((sum, [, text]) => sum + text.length, 0)
    const lessons = getLessons(locale)
    const longest = lessons.toSorted((a, b) => lengthOf(b) - lengthOf(a))[0]

    expect(longest?.minutes).toBe(Math.max(...lessons.map(({ minutes }) => minutes)))
  })

  // Варианты ответа и заголовки разделов служат ключами React: повтор смешал бы два элемента одного списка.
  test.for(LOCALES)('repeats no option in a question and no heading in a %s lesson', (locale) => {
    const lists = getLessons(locale).flatMap(({ quiz, sections }) => [
      sections.map(({ heading }) => heading),
      ...quiz.map(({ options }) => options),
    ])

    expect(lists.filter((list) => new Set(list).size !== list.length)).toStrictEqual([])
  })

  // Нормы, по которым считает приложение, уроки называют теми же числами: это верные ответы их тестов.
  test.for(LOCALES)('gives the limits the app applies as correct answers in %s', (locale) => {
    const answersOf = (id: string) =>
      getLessons(locale)
        .find((lesson) => lesson.id === id)
        ?.quiz.map(({ correctIndex, options }) => options[correctIndex])

    expect(answersOf('budget')).toContain(`${percentOf(RULE_50_30_20.savings)}${PERCENT[locale]}`)
    expect(answersOf('credit')).toContain(`${percentOf(DSTI_LIMIT)}${PERCENT[locale]}`)
    expect(answersOf('emergency')).toContainEqual(
      expect.stringMatching(new RegExp(String.raw`^${String(MIN_FUND_MONTHS)}–\d`, 'u')),
    )
  })

  // Один термин для одного понятия (AGENTS.md, «Тексты»): деньги, которые добавляют к цели или вкладу, —
  // «пополнение» (toʻldirish), а сумма на чёрный день — «подушка безопасности» (moliyaviy zaxira).
  test('uses the app terms for contributions and the emergency fund', () => {
    const emergency = getLessons('ru').find((lesson) => lesson.id === 'emergency')

    expect(JSON.stringify(getLessons('ru'))).not.toMatch(/взнос/iu)
    expect(JSON.stringify(getLessons('uz'))).not.toMatch(/badal/iu)
    expect(JSON.stringify(emergency)).not.toMatch(/запас/iu)
  })

  // Главная считает месяцы подушки по всем расходам, кроме сбережений (averageMonthlyExpenses): совет копить
  // на «обязательные» дал бы сумму, которую она назвала бы недостаточной.
  test('counts the emergency fund from the same expenses as the app', () => {
    const [ru, uz] = [getLessons('ru'), getLessons('uz')].map((list) => list.find(({ id }) => id === 'emergency'))

    expect(JSON.stringify(ru)).not.toMatch(/обязательных расход/iu)
    expect(JSON.stringify(uz)).not.toMatch(/majburiy xarajat/iu)
  })

  // Без непонятных сокращений (AGENTS.md, «Тексты»): банк называется полностью, как в узбекском «Markaziy bank».
  test('names the Central Bank in full', () => {
    expect(JSON.stringify(getLessons('ru'))).not.toMatch(/ЦБ/u)
  })

  // Термин переводится одним словом, как в словарях интерфейса (resources.test.ts): текст урока с термином
  // на русском содержит его перевод и на узбекском. Уроки устроены одинаково, поэтому тексты сравниваются по пути.
  test.for([
    ['долг', 'qarz'],
    ['операци', 'operatsiya'],
    ['ориентир', 'moʻljal'],
    ['подушк', 'zaxira'],
    ['пополн', 'toʻldir'],
    ['рассрочк', 'nasiya'],
  ] as const)('translates «%s» with one Uzbek term («%s»)', ([ruTerm, uzTerm]) => {
    const uzTexts = new Map(textsOf(getLessons('uz')))
    const mismatches = textsOf(getLessons('ru'))
      .filter(([, text]) => text.toLowerCase().includes(ruTerm))
      .filter(([path]) => !uzTexts.get(path)?.toLowerCase().includes(uzTerm))
      .map(([path]) => path)

    expect(mismatches).toStrictEqual([])
  })

  test('uses official Uzbek apostrophes', () => {
    // oʻ/gʻ (U+02BB) и tutuq belgisi (U+02BC) стоят между буквами; ASCII-кавычки там запрещены.
    expect(JSON.stringify(getLessons('uz'))).not.toMatch(/\p{L}['`‘’]\p{L}/u)
  })

  // ʻ (U+02BB) — только знак букв oʻ и gʻ; после других букв нужен tutuq belgisi ʼ (U+02BC), и наоборот.
  test('puts ʻ only after o and g, and ʼ not after them', () => {
    const text = JSON.stringify(getLessons('uz'))

    expect(text).not.toMatch(/(?<![og])ʻ/iu)
    expect(text).not.toMatch(/[og]ʼ/iu)
  })

  // Строка, которую забыли перевести, осталась бы русской: кириллицы в узбекских уроках нет.
  test('has no text left in Cyrillic in Uzbek', () => {
    expect(textsOf(getLessons('uz')).filter(([, text]) => /\p{Script=Cyrillic}/u.test(text))).toStrictEqual([])
  })

  // Без длинных тире, восклицательных знаков и похвалы (AGENTS.md, «Тексты»).
  test.for(LOCALES)('has no long dashes, exclamation marks or praise in %s', (locale) => {
    const texts = textsOf(getLessons(locale))

    expect(texts.filter(([, text]) => text.includes(LONG_DASH))).toStrictEqual([])
    expect(texts.filter(([, text]) => text.includes('!'))).toStrictEqual([])
    expect(texts.filter(([, text]) => PRAISE.test(text))).toStrictEqual([])
  })

  // Сумму из форматтеров приложения строка не разрывает (shared/lib/format): разряды, сокращение и валюта
  // соединены неразрывным пробелом. Число в тексте урока набрано вручную, и обычный пробел в нём дал бы на экране
  // «600» в конце строки и «000 сумов» в начале следующей, а после сокращения — «200 млн» и «сумов».
  test.for(LOCALES)('lets no number break across lines in %s', (locale) => {
    const breakable = textsOf(getLessons(locale)).filter(([, text]) => BREAKABLE_SUM.some((space) => space.test(text)))

    expect(breakable).toStrictEqual([])
  })

  // Иначе урок писал бы «50%», а калькулятор рядом «50 %» (AGENTS.md, «Тексты»).
  test.for(LOCALES)('writes percents like the app formatters in %s', (locale) => {
    const signs = textsOf(getLessons(locale)).flatMap(([path, text]) =>
      Array.from(text.matchAll(/(?<=\d)\s*%/gu), ([sign]) => [path, sign]),
    )

    expect(signs).not.toHaveLength(0)
    expect(signs.filter(([, sign]) => sign !== PERCENT[locale])).toStrictEqual([])
  })

  test('has no officialese in Russian', () => {
    const texts = textsOf(getLessons('ru'))

    expect(texts.filter(([, text]) => OFFICIALESE.some((word) => word.test(text)))).toStrictEqual([])
  })
})

// Суммы в примерах считаются функциями shared/lib/finance (AGENTS.md, «Данные»): урок с прежним числом спорил бы
// с калькулятором. Условия примера взяты из текста урока; числа в обоих языках одинаковые (тест выше).
describe('lesson examples', () => {
  const MILLION: Record<Locale, string> = { ru: 'млн', uz: 'mln' }
  // «Около 1,4 млн»: до десятых миллиона. Разряды и сокращение в тексте урока соединены неразрывным пробелом (тест
  // «lets no number break across lines»).
  const millions = (amount: number, locale: Locale): string =>
    `${String(Math.round(amount / 100_000) / 10).replace('.', ',')}${NBSP}${MILLION[locale]}`
  // «Около 533 000»: до тысяч.
  const thousands = (amount: number): string => `${String(Math.round(amount / 1000))}${NBSP}000`
  const textOf = (locale: Locale, id: string): string =>
    JSON.stringify(getLessons(locale).find((lesson) => lesson.id === id) ?? null)

  // Правило 72 при 18% годовых.
  test.for(LOCALES)('take the doubling time from the rule of 72 (%s)', (locale) => {
    expect(textOf(locale, 'compound')).toContain(`72 / 18 = ${String(ruleOf72(18))} `)
  })

  // Через год нужно 12 млн, 3 млн уже есть; те же 12 млн с нуля за полтора года. Покупка за 20 млн через 2 года
  // при инфляции 7%: цена, покупательная способность которой тогда равна сегодняшним 20 млн.
  test.for(LOCALES)('take the monthly saving and the future price of a goal from the app formulas (%s)', (locale) => {
    const text = textOf(locale, 'goal')

    expect(text).toContain(thousands(requiredMonthlySaving(12_000_000, 3_000_000, 12)))
    expect(text).toContain(thousands(requiredMonthlySaving(12_000_000, 0, 18)))
    expect(text).toContain(millions(20_000_000 / realValue(1, 7, 2), locale))
  })

  // Телефон за 6 млн в рассрочку на 12 платежей по 600 000.
  test.for(LOCALES)('take the rate of an installment from its calculator (%s)', (locale) => {
    const rate = annuityRate(6_000_000, 600_000, 12) ?? Number.NaN

    expect(textOf(locale, 'installment')).toContain(` ${String(Math.round(rate))}${PERCENT[locale]} `)
  })

  // Микрозайм 5 млн на год под 48% и под 24%: платёж и переплата по аннуитетному графику.
  test.for(LOCALES)('take the payment and the overpayment of a microloan from the loan schedule (%s)', (locale) => {
    const text = textOf(locale, 'microloan')
    const { overpayment, payments } = annuitySchedule(5_000_000, 48, 12)

    expect(text).toContain(thousands(payments[0]?.payment ?? Number.NaN))
    expect(text).toContain(millions(overpayment, locale))
    expect(text).toContain(thousands(annuitySchedule(5_000_000, 24, 12).overpayment))
  })

  // Два долга по 10 млн на 2 года, каждый месяц на 500 000 больше: экономия, которую показала бы подсказка
  // на экране долгов.
  test.for(LOCALES)('take the savings of paying more from the payoff advice (%s)', (locale) => {
    const text = textOf(locale, 'payoff')
    const savings = (annualRate: number): number => {
      const payment = annuitySchedule(10_000_000, annualRate, 24).payments[0]?.payment ?? Number.NaN

      return extraPaymentSavings({ annualRate, extra: 500_000, months: 24, payment })
    }

    expect(text).toContain(millions(savings(48), locale))
    expect(text).toContain(millions(savings(24), locale))
  })
})
