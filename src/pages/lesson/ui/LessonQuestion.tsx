import { useEffect, useRef } from 'react'

import { CircleCheck, CircleXmark } from '@gravity-ui/icons'
import { Alert, Button, ProgressBar, Typography } from '@heroui/react'
import { useTranslation } from 'react-i18next'

import type { Lesson } from '~/entities/lesson'

import { classNames } from '~/shared/lib/class-names'

// Варианты после ответа: opacity-100 снимает затухание HeroUI для disabled с верного варианта и с ошибочного выбора.
const OPTION_STATE_CLASS = {
  correct: 'bg-success-soft text-success-soft-foreground opacity-100',
  wrong: 'bg-danger-soft text-danger-soft-foreground opacity-100',
} as const

interface LessonQuestionProps {
  onAnswer: (index: number) => void
  question: Lesson['quiz'][number]
  questionIndex: number
  // Индекс выбранного варианта; null, пока ответа нет.
  selected: null | number
  total: number
}

type OptionState = 'correct' | 'wrong' | null

// Один вопрос теста: варианты ответа и пояснение после выбора.
// Родитель задаёт key по номеру вопроса, поэтому каждый вопрос монтируется заново.
export function LessonQuestion({ onAnswer, question, questionIndex, selected, total }: Readonly<LessonQuestionProps>) {
  const { t } = useTranslation()
  const isAnswered = selected !== null
  const isCorrectAnswer = selected === question.correctIndex

  // Вопрос появляется после «Пройти тест» или «Следующий вопрос». Вне Telegram эта кнопка при этом исчезает,
  // и фокус упал бы на <body> (WCAG 2.4.3), поэтому он переходит на текст вопроса. preventScroll:
  // прокрутку к началу экрана при старте теста делает LessonQuiz.
  const headingRef = useRef<HTMLElement>(null)
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true })
  }, [])

  // После ответа варианты становятся disabled, нажатый тоже: без этого фокус упал бы на <body> (WCAG 2.4.3).
  // Он переходит на пояснение: оно идёт следующим по порядку чтения. Скринридер читает его при переходе фокуса,
  // поэтому у пояснения role="status", а не role="alert": иначе оно прозвучало бы дважды (AGENTS.md).
  const feedbackRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (selected !== null) {
      feedbackRef.current?.focus()
    }
  }, [selected])

  // После ответа верный вариант зелёный, ошибочный выбор красный (оба с иконкой, не только цветом,
  // и названы скрытым текстом для скринридеров), остальные затухают, как disabled в HeroUI.
  const optionState = (index: number): OptionState => {
    if (!isAnswered) {
      return null
    }

    if (index === question.correctIndex) {
      return 'correct'
    }

    return index === selected ? 'wrong' : null
  }

  return (
    <section className="flex flex-col gap-4 motion-safe:animate-screen-in">
      <ProgressBar aria-label={t('learn.quizProgress')} value={((questionIndex + (isAnswered ? 1 : 0)) / total) * 100}>
        <ProgressBar.Track>
          <ProgressBar.Fill />
        </ProgressBar.Track>
      </ProgressBar>
      <Typography.Heading
        className="text-xl leading-snug tracking-normal outline-none"
        level={2}
        ref={headingRef}
        tabIndex={-1}
      >
        {question.question}
      </Typography.Heading>
      <div className="grid gap-2.5">
        {question.options.map((option, index) => {
          const state = optionState(index)

          return (
            <Button
              className={classNames(
                // Радиус плиток, а не пилюля: варианты бывают в две строки.
                'h-auto min-h-14 justify-between rounded-2xl py-3 text-start whitespace-normal',
                state && OPTION_STATE_CLASS[state],
              )}
              fullWidth
              isDisabled={isAnswered}
              key={option}
              onPress={() => {
                onAnswer(index)
              }}
              size="lg"
              variant="tertiary"
            >
              {option}
              {state ? <span className="sr-only">{t(`learn.option.${state}`)}</span> : null}
              {state === 'correct' ? <CircleCheck aria-hidden className="shrink-0" /> : null}
              {state === 'wrong' ? <CircleXmark aria-hidden className="shrink-0" /> : null}
            </Button>
          )
        })}
      </div>
      {isAnswered ? (
        <Alert
          className="outline-none"
          ref={feedbackRef}
          role="status"
          status={isCorrectAnswer ? 'success' : 'danger'}
          tabIndex={-1}
        >
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Description className="text-foreground">
              {/* Пояснение написано про верный ответ, поэтому после ошибки он назван перед ним. */}
              {isCorrectAnswer
                ? t('learn.correct')
                : t('learn.wrong', { answer: question.options[question.correctIndex] ?? '' })}
              {question.explanation}
            </Alert.Description>
          </Alert.Content>
        </Alert>
      ) : null}
    </section>
  )
}
