import { useId, useMemo, useState } from 'react'

import { ChevronRight, CircleCheck, CircleInfo, Gear, Plus, TriangleExclamation } from '@gravity-ui/icons'
import { buttonVariants, Card, Description, ProgressBar, Typography } from '@heroui/react'
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { useNextLesson } from '~/features/next-lesson'

import { DebtSummaryView, summarizeDebts, useDebtStore } from '~/entities/debt'
import { goalProgress, isReserveGoal, reserveFundMonths, useGoalStore } from '~/entities/goal'
import { getLevel, LEVEL_TITLE_KEYS, useProgressStore } from '~/entities/progress'
import {
  averageMonthlyExpenses,
  BucketStrip,
  buildInsights,
  summarizeMonth,
  useTransactionStore,
  type Insight,
} from '~/entities/transaction'

import { useFormatters } from '~/shared/config'
import { classNames } from '~/shared/lib/class-names'
import { monthKeyOf, todayIso } from '~/shared/lib/date'
import { MIN_FUND_MONTHS, RULE_50_30_20 } from '~/shared/lib/finance'
import { getTelegramFirstName, isSettingsButtonAvailable } from '~/shared/lib/telegram'
import { CardHeading } from '~/shared/ui/card-heading'
import { IconTile, type Tone } from '~/shared/ui/icon-tile'
import { LogoMark } from '~/shared/ui/logo'
import { MoneyFigure } from '~/shared/ui/money-figure'
import { TargetMeter } from '~/shared/ui/target-meter'

// Знак для каждого совета: форма и тон иконки повторяют смысл текста (проблема, осторожно, заметка, порядок).
const INSIGHT_MARK: Record<Insight['kind'], { icon: typeof CircleInfo; tone: Tone }> = {
  allGood: { icon: CircleCheck, tone: 'success' },
  celebrations: { icon: CircleInfo, tone: 'default' },
  empty: { icon: CircleInfo, tone: 'default' },
  lowFund: { icon: TriangleExclamation, tone: 'warning' },
  needsOver: { icon: TriangleExclamation, tone: 'warning' },
  overspend: { icon: TriangleExclamation, tone: 'danger' },
  savingsLow: { icon: CircleInfo, tone: 'default' },
  wantsOver: { icon: TriangleExclamation, tone: 'warning' },
}

// Действие под советом и в карточке долгов: ссылка в стиле кнопки, по левому краю текста.
const SECONDARY_ACTION_CLASS_NAME = classNames(buttonVariants({ size: 'lg', variant: 'tertiary' }), 'self-start')

// Шкала подушки безопасности: от 0 до 6 месяцев, отметка стоит на минимуме (MIN_FUND_MONTHS).
const FUND_SCALE_MONTHS = 6

