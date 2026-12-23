// Элемент с фокусом исчез без смены экрана (кнопка в тосте, предупреждении, итоге урока), и фокус упал на <body>
// (WCAG 2.4.3): он переходит на заголовок экрана. Уцелевший фокус не меняется. Проверка — после кадра: к нему новое
// состояние экрана отрисовано, а HeroUI успевает перенести фокус с уходящего тоста на соседний. Заголовок ищется
// сразу: через кадр на его месте может быть уже другой экран, а его фокусом управляет RootLayout.
export function focusScreenHeading(): void {
  const heading = document.querySelector('h1')

  requestAnimationFrame(() => {
    if (document.activeElement === document.body) {
      heading?.focus({ preventScroll: true })
    }
  })
}
