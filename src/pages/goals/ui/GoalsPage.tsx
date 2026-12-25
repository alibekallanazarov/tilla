import { ChevronRight, Plus, Target } from '@gravity-ui/icons'
import { buttonVariants, Card } from '@heroui/react'
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { GOAL_ICONS, goalProgress, monthlyNeeded, useGoalStore } from '~/entities/goal'

import { useFormatters } from '~/shared/config'
import { classNames } from '~/shared/lib/class-names'
import { Ring } from '~/shared/ui/charts'
import { EmptyState } from '~/shared/ui/empty-state'
import { ScreenHeader } from '~/shared/ui/screen-header'

// Цели собраны в одну секцию, как список настроек Telegram: каждая строка — ссылка на цель.
const GOAL_ROW_CLASS_NAME = 'grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3.5 px-4 py-3 row-link'

export function GoalsPage() {
  const { t } = useTranslation()
  const fmt = useFormatters()
  const goals = useGoalStore((s) => s.goals)
  // В строке списка суммы сокращены одинаково (кроме случая isExact ниже); точные суммы — на экране цели.
  const money = (amount: number): string => `${fmt.compact(amount)}\u00a0${t('common.currency')}`
  // Сумму, которую ещё нужно отложить, сокращение округляет вверх: она не должна выглядеть меньше настоящей.
  const neededMoney = (amount: number): string => `${fmt.compactUp(amount)}\u00a0${t('common.currency')}`

  return (
    <div className="flex flex-col gap-3">
      <ScreenHeader hasBack={false} title={t('goals.title')} />
      <Link className={buttonVariants({ fullWidth: true, size: 'lg' })} to="/goals/new">
        <Plus aria-hidden />
        {t('goals.add')}
      </Link>

      {goals.length === 0 ? (
        <EmptyState
          // Текст советует начать с подушки безопасности: ссылка открывает форму с её иконкой и названием.
          // Второстепенная: главное действие экрана — кнопка создания цели выше.
          action={
            <Link
              className={buttonVariants({ size: 'lg', variant: 'tertiary' })}
              search={{ icon: 'reserve' }}
              to="/goals/new"
            >
              {t('goals.addReserve')}
            </Link>
          }
          icon={Target}
          text={t('goals.emptyText')}
          title={t('goals.emptyTitle')}
        />
      ) : (
        <Card className="overflow-hidden p-0">
          <ul className="divide-y divide-separator" role="list">
            {goals.map((goal) => {
              const progress = goalProgress(goal)
              const { months, perMonth } = monthlyNeeded(goal)
              const isDone = progress >= 1
              // Сокращение округляет: 9 960 000 из 10 млн выглядели бы как «10 млн из 10 млн» у недостигнутой
              // цели. Тогда накопленное и цель в строке показаны точно.
              const isExact = !isDone && fmt.compact(goal.saved) === fmt.compact(goal.target)
              const GoalIcon = GOAL_ICONS[goal.icon]
              const paceText =
                months === 0
                  ? t('goals.due', { amount: neededMoney(goal.target - goal.saved) })
                  : t('goals.perMonth', { amount: neededMoney(perMonth), months: fmt.duration(months) })

              return (
                <li key={goal.id}>
                  <Link className={GOAL_ROW_CLASS_NAME} params={{ goalId: goal.id }} to="/goals/$goalId">
                    <Ring
                      color={isDone ? 'success' : 'accent'}
                      label={t('goals.progressAria', { share: fmt.percent(progress) })}
                      sizeClassName="size-14"
                      value={progress}
                    >
                      <GoalIcon aria-hidden className="size-6" />
                    </Ring>
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <strong className="line-clamp-2 font-semibold wrap-break-word">{goal.title}</strong>
                      <span className="tabular-nums">
                        {isExact ? fmt.amount(goal.saved) : fmt.compact(goal.saved)}{' '}
                        {/* Точная цель с «из» и валютой шире строки на 320px уже от миллиарда: ей разрешён перенос,
                            и перед валютой обычный пробел, иначе сумма с валютой не делится и выходит за строку. */}
                        <span className={classNames('text-muted', !isExact && 'whitespace-nowrap')}>
                          {t('goals.of', {
                            target: isExact ? `${fmt.amount(goal.target)} ${t('common.currency')}` : money(goal.target),
                          })}
                        </span>
                      </span>
                      <span className="text-sm text-muted">{isDone ? t('goals.done') : paceText}</span>
                    </span>
                    <ChevronRight aria-hidden className="size-5 text-muted" />
                  </Link>
                </li>
              )
            })}
          </ul>
        </Card>
      )}
    </div>
  )
}
