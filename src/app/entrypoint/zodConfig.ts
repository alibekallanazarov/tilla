import { z } from 'zod'

// Без JIT: Zod иначе проверяет, можно ли выполнить new Function, а CSP приложения
// (tooling/vite/content-security-policy.ts) это запрещает, и браузер сообщает о нарушении. Проверка идёт уже
// при создании схемы z.object, поэтому настройка выполняется раньше модулей со схемами: index.ts импортирует её
// первой, а в сборке она лежит в vendor-чанке рядом с Zod (codeSplitting в tooling/vite/build.ts).
// Опция для сред без eval: zod/v4/core/core.d.ts (jitless), README пакета zod.
z.config({ jitless: true })
