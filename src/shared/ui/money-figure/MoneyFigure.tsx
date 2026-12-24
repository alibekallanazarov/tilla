import { useTranslation } from 'react-i18next'

import { useFormatters } from '~/shared/config'
import { classNames } from '~/shared/lib/class-names'
import { AnimatedNumber } from '~/shared/ui/animated-number'

interface MoneyFigureProps {
  // Красит сумму, например `text-danger` при перерасходе.
  className?: string
  durationMs?: number
  value: number
}

// С 11 цифр сумма крупным кеглем не помещается в карточке на экране 320px: она набирается мельче.
const LONG_VALUE = 1e10

// Фирменная цифра приложения: сумма крупно, акцидентным шрифтом, валюта мельче и приглушённым цветом.
// Скринридер читает её одной фразой ("1 250 000 soʻm").
export function MoneyFigure({ className = '', durationMs, value }: Readonly<MoneyFigureProps>) {
  const fmt = useFormatters()
  const { t } = useTranslation()

  return (
    <p
      className={classNames(
        'flex flex-wrap items-baseline gap-x-2 font-display',
        value >= LONG_VALUE ? 'text-2xl' : 'text-figure',
        'leading-none font-semibold tracking-tight',
        className,
      )}
    >
      <AnimatedNumber durationMs={durationMs} format={fmt.amount} value={value} />
      <span className="font-sans text-xl font-medium tracking-normal text-muted">{t('common.currency')}</span>
    </p>
  )
}
