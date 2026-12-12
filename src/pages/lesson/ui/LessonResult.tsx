import { useEffect, useRef } from 'react'

import { Book, CircleCheck } from '@gravity-ui/icons'
import { Card, Chip, Typography } from '@heroui/react'
import { useTranslation } from 'react-i18next'

import { isLessonPassed } from '~/entities/progress'

import { Confetti } from '~/shared/ui/confetti'
import { IconTile, type Tone } from '~/shared/ui/icon-tile'
import { LogoMark } from '~/shared/ui/logo'

interface LessonResultProps {
  correctCount: number
  // XP за это прохождение; 0, если награда уже получена или тест не пройден.
  earnedXp: number
  total: number
}

// Итог теста: счёт, оценка и полученный XP.
export function LessonResult({ correctCount, earnedXp, total }: Readonly<LessonResultProps>) {
  const { t } = useTranslation()
  const isPerfect = correctCount === total
  const isPassed = isLessonPassed(correctCount, total)

  // Итог заменяет последний вопрос: фокус переходит на счёт, чтобы скринридер его прочитал (WCAG 4.1.3),
  // как на вопрос и на пояснение в LessonQuestion.
  const headingRef = useRef<HTMLElement>(null)
  useEffect(() => {
    headingRef.current?.focus()
  }, [])

  return (
    <Card className="items-center gap-3 px-5 py-8 text-center">
      {isPerfect ? <Confetti /> : null}
      {/* Награда за все верные ответы — золотая монета знака: «тилла» и значит «золото». */}
      {isPerfect ? <LogoMark className="size-16" /> : <IconTile {...resultMark(isPassed)} size="xl" />}
      <Typography.Heading align="center" className="text-2xl outline-none" level={2} ref={headingRef} tabIndex={-1}>
        {t('learn.resultOf', { score: correctCount, total })}
      </Typography.Heading>
      <p className="text-muted">{t(resultTextKey(isPerfect, isPassed))}</p>
      {earnedXp > 0 ? (
        <Chip color="accent" size="lg" variant="primary">
          {t('learn.xpEarned', { xp: earnedXp })}
        </Chip>
      ) : null}
    </Card>
  )
}

// Знак итога без всех верных ответов: галочка за зачёт, книга — когда урок не засчитан и его стоит перечитать.
function resultMark(isPassed: boolean): { icon: typeof Book; tone: Tone } {
  return isPassed ? { icon: CircleCheck, tone: 'success' } : { icon: Book, tone: 'default' }
}

function resultTextKey(isPerfect: boolean, isPassed: boolean) {
  if (isPerfect) {
    return 'learn.perfect' as const
  }

  return isPassed ? ('learn.good' as const) : ('learn.retry' as const)
}
