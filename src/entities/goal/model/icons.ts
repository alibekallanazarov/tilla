import { Car, Gift, GraduationCap, House, LifeRing, Plane, Smartphone, Sparkles } from '@gravity-ui/icons'

// Иконки целей из того же набора Gravity UI, что у категорий операций: эмодзи выглядят по-разному
// на Android, iOS и в Windows. Порядок — порядок выбора в форме, подушка безопасности первая.
export const GOAL_ICON_IDS = ['reserve', 'celebration', 'home', 'car', 'education', 'phone', 'travel', 'gift'] as const

export type GoalIconId = (typeof GOAL_ICON_IDS)[number]

export const GOAL_ICONS: Record<GoalIconId, typeof Car> = {
  car: Car,
  celebration: Sparkles,
  education: GraduationCap,
  gift: Gift,
  home: House,
  phone: Smartphone,
  reserve: LifeRing,
  travel: Plane,
}
