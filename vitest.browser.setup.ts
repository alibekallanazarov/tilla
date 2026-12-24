import { afterEach, beforeAll } from 'vitest'
import { configure } from 'vitest-browser-react/pure'

// Стили приложения: компоненты отрисовываются как в приложении. Это только CSS, поэтому импорт статический.
import './src/app/styles'

// Компоненты рендерятся в StrictMode, как в приложении: React дважды вызывает эффекты и находит
// побочные эффекты без очистки (https://vitest.dev/api/browser/react).
configure({ reactStrictMode: true })

// Тесты идут на русском; узбекские строки проверяет сравнение словарей
// (src/shared/config/i18n/resources/resources.test.ts).
// Импорт динамический и в beforeAll: setup-файл выполняется раньше файла теста, и статический импорт загрузил бы
// модули приложения до того, как vi.mock из теста подменит их зависимости (например, @tma.js/sdk-react).
beforeAll(async () => {
  const { initI18n } = await import('./src/shared/config')

  initI18n('ru')
})

// Сторы сохраняют данные в localStorage, а SDK Telegram — параметры запуска в sessionStorage: они очищаются, чтобы
// данные одного теста не попадали в следующий, в том числе в другом файле (хранилища у файлов одной вкладки общие).
afterEach(() => {
  localStorage.clear()
  sessionStorage.clear()
})
