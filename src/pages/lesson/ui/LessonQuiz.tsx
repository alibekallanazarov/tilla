import { useState } from 'react'

import { Button } from '@heroui/react'
import { useTranslation } from 'react-i18next'

import { useLessons, type Lesson } from '~/entities/lesson'
import { isLessonPassed, useProgressStore } from '~/entities/progress'

import { prefersReducedMotion } from '~/shared/lib/motion'
import { haptic, useMainButton } from '~/shared/lib/telegram'
import { IconTile } from '~/shared/ui/icon-tile'
import { PrimaryAction, ScreenHeader } from '~/shared/ui/screen-header'

import { LessonQuestion } from './LessonQuestion'
import { LessonReading } from './LessonReading'
import { LessonResult } from './LessonResult'

interface LessonQuizProps {
  lesson: Lesson
  // Возврат к списку уроков.
  onDone: () => void
  onOpenLesson: (lessonId: string) => void
}

type Phase = 'quiz' | 'read' | 'result'

// Главная кнопка стоит на одном месте на всех шагах: второе касание двойного нажатия «Показать результат» или
// «Перечитать урок» пришло бы уже на кнопку нового шага и пропустило бы итог или текст урока.
const STEP_PAUSE_MS = 400

// Ход урока: чтение → тест → итог с XP и следующим шагом.
export function LessonQuiz({ lesson, onDone, onOpenLesson }: Readonly<LessonQuizProps>) {
  const { t } = useTranslation()
  // Шаг и время его показа: главное действие текста урока и итога ждёт STEP_PAUSE_MS.
  const [step, setStep] = useState<{ phase: Phase; shownAt: number }>({
    phase: 'read',
    shownAt: Number.NEGATIVE_INFINITY,
  })
  const { phase, shownAt } = step
  const showPhase = (next: Phase): void => {
    setStep({ phase: next, shownAt: Date.now() })
  }

  const [questionIndex, setQuestionIndex] = useState(0)
  const [selected, setSelected] = useState<null | number>(null)
  const [correctCount, setCorrectCount] = useState(0)
  const [earnedXp, setEarnedXp] = useState(0)

  const total = lesson.quiz.length
  const question = lesson.quiz[questionIndex]
  const isAnswered = selected !== null
  const isLastQuestion = questionIndex === total - 1

  // Следующий — первый другой урок без зачётного результата, как на главной и на экране уроков.
  const lessons = useLessons()
  const lessonScores = useProgressStore((s) => s.lessonScores)
  const nextLesson = lessons.find((l) => l.id !== lesson.id && !isLessonPassed(lessonScores[l.id] ?? 0, l.quiz.length))
  const isPassed = isLessonPassed(correctCount, total)

  const scrollToTop = (): void => {
    window.scrollTo({ behavior: prefersReducedMotion() ? 'instant' : 'smooth', top: 0 })
  }

  const startQuiz = (): void => {
    showPhase('quiz')
    scrollToTop()
  }

  // Без зачёта итог советует перечитать урок: кнопка открывает его текст заново.
  const restart = (): void => {
    showPhase('read')
    setQuestionIndex(0)
    setSelected(null)
    setCorrectCount(0)
    setEarnedXp(0)
    scrollToTop()
  }

  // Главное действие итога — следующий шаг обучения; к списку уроков ведёт второстепенная кнопка.
  // Когда следующего шага нет, главное действие само ведёт к урокам, и второстепенной кнопки нет.
  const resultAction = (): { onPress: () => void; text: string } => {
    if (!isPassed) {
      return { onPress: restart, text: t('learn.reread') }
    }

    return nextLesson
      ? {
          onPress: () => {
            onOpenLesson(nextLesson.id)
          },
          text: t('learn.nextLesson'),
        }
      : { onPress: onDone, text: t('learn.toLessons') }
  }

  const result = resultAction()

  // Главная кнопка одна на все шаги; в тесте её нет, пока не выбран ответ.
  const nextText = isLastQuestion ? t('learn.showResult') : t('learn.next')
  const mainButtonTexts: Record<Phase, null | string> = {
    quiz: isAnswered ? nextText : null,
    read: t('learn.startQuiz'),
    result: result.text,
  }
  const mainButtonText = mainButtonTexts[phase]

  const completeLesson = useProgressStore((s) => s.completeLesson)

  // Кнопка Main Telegram вызывает обработчик вне событий React: второе касание до перерисовки придёт с тем же
  // вопросом. Поэтому шаг повторяется без последствий: номер следующего вопроса задан значением, а не
  // прибавлением, а повторный completeLesson (он вернёт 0 XP) не заменяет награду нулём.
  const goNext = (): void => {
    if (!isAnswered) {
      return
    }

    if (isLastQuestion) {
      const xp = completeLesson(lesson.id, correctCount, total)
      setEarnedXp((earned) => Math.max(earned, xp))
      haptic.notify(correctCount === total ? 'success' : 'warning')
      showPhase('result')

      return
    }

    setQuestionIndex(questionIndex + 1)
    setSelected(null)
  }

  const mainHandlers: Record<Phase, () => void> = { quiz: goNext, read: startQuiz, result: result.onPress }
  // На вопросах пауза не нужна: кнопки «Следующий вопрос» нет, пока не выбран ответ.
  const handleMain = (): void => {
    if (phase !== 'quiz' && Date.now() - shownAt < STEP_PAUSE_MS) {
      return
    }

    mainHandlers[phase]()
  }

  const isNative = useMainButton(
    mainButtonText ? { hasShineEffect: phase === 'result', text: mainButtonText } : null,
    handleMain,
  )

  if (!question) {
    return null
  }

  const handleAnswer = (index: number): void => {
    if (isAnswered) {
      return
    }

    setSelected(index)

    const isCorrect = index === question.correctIndex

    if (isCorrect) {
      setCorrectCount((c) => c + 1)
    }

    haptic.notify(isCorrect ? 'success' : 'error')
  }

  return (
    <div className="flex flex-col gap-3">
      <ScreenHeader
        leading={<IconTile icon={lesson.icon} tone="accent" />}
        subtitle={phase === 'quiz' ? t('learn.question', { index: questionIndex + 1, total }) : undefined}
        title={lesson.title}
      />

      {phase === 'read' ? <LessonReading lesson={lesson} /> : null}

      {phase === 'quiz' ? (
        <LessonQuestion
          key={questionIndex}
          onAnswer={handleAnswer}
          question={question}
          questionIndex={questionIndex}
          selected={selected}
          total={total}
        />
      ) : null}

      {phase === 'result' ? <LessonResult correctCount={correctCount} earnedXp={earnedXp} total={total} /> : null}

      {mainButtonText ? <PrimaryAction isNative={isNative} onPress={handleMain} text={mainButtonText} /> : null}

      {phase === 'result' && (!isPassed || nextLesson) ? (
        <Button fullWidth onPress={onDone} size="lg" variant="tertiary">
          {t('learn.toLessons')}
        </Button>
      ) : null}
    </div>
  )
}
