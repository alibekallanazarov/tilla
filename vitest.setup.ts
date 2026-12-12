import { afterEach, vi } from 'vitest'

// vi.setSystemTime и vi.useFakeTimers действуют до вызова vi.useRealTimers, а опции конфига для их сброса нет
// (https://vitest.dev/guide/mocking): настоящие таймеры и дата возвращаются после каждого теста.
afterEach(() => {
  vi.useRealTimers()
})
