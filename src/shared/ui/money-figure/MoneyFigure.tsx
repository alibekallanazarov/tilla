import { useTranslation } from 'react-i18next'

import { useFormatters } from '~/shared/config'
import { classNames } from '~/shared/lib/class-names'
import { useAnimatedNumber } from '~/shared/ui/animated-number'

interface AnimatedFigureProps extends MoneyFigureProps {
  currency: string
  format: (value: number) => string
}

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
export function MoneyFigure({ className, durationMs, value }: Readonly<MoneyFigureProps>) {
  const fmt = useFormatters()
  const { t } = useTranslation()

  return (
    <AnimatedFigure
      className={className}
      currency={t('common.currency')}
      durationMs={durationMs}
      format={fmt.amount}
      value={value}
    />
  )
}

// Число меняется на каждом кадре анимации: перерисовывается только эта часть, хуки перевода остаются снаружи.
function AnimatedFigure({ className = '', currency, durationMs, format, value }: Readonly<AnimatedFigureProps>) {
  // Кегль выбирается по числу на экране, а не по новому значению: пока длинная сумма считает вниз к короткой,
  // крупным кеглем она ещё не помещается.
  const shown = useAnimatedNumber(value, durationMs)

  return (
    <p
      className={classNames(
        'flex flex-wrap items-baseline gap-x-2 font-display',
        shown >= LONG_VALUE ? 'text-2xl' : 'text-figure',
        'leading-none font-semibold tracking-tight',
        className,
      )}
    >
      <span className="tabular-nums">{format(shown)}</span>
      <span className="font-sans text-xl font-medium tracking-normal text-muted">{currency}</span>
    </p>
  )
}
