// Учитывает настройку ОС и низкий класс производительности Android-устройств в Telegram.
// `data-reduce-motion` на <html> — переключатель HeroUI: с ним его компоненты убирают переходы.
export function prefersReducedMotion(): boolean {
  return (
    document.documentElement.dataset.reduceMotion === 'true' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}
