import { useMemo } from 'react'

import { Alert, Card } from '@heroui/react'
import { Trans, useTranslation } from 'react-i18next'

import { useFormatters } from '~/shared/config'
import { compoundGrowth, ruleOf72 } from '~/shared/lib/finance'
import { AmountField } from '~/shared/ui/amount-field'
import { GrowthChart } from '~/shared/ui/charts'
import { MoneyFigure } from '~/shared/ui/money-figure'
import { SliderField } from '~/shared/ui/slider-field'

import { useCalculatorStore } from '../model/store'

export function CompoundCalculator() {
  const { t } = useTranslation()
  const fmt = useFormatters()
  const amountLabel = (label: string): string => `${label}, ${t('common.currency')}`
  const years = (count: number): string => t('common.years', { count })
  const { initial, monthly, period, rate } = useCalculatorStore((s) => s.compound)
  const update = useCalculatorStore((s) => s.update)

  const points = useMemo(
    () => compoundGrowth({ annualRate: rate, initial, monthly, years: period }),
    [initial, monthly, rate, period],
  )
  const last = points.at(-1) ?? { balance: 0, contributed: 0 }
  const doubling = ruleOf72(rate)
  // При нулевой ставке деньги не удваиваются никогда: срок не называется.
  const doublingYears = Number.isFinite(doubling) ? years(Math.round(doubling)) : null

  return (
    <>
      <Card>
        <Card.Header>
          <Card.Description>{t('tools.after', { years: years(period) })}</Card.Description>
        </Card.Header>
        <Card.Content className="gap-4">
          <MoneyFigure durationMs={400} value={last.balance} />
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-muted">{t('tools.invested')}</dt>
              <dd className="font-semibold tabular-nums">{fmt.money(last.contributed)}</dd>
            </div>
            <div>
              <dt className="text-muted">{t('tools.interest')}</dt>
              <dd className="font-semibold text-success-soft-foreground tabular-nums">
                +{fmt.money(last.balance - last.contributed)}
              </dd>
            </div>
          </dl>
        </Card.Content>
      </Card>
      {/* Поля сразу под итогом: меняя их, видно, как меняется сумма; график — подробность ниже. */}
      <Card className="gap-5">
        <AmountField
          label={amountLabel(t('tools.initial'))}
          max={200_000_000}
          min={0}
          onChange={(value) => {
            update('compound', { initial: value })
          }}
          value={initial}
        />
        <AmountField
          label={amountLabel(t('tools.monthly'))}
          max={20_000_000}
          min={0}
          onChange={(value) => {
            update('compound', { monthly: value })
          }}
          value={monthly}
        />
        <SliderField
          format={fmt.rate}
          label={t('tools.rate')}
          max={30}
          min={0}
          onChange={(value) => {
            update('compound', { rate: value })
          }}
          step={0.5}
          value={rate}
        />
        <SliderField
          format={years}
          label={t('tools.term')}
          max={30}
          min={1}
          onChange={(value) => {
            update('compound', { period: value })
          }}
          step={1}
          value={period}
        />
      </Card>
      <Card>
        <GrowthChart formatAxis={fmt.compact} label={t('tools.chartAria')} points={points} />
        <div className="flex flex-wrap gap-3.5 text-sm text-muted">
          <span className="inline-flex items-center gap-1.5">
            <i aria-hidden className="size-2.5 rounded-xs bg-accent" /> {t('tools.ownLegend')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <i aria-hidden className="size-2.5 rounded-xs bg-success" /> {t('tools.interestLegend')}
          </span>
        </div>
      </Card>
      <Alert status="accent">
        <Alert.Indicator />
        <Alert.Content>
          <Alert.Title>
            <Trans
              components={{ b: <strong className="font-semibold tabular-nums" /> }}
              i18nKey={doublingYears ? 'tools.rule72' : 'tools.rule72Zero'}
              values={{ rate: fmt.rate(rate), years: doublingYears }}
            />
          </Alert.Title>
          <Alert.Description>{t('tools.depositHint')}</Alert.Description>
        </Alert.Content>
      </Alert>
    </>
  )
}
