import { useState } from 'react'

import { prefersReducedMotion } from '~/shared/lib/motion'

// Семантические цвета HeroUI: залп следует теме приложения, а в теме Telegram — цвету её кнопки (акцент).
const CONFETTI_COLORS = ['var(--accent)', 'var(--success)', 'var(--warning)', 'var(--danger)'] as const
const CONFETTI_COUNT = 36

// Лёгкий залп конфетти на CSS; не показывается, если пользователь просил меньше движения.
export function Confetti() {
  const [pieces] = useState(() =>
    Array.from({ length: CONFETTI_COUNT }, (_, i) => ({
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      delay: Math.random() * 300,
      id: i,
      left: Math.random() * 100,
      rotate: Math.random() * 360,
    })),
  )

  // Слой убирается, когда упали все частицы: иначе он оставался бы поверх экрана, пока тот открыт.
  const [fallenCount, setFallenCount] = useState(0)

  if (prefersReducedMotion() || fallenCount === CONFETTI_COUNT) {
    return null
  }

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
      onAnimationEnd={() => {
        setFallenCount((count) => count + 1)
      }}
    >
      {pieces.map((p) => (
        <i
          className="absolute -top-3 h-3.5 w-2 animate-confetti-fall rounded-xs"
          key={p.id}
          style={{
            animationDelay: `${String(p.delay)}ms`,
            background: p.color,
            left: `${String(p.left)}%`,
            rotate: `${String(p.rotate)}deg`,
          }}
        />
      ))}
    </div>
  )
}
