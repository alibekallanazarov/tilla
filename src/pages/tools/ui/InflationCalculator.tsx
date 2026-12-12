import { Alert, Card } from '@heroui/react'
import { Trans, useTranslation } from 'react-i18next'

import { useFormatters } from '~/shared/config'
import { realValue } from '~/shared/lib/finance'
import { AmountField } from '~/shared/ui/amount-field'
import { Ring } from '~/shared/ui/charts'
import { SliderField } from '~/shared/ui/slider-field'

import { useCalculatorStore } from '../model/store'

export function InflationCalculator() {
  const { t } = useTranslation()
  const fmt = useFormatters()
  const amountLabel = (label: string): string => `${label}, ${t('common.currency')}`
  const years = (count: number): string => t('common.years', { count })
  const { amount, inflation, period } = useCalculatorStore((s) => s.inflation)
  const update = useCalculatorStore((s) => s.update)

  const real = realValue(amount, inflation, period)
  const kept = amount > 0 ? real / amount : 0

  return (
    <>
      <Card className="items-center text-center">
        <Ring color="warning" label={t('tools.keptAria')} sizeClassName="size-44" value={kept}>
          <strong className="font-display text-3xl font-semibold tracking-tight tabular-nums">
            {fmt.percent(kept)}
          </strong>
          <span className="text-sm text-muted">{t('tools.keptCaption')}</span>
        </Ring>
        <p>
          <Trans
            components={{ b: <strong className="font-semibold tabular-nums" /> }}
            i18nKey="tools.worth"
            values={{ amount: fmt.money(amount), real: fmt.money(real), years: years(period) }}
          />
        </p>
      </Card>
      <Card className="gap-5">
        <AmountField
          label={amountLabel(t('tools.todayAmount'))}
          max={500_000_000}
          min={1_000_000}
          onChange={(value) => {
            update('inflation', { amount: value })
          }}
          value={amount}
        />
        <SliderField
          format={fmt.rate}
          label={t('tools.inflationRate')}
          max={25}
          min={1}
          onChange={(value) => {
            update('inflation', { inflation: value })
          }}
          step={0.5}
          value={inflation}
        />
        <SliderField
          format={years}
          label={t('tools.term')}
          max={30}
          min={1}
          onChange={(value) => {
            update('inflation', { period: value })
          }}
          step={1}
          value={period}
        />
      </Card>
      <Alert status="warning">
        <Alert.Indicator />
        <Alert.Content>
          <Alert.Description>{t('tools.inflationTip')}</Alert.Description>
        </Alert.Content>
      </Alert>
    </>
  )
}
