import { useEffect, useId, useMemo, useRef } from 'react'

import { ChevronLeft, ChevronRight, Plus, Receipt } from '@gravity-ui/icons'
import { Button, buttonVariants, Card, Typography } from '@heroui/react'
import { getRouteApi, Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import {
  BucketStrip,
  categoryTone,
  getCategory,
  summarizeMonth,
  TONE_BAR_CLASS,
  useTransactionStore,
  type Transaction,
} from '~/entities/transaction'

import { useFormatters } from '~/shared/config'
import { classNames } from '~/shared/lib/class-names'
import { monthEnd, monthKeyOf, shiftDay, shiftMonth, todayIso } from '~/shared/lib/date'
import { CardHeading } from '~/shared/ui/card-heading'
import { EmptyState } from '~/shared/ui/empty-state'
import { IconTile } from '~/shared/ui/icon-tile'

const route = getRouteApi('/budget')

export function BudgetPage() {
  const { t } = useTranslation()
  const fmt = useFormatters()
  const transactions = useTransactionStore((s) => s.transactions)
  const today = todayIso()
  const currentMonth = monthKeyOf(today)
  // Месяц хранится в параметрах поиска: после формы операции экран возвращается к нему, а не к текущему.
  // Будущего месяца нет: такой параметр показывает текущий.
  const monthKey = route.useSearch({
    select: ({ month }) => (month !== undefined && month < currentMonth ? month : currentMonth),
  })

  const summary = useMemo(() => summarizeMonth(transactions, monthKey), [monthKey, transactions])
  const days = useMemo(
    () =>
      groupByDay(
        transactions.filter((tx) => monthKeyOf(tx.date) === monthKey).sort((a, b) => b.date.localeCompare(a.date)),
      ),
    [monthKey, transactions],
  )

  const dayIdPrefix = useId()
  // Заголовок дня: два последних дня словами, остальные датой.
  const dayTitle = (date: string): string => {
    if (date === today) {
      return t('budget.today')
    }

    return date === shiftDay(today, -1) ? t('budget.yesterday') : fmt.day(date)
  }

  // Полосы считаются от самой крупной категории, поэтому лидер всегда занимает всю ширину.
  const maxCategory = summary.byCategory[0]?.amount ?? 0

  const navigate = route.useNavigate()
  // replace: смена месяца не добавляет шагов в историю, «Назад» из формы операции ведёт сразу сюда.
  // Текущий месяц берётся в момент нажатия, а не из рендера: на экране, открытом до полуночи, пустой параметр
  // вместо прошлого месяца открыл бы уже новый.
  const openMonth = (key: string): void => {
    void navigate({ replace: true, search: key === monthKeyOf(todayIso()) ? {} : { month: key } })
  }

  // На текущем месяце кнопка отключается, и фокус с неё упал бы на <body> (WCAG 2.4.3): он переходит на заголовок.
  // Только после отрисовки нового месяца: раньше скринридер назвал бы прежний.
  const isLastMonth = monthKey >= currentMonth
  const titleRef = useRef<HTMLHeadingElement>(null)
  const isNextMonthPressed = useRef(false)
  useEffect(() => {
    if (isNextMonthPressed.current && isLastMonth) {
      titleRef.current?.focus({ preventScroll: true })
    }

    isNextMonthPressed.current = false
  }, [isLastMonth, monthKey])

  return (
    <div className="flex flex-col gap-3">
      <header className="flex items-center justify-between gap-2 pb-2">
        <Button
          aria-label={t('budget.prevMonth')}
          isIconOnly
          onPress={() => {
            openMonth(shiftMonth(monthKey, -1))
          }}
          size="lg"
          variant="tertiary"
        >
          <ChevronLeft aria-hidden />
        </Button>
        {/* tabIndex: при смене экрана RootLayout переводит фокус на заголовок. aria-live: месяц меняют кнопки
            на этом же экране, и без него скринридер о новом месяце не сказал бы (WCAG 4.1.3). */}
        <Typography.Heading aria-live="polite" className="text-2xl outline-none" level={1} ref={titleRef} tabIndex={-1}>
          {fmt.month(monthKey)}
        </Typography.Heading>
        <Button
          aria-label={t('budget.nextMonth')}
          isDisabled={isLastMonth}
          isIconOnly
          onPress={() => {
            isNextMonthPressed.current = true
            openMonth(shiftMonth(monthKey, 1))
          }}
          size="lg"
          variant="tertiary"
        >
          <ChevronRight aria-hidden />
        </Button>
      </header>

      {/* Из прошлого месяца форма открывается с его последним днём, а не с сегодняшней датой. */}
      <Link
        className={buttonVariants({ fullWidth: true, size: 'lg' })}
        search={monthKey === currentMonth ? {} : { date: monthEnd(monthKey) }}
        to="/transactions/new"
      >
        <Plus aria-hidden />
        {t('budget.add')}
      </Link>

      {days.length === 0 ? (
        <EmptyState icon={Receipt} text={t('budget.emptyText')} title={t('budget.emptyTitle')} />
      ) : (
        <>
          {summary.byCategory.length > 0 ? (
            <Card>
              {/* flex-wrap: итог из 12 цифр рядом с заголовком не помещается на экране 320px. */}
              <Card.Header className="flex-row flex-wrap items-baseline justify-between gap-x-3">
                <CardHeading>{t('budget.byCategory')}</CardHeading>
                <span className="font-semibold whitespace-nowrap tabular-nums">{fmt.money(summary.expenses)}</span>
              </Card.Header>
              <ul className="flex flex-col gap-3" role="list">
                {summary.byCategory.map(({ amount, categoryId }) => {
                  const category = getCategory(categoryId)
                  const tone = categoryTone(category)

                  return (
                    <li
                      className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1"
                      key={categoryId}
                    >
                      <span className="row-span-2">
                        <IconTile icon={category.icon} size="sm" tone={tone} />
                      </span>
                      <span className="wrap-break-word hyphens-auto">{t(`categories.${categoryId}`)}</span>
                      {/* Слово валюты слышит только скринридер: на экране 320px оно сжимало название категории,
                          а единица названа в итоге карточки. */}
                      <span className="text-end whitespace-nowrap tabular-nums">
                        {fmt.amount(amount)}
                        <span className="sr-only"> {t('common.currency')}</span>
                      </span>
                      <span aria-hidden className="col-span-2 h-1.5 overflow-hidden rounded-full bg-default">
                        <span
                          className={classNames('block h-full rounded-full', TONE_BAR_CLASS[tone])}
                          style={{ width: `${String(maxCategory ? (amount / maxCategory) * 100 : 0)}%` }}
                        />
                      </span>
                    </li>
                  )
                })}
              </ul>
            </Card>
          ) : null}

          <Card>
            <Card.Header>
              <CardHeading>{t('budget.ruleTitle')}</CardHeading>
              {/* Доход месяца: правило делит именно его, а расходы названы в карточке выше. */}
              <Card.Description className="tabular-nums">
                {t('home.income')}: {fmt.money(summary.income)}
              </Card.Description>
            </Card.Header>
            <BucketStrip isDetailed summary={summary} />
          </Card>

          <Card className="gap-1 overflow-hidden px-0 pb-1">
            <Card.Header className="px-4">
              <CardHeading>{t('budget.operations')}</CardHeading>
            </Card.Header>
            {days.map(([date, dayTransactions]) => (
              // Раздел назван своим заголовком, а не копией его текста в aria-label.
              <section aria-labelledby={`${dayIdPrefix}-${date}`} key={date}>
                <Typography.Heading
                  className="px-4 pt-3 pb-1 text-sm tracking-normal"
                  color="muted"
                  id={`${dayIdPrefix}-${date}`}
                  level={3}
                  weight="normal"
                >
                  {dayTitle(date)}
                </Typography.Heading>
                <ul className="divide-y divide-separator" role="list">
                  {dayTransactions.map((tx) => {
                    const category = getCategory(tx.categoryId)
                    const title = t(`categories.${category.id}`)

                    return (
                      <li key={tx.id}>
                        {/* Операция открывается на редактирование; удаление — на том же экране. */}
                        <Link
                          className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 row-link px-4 py-2"
                          params={{ transactionId: tx.id }}
                          to="/transactions/$transactionId"
                        >
                          <IconTile icon={category.icon} tone={categoryTone(category)} />
                          <span className="flex min-w-0 flex-col">
                            <strong className="line-clamp-2 font-semibold wrap-break-word hyphens-auto">
                              {tx.note || title}
                            </strong>
                            {tx.note ? <span className="truncate text-sm text-muted">{title}</span> : null}
                          </span>
                          <span
                            className={classNames(
                              'whitespace-nowrap tabular-nums',
                              tx.type === 'income' && 'text-success-soft-foreground',
                            )}
                          >
                            {/* Сумма со знаком: доход +, расход −; валюта — как в списке категорий выше. */}
                            {tx.type === 'income' ? '+' : '−'}
                            {fmt.amount(tx.amount)}
                            <span className="sr-only"> {t('common.currency')}</span>
                          </span>
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              </section>
            ))}
          </Card>
        </>
      )}
    </div>
  )
}

// Операции одного месяца по дням; порядок дней и операций тот же, что на входе (сначала новые).
function groupByDay(transactions: readonly Transaction[]): [string, Transaction[]][] {
  const days = new Map<string, Transaction[]>()

  for (const tx of transactions) {
    days.set(tx.date, [...(days.get(tx.date) ?? []), tx])
  }

  return [...days]
}
