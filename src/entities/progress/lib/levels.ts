export interface LevelInfo {
  // XP, набранные внутри текущего уровня.
  current: number
  level: number
  // Сколько XP нужно, чтобы закончить текущий уровень.
  needed: number
  progress: number
  // Индекс в переведённых названиях уровней; выше последнего названия не поднимается.
  titleIndex: LevelTitleIndex
}

const TITLE_INDEXES = [0, 1, 2, 3, 4, 5] as const
export type LevelTitleIndex = (typeof TITLE_INDEXES)[number]
const XP_PER_LEVEL_STEP = 100

// Ключи названий уровней в словаре по titleIndex: шаблонная строка с числом не даёт типобезопасный ключ i18n.
export const LEVEL_TITLE_KEYS = ['levels.0', 'levels.1', 'levels.2', 'levels.3', 'levels.4', 'levels.5'] as const

// На уровень N нужно N*100 XP: 100, 200, 300…
export function getLevel(xp: number): LevelInfo {
  let level = 1
  let remaining = Math.max(0, xp)
  while (remaining >= level * XP_PER_LEVEL_STEP) {
    remaining -= level * XP_PER_LEVEL_STEP
    level++
  }

  const needed = level * XP_PER_LEVEL_STEP

  return {
    current: remaining,
    level,
    needed,
    progress: remaining / needed,
    titleIndex: TITLE_INDEXES[Math.min(level, TITLE_INDEXES.length) - 1] ?? 0,
  }
}
