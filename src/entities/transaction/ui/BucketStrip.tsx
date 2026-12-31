import { useTranslation } from 'react-i18next'

import { useFormatters } from '~/shared/config'
import { classNames } from '~/shared/lib/class-names'
import { RULE_50_30_20, type BudgetBucket } from '~/shared/lib/finance'
import { roundPercent } from '~/shared/lib/format'

import type { MonthSummary } from '../lib/stats'
import { BUCKET_TONE, TONE_BAR_CLASS } from '../lib/tone'

const BUCKETS: readonly BudgetBucket[] = ['needs', 'wants', 'savings']

// Где на линии дохода должны закончиться необходимое и желания: 50% и 50 + 30 = 80%.
const RULE_BOUNDARIES = [RULE_50_30_20.needs, RULE_50_30_20.needs + RULE_50_30_20.wants] as const

interface BucketStripProps {
  // Подсказки к корзинам и суммы под долями: на экране бюджета. На главной — только доли.
  isDetailed?: boolean
  summary: MonthSummary
}

// Строка списка: корзина правила (с долей-ориентиром) или остаток месяца (без неё).
interface Row {
  amount: number
  id: 'unallocated' | BudgetBucket
  isOver?: boolean
  // Класс цветной метки, тот же, что у сегмента линии.
  marker: string
  target?: number
}

// Доход за месяц одной линией, разделённой по правилу 50/30/20; границы правила отмечены рисками.
// Сбережения — только отложенное (вклады и пополнения целей). Неистраченный остаток ещё не отложен:
// это пустая часть линии и отдельная строка списка. Линия декоративная: те же числа для вспомогательных
// технологий есть в списке под ней. Корзина сверх своей доли помечена в списке, а на линии её сегмент
// заходит за риску.
export function BucketStrip({ isDetailed = false, summary }: Readonly<BucketStripProps>) {
  const { t } = useTranslation()
  const fmt = useFormatters()
  const { balance, buckets, income } = summary

  if (income <= 0) {
    return <p className="text-muted">{t('buckets.noIncome')}</p>
  }

  // Перерасход вытягивает линию за доход, поэтому масштаб берётся по большему из двух.
  const scale = Math.max(income, buckets.needs + buckets.wants + buckets.savings)
  // Сбережения сверх ориентира — не перерасход. Доля сравнивается такой, какой её видно: «50% / 50%» не превышение.
  const isOver = (bucket: BudgetBucket): boolean =>
    bucket !== 'savings' && roundPercent(buckets[bucket] / income) > RULE_50_30_20[bucket]

  const row = ({ amount, id, isOver = false, marker, target }: Row) => (
    // Внутри группы <dl> допустимы только dt и dd, поэтому цветная метка лежит в dt. Названию остаётся не меньше
    // трети строки: доля при доходе в 1 сум длиннее суммы из 12 цифр и переносится сама (wrap-anywhere).
    <div className="grid grid-cols-[minmax(33%,1fr)_auto] items-baseline gap-x-3" key={id}>
      <dt className="flex items-baseline gap-3">
        <span aria-hidden className={classNames('size-2.5 shrink-0 rounded-xs', marker)} />
        {/* Рядом с суммой из 12 цифр на экране 320px названию остаётся треть строки: слово переносится. */}
        <span className="flex min-w-0 flex-col wrap-break-word hyphens-auto">
          {t(`buckets.${id}.title`)}
          {isDetailed ? <span className="text-sm text-muted">{t(`buckets.${id}.hint`)}</span> : null}
        </span>
      </dt>
      <dd className="flex flex-col text-end wrap-anywhere tabular-nums">
        <span>
          <span className={classNames('font-semibold', isOver && 'text-danger')}>{fmt.percent(amount / income)}</span>
          {target === undefined ? null : <span className="text-muted"> / {fmt.percent(target)}</span>}
        </span>
        {isDetailed ? <span className="text-sm text-muted">{fmt.money(amount)}</span> : null}
      </dd>
    </div>
  )

  return (
    <div className="flex flex-col gap-4">
      <div aria-hidden className="relative">
        <div className="flex h-3 overflow-hidden rounded-full bg-default">
          {BUCKETS.filter((bucket) => buckets[bucket] > 0).map((bucket) => (
            <span
              className={TONE_BAR_CLASS[BUCKET_TONE[bucket]]}
              key={bucket}
              style={{ width: `${String((buckets[bucket] / scale) * 100)}%` }}
            />
          ))}
        </div>
        {RULE_BOUNDARIES.map((boundary) => (
          <span
            className="absolute -inset-y-1 w-0.5 rounded-full bg-foreground"
            key={boundary}
            style={{ insetInlineStart: `${String(((boundary * income) / scale) * 100)}%` }}
          />
        ))}
      </div>
      <dl className="flex flex-col gap-3">
        {BUCKETS.map((bucket) =>
          row({
            amount: buckets[bucket],
            id: bucket,
            isOver: isOver(bucket),
            marker: TONE_BAR_CLASS[BUCKET_TONE[bucket]],
            target: RULE_50_30_20[bucket],
          }),
        )}
        {/* Метка остатка — пустой квадрат, как пустая часть линии. */}
        {balance > 0 ? row({ amount: balance, id: 'unallocated', marker: 'border border-muted' }) : null}
      </dl>
    </div>
  )
}
