import { z } from 'zod'

import { GOAL_ICON_IDS } from '~/entities/goal'

import { MONTH_KEY_PATTERN, monthKeyOf, todayIso } from '~/shared/lib/date'
import { amountSchema, optionalAmountSchema } from '~/shared/lib/validation'

export const TITLE_MAX_LENGTH = 40

const AMOUNT_FIELDS: readonly PropertyKey[] = ['saved', 'target']

// Схема формы цели. Сохранённый срок подходит, даже если наступил: чтобы сменить название или иконку цели, новый срок
// не нужен.
export const goalFormSchema = (savedDeadline?: string) =>
  z
    .object({
      deadline: z
        .string()
        .regex(MONTH_KEY_PATTERN, { error: 'validation.deadlineMissing' })
        .refine((month) => month === savedDeadline || month > monthKeyOf(todayIso()), { error: 'validation.deadline' }),
      // Новая цель открывается без иконки: подушкой безопасности цель становится только явным выбором.
      icon: z
        .enum(GOAL_ICON_IDS)
        .optional()
        .pipe(z.enum(GOAL_ICON_IDS, { error: 'validation.iconMissing' })),
      saved: optionalAmountSchema,
      target: amountSchema,
      title: z.string().trim().min(1, { error: 'validation.titleMissing' }).max(TITLE_MAX_LENGTH),
    })
    // Накопления новой цели меньше её суммы: иначе цель создалась бы выполненной, а подсказка просила бы
    // откладывать 0 в месяц. У сохранённой цели поле пустое (0), её накопления меняются пополнением.
    .refine(({ saved, target }) => saved < target, {
      error: 'validation.savedBelowTarget',
      path: ['saved'],
      // Суммы сравниваются, как только обе введены верно, даже если не выбрана иконка: по умолчанию Zod пропускает
      // проверку объекта, если в нём уже есть прерывающая ошибка (например, иконки нет в наборе). Ошибка самой суммы
      // или всего значения (путь пуст) проверку отменяет: сравнивать нечего.
      when: ({ issues }) =>
        issues.every(({ path: [field] = [] }) => field !== undefined && !AMOUNT_FIELDS.includes(field)),
    })

export type GoalFormInput = z.input<ReturnType<typeof goalFormSchema>>
export type GoalFormOutput = z.output<ReturnType<typeof goalFormSchema>>