export function HomePage() {
  const { t } = useTranslation()
  // Имя пользователя Telegram для приветствия.
  const firstName = getTelegramFirstName()
  // Час берётся один раз при открытии экрана: рендер должен оставаться чистым.
  const [greeting] = useState(() => greetingKey(new Date().getHours()))
  const fmt = useFormatters()
  const transactions = useTransactionStore((s) => s.transactions)
  const goals = useGoalStore((s) => s.goals)

  const monthKey = monthKeyOf(todayIso())
  const summary = useMemo(() => summarizeMonth(transactions, monthKey), [monthKey, transactions])
  const avgExpenses = useMemo(() => averageMonthlyExpenses(transactions, monthKey), [monthKey, transactions])

  const fundMonths = reserveFundMonths(goals, avgExpenses)

  // Расходы без записанного дохода — ещё не перерасход: первый расход не должен открывать приложение в красном.
  const hasIncome = summary.income > 0
  const isOverspent = hasIncome && summary.balance < 0
  const hasOnlyExpenses = !hasIncome && summary.expenses > 0

  const xp = useProgressStore((s) => s.xp)
  const level = getLevel(xp)

  const next = useNextLesson()

  const hasTransactions = transactions.length > 0
  const insights = buildInsights(summary, fundMonths, hasTransactions)

  // Подушка уже стала целью: совет ведёт пополнить её, а не создавать новую. Из нескольких — первую ненакопленную,
  // а если накоплены все, просто первую: запаса всё равно не хватает.
  const reserveGoals = goals.filter(isReserveGoal)
  const reserveGoal = reserveGoals.find((goal) => goalProgress(goal) < 1) ?? reserveGoals[0]

  const insightText = (insight: Insight): string => {
    if ('share' in insight) {
      return t(`home.insights.${insight.kind}`, {
        share: fmt.percent(insight.share),
        target: fmt.percent(RULE_50_30_20.wants),
      })
    }

    if ('amount' in insight) {
      return t('home.insights.savingsLow', {
        amount: fmt.money(insight.amount),
        target: fmt.percent(RULE_50_30_20.savings),
      })
    }

    const kind = insight.kind === 'lowFund' && reserveGoal ? 'lowFundGoal' : insight.kind

    return t(`home.insights.${kind}`)
  }

  const insightAction = (insight: Insight) => {
    if (insight.kind !== 'lowFund') {
      return null
    }

    return reserveGoal ? (
      <Link className={SECONDARY_ACTION_CLASS_NAME} params={{ goalId: reserveGoal.id }} to="/goals/$goalId">
        {t('goals.contribute')}
      </Link>
    ) : (
      <Link className={SECONDARY_ACTION_CLASS_NAME} search={{ icon: 'reserve' }} to="/goals/new">
        {t('goals.add')}
      </Link>
    )
  }

  const balanceId = useId()

  const debts = useDebtStore((s) => s.debts)
  const hasDebts = debts.length > 0
  const debtsCard = (
    <Card>
      <Card.Header>
        <CardHeading>{t('debts.title')}</CardHeading>
      </Card.Header>
      <Card.Content className="gap-3">
        {hasDebts ? (
          <>
            <DebtSummaryView summary={summarizeDebts(debts, summary.income, todayIso())} />
            <Link className={SECONDARY_ACTION_CLASS_NAME} to="/debts">
              {t('debts.toDebts')}
            </Link>
          </>
        ) : (
          <>
            <p className="text-muted">{t('debts.emptyText')}</p>
            <Link className={SECONDARY_ACTION_CLASS_NAME} to="/debts/new">
              {t('debts.add')}
            </Link>
          </>
        )}
      </Card.Content>
    </Card>
  )

  return (
    <div className="flex flex-col gap-3">
      <header className="flex items-center justify-between gap-3 px-1">
        <div className="flex min-w-0 items-center gap-3">
          <LogoMark className="size-12" />
          <div className="min-w-0">
            <p className="text-sm text-muted">
              {t(greeting)}
              {firstName ? ',' : ''}
            </p>
            {/* tabIndex: при смене экрана RootLayout переводит фокус на заголовок. */}
            <Typography.Heading className="truncate text-xl outline-none" level={1} tabIndex={-1}>
              {firstName ?? t('appName')}
            </Typography.Heading>
          </div>
        </div>
        {isSettingsButtonAvailable() ? null : (
          <Link
            aria-label={t('home.settingsAria')}
            className={buttonVariants({ isIconOnly: true, size: 'lg', variant: 'tertiary' })}
            to="/settings"
          >
            <Gear aria-hidden />
          </Link>
        )}
      </header>

      {/* Главное на экране: сколько осталось денег в этом месяце; стоит прямо на странице, не в карточке. */}
      <section aria-labelledby={balanceId} className="flex flex-col gap-4 px-1 pt-3 pb-2">
        <div className="flex flex-col gap-1.5">
          <Typography.Heading
            className="text-sm tracking-normal"
            color="muted"
            id={balanceId}
            level={2}
            weight="normal"
          >
            {t(balanceTitleKey(isOverspent, hasOnlyExpenses))}
          </Typography.Heading>
          <MoneyFigure className={isOverspent ? 'text-danger' : ''} value={Math.abs(summary.balance)} />
        </div>
        <dl className="figure-pair">
          <div>
            <dt className="text-muted">{t('home.income')}</dt>
            {/* Зелёный — только у записанного дохода: нулю нечем радовать. */}
            <dd className={classNames('font-semibold tabular-nums', hasIncome && 'text-success-soft-foreground')}>
              {fmt.money(summary.income)}
            </dd>
          </div>
          <div>
            <dt className="text-muted">{t('home.expenses')}</dt>
            <dd className="font-semibold tabular-nums">{fmt.money(summary.expenses)}</dd>
          </div>
        </dl>
        <Link className={buttonVariants({ fullWidth: true, size: 'lg' })} to="/transactions/new">
          <Plus aria-hidden />
          {t('home.addOperation')}
        </Link>
      </section>

      {/* Сводка долгов — сразу под балансом: платежи по долгам — обязательная часть расходов месяца. */}
      {hasDebts ? debtsCard : null}

      {/* При первом запуске виден один призыв (совет ниже), а не пустые графики. */}
      {hasTransactions ? (
        <>
          <Card>
            <Card.Header>
              <CardHeading>{t('budget.ruleTitle')}</CardHeading>
              <Card.Description>{fmt.month(monthKey)}</Card.Description>
            </Card.Header>
            <Card.Content>
              <BucketStrip summary={summary} />
            </Card.Content>
          </Card>

          <Card>
            <Card.Header>
              <CardHeading>{t('home.savingsTitle')}</CardHeading>
            </Card.Header>
            <Card.Content>
              <FundMeter months={fundMonths} />
            </Card.Content>
          </Card>
        </>
      ) : null}

      {insights.length > 0 ? (
        <Card>
          <Card.Header>
            <CardHeading>{t('home.insightsTitle')}</CardHeading>
          </Card.Header>
          <Card.Content>
            <ul className="flex flex-col gap-3" role="list">
              {insights.map((insight) => (
                <li className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3" key={insight.kind}>
                  <IconTile {...INSIGHT_MARK[insight.kind]} size="sm" />
                  {/* pt-1: первая строка встаёт по центру плитки. */}
                  <span className="flex flex-col gap-2 pt-1">
                    <span>{insightText(insight)}</span>
                    {insightAction(insight)}
                  </span>
                </li>
              ))}
            </ul>
          </Card.Content>
        </Card>
      ) : null}

      {/* Без долгов карточка — вход в них, а не главное: первым остаётся призыв записать операцию в подсказках. */}
      {hasDebts ? null : debtsCard}

      <Card>
        <Card.Header>
          <CardHeading>
            {t('home.level', { level: level.level, title: t(LEVEL_TITLE_KEYS[level.titleIndex]) })}
          </CardHeading>
          <Card.Description className="tabular-nums">
            {t('home.levelXp', { current: fmt.amount(level.current), needed: fmt.amount(level.needed) })}
          </Card.Description>
        </Card.Header>
        <ProgressBar aria-label={t('home.progressAria')} value={level.progress * 100}>
          <ProgressBar.Track>
            <ProgressBar.Fill />
          </ProgressBar.Track>
        </ProgressBar>
        {next ? (
          <Link
            className="-mx-2 grid grid-cols-[auto_1fr_auto] items-center gap-3 rounded-xl row-link p-2"
            params={{ lessonId: next.lesson.id }}
            to="/learn/$lessonId"
          >
            <IconTile icon={next.lesson.icon} size="lg" tone="accent" />
            <span className="flex min-w-0 flex-col">
              <span className="text-sm text-muted">{t('home.nextLesson', { minutes: next.lesson.minutes })}</span>
              <strong className="font-semibold">{next.lesson.title}</strong>
              {next.reason ? (
                <span className="text-sm text-muted">
                  {t(`home.lessonReasons.${next.reason}`, {
                    savings: fmt.percent(RULE_50_30_20.savings),
                    wants: fmt.percent(RULE_50_30_20.wants),
                  })}
                </span>
              ) : null}
            </span>
            <ChevronRight aria-hidden className="size-5 text-muted" />
          </Link>
        ) : (
          <p className="text-muted">{t('home.allLessonsDone')}</p>
        )}
      </Card>
    </div>
  )
}

