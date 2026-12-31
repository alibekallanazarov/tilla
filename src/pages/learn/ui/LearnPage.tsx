import { ChevronRight } from '@gravity-ui/icons'
import { Card, Chip, ProgressBar } from '@heroui/react'
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { useNextLesson } from '~/features/next-lesson'

import { useLessons } from '~/entities/lesson'
import { getLevel, isLessonPassed, LEVEL_TITLE_KEYS, useProgressStore } from '~/entities/progress'

import { useFormatters } from '~/shared/config'
import { IconTile, type Tone } from '~/shared/ui/icon-tile'
import { ScreenHeader } from '~/shared/ui/screen-header'

// Уроки собраны в одну секцию, как список настроек Telegram: каждая строка — ссылка на урок.
const LESSON_ROW_CLASS_NAME = 'grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3.5 px-4 py-3 row-link'

export function LearnPage() {
  const { t } = useTranslation()
  const fmt = useFormatters()
  const lessons = useLessons()
  const lessonScores = useProgressStore((s) => s.lessonScores)
  const xp = useProgressStore((s) => s.xp)
  const level = getLevel(xp)
  // Пройденным считается только зачётный результат, как и для награды XP; урок без попытки имеет счёт 0.
  const passedLessons = lessons.filter((l) => isLessonPassed(lessonScores[l.id] ?? 0, l.quiz.length))
  const nextLessonId = useNextLesson()?.lesson.id

  return (
    <div className="flex flex-col gap-3">
      <ScreenHeader hasBack={false} title={t('tabs.learn')} />
      <Card>
        <Card.Header>
          <Card.Description>
            {t('home.level', { level: level.level, title: t(LEVEL_TITLE_KEYS[level.titleIndex]) })}
          </Card.Description>
        </Card.Header>
        <p className="font-display text-figure leading-none font-semibold tracking-tight tabular-nums">
          {t('learn.xp', { xp: fmt.amount(xp) })}
        </p>
        <ProgressBar aria-label={t('learn.levelProgress')} value={level.progress * 100}>
          <ProgressBar.Track>
            <ProgressBar.Fill />
          </ProgressBar.Track>
        </ProgressBar>
        <Card.Description>
          {t('learn.completed', { count: lessons.length, done: passedLessons.length })}
        </Card.Description>
      </Card>

      <Card className="overflow-hidden p-0">
        <ul className="divide-y divide-separator" role="list">
          {lessons.map((lesson) => {
            const score = lessonScores[lesson.id]
            const isNext = lesson.id === nextLessonId
            const isPassed = passedLessons.includes(lesson)

            return (
              <li key={lesson.id}>
                <Link className={LESSON_ROW_CLASS_NAME} params={{ lessonId: lesson.id }} to="/learn/$lessonId">
                  <IconTile icon={lesson.icon} size="lg" tone={lessonTone(isPassed, isNext)} />
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <strong className="font-semibold">{lesson.title}</strong>
                    {/* Результат стоит под названием, а не сбоку: на экране 320px он сжимал название до трёх строк. */}
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
                      {t('learn.questions', { count: lesson.quiz.length, minutes: lesson.minutes })}
                      {/* Цвета плитки мало: следующий урок назван и словами (WCAG 1.4.1). */}
                      {isNext ? (
                        <Chip color="accent" variant="soft">
                          {t('learn.nextLesson')}
                        </Chip>
                      ) : null}
                      {/* Лучший результат теста словами, как на экране итога: «2/3» читается неоднозначно. */}
                      {score === undefined ? null : (
                        <Chip className="tabular-nums" color={isPassed ? 'success' : 'default'} variant="soft">
                          {t('learn.resultOf', { score, total: lesson.quiz.length })}
                        </Chip>
                      )}
                    </span>
                  </span>
                  <ChevronRight aria-hidden className="size-5 text-muted" />
                </Link>
              </li>
            )
          })}
        </ul>
      </Card>
    </div>
  )
}

// Пройденный урок зелёный, следующий — в акценте, остальные нейтральные.
function lessonTone(isPassed: boolean, isNext: boolean): Tone {
  if (isPassed) {
    return 'success'
  }

  return isNext ? 'accent' : 'default'
}