function balanceTitleKey(isOverspent: boolean, hasOnlyExpenses: boolean) {
  if (isOverspent) {
    return 'home.overspent' as const
  }

  return hasOnlyExpenses ? ('home.spent' as const) : ('home.left' as const)
}

// Шкала подушки безопасности. months — null, пока месяцев не посчитать: тогда вместо числа прочерк,
// пустая шкала и просьба записать расходы.
function FundMeter({ months }: Readonly<{ months: null | number }>) {
  const { t } = useTranslation()
  const fmt = useFormatters()
  const text = months === null ? '—' : fmt.decimal(months)

  return (
    <div className="flex flex-col gap-1">
      <TargetMeter
        color={months !== null && months >= MIN_FUND_MONTHS ? 'success' : 'warning'}
        label={t('home.fund')}
        output={
          <>
            {text}
            <span className="text-muted"> / {t('home.fundTarget')}</span>
          </>
        }
        target={MIN_FUND_MONTHS / FUND_SCALE_MONTHS}
        value={(months ?? 0) / FUND_SCALE_MONTHS}
        valueLabel={months === null ? t('home.fundUnknownAria') : t('home.fundAria', { months: text })}
      />
      <Description>{t(months === null ? 'home.fundUnknown' : 'home.fundHint')}</Description>
    </div>
  )
}

function greetingKey(hour: number) {
  if (hour < 6) {
    return 'home.greeting.night' as const
  }

  if (hour < 12) {
    return 'home.greeting.morning' as const
  }

  if (hour < 18) {
    return 'home.greeting.day' as const
  }

  return 'home.greeting.evening' as const
}
