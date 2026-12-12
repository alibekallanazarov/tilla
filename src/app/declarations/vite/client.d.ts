// Типы переменных окружения (https://vite.dev/guide/env-and-mode#intellisense-for-typescript).
// Файл без импортов: так он дополняет глобальные интерфейсы из vite/client, а не объявляет модуль.

// Своих переменных окружения (VITE_*) у приложения нет: оно работает без сервера. Обращение
// к необъявленным переменным запрещено: без этого import.meta.env.ЛЮБОЕ_ИМЯ имеет тип any.
interface ViteTypeOptions {
  strictImportMetaEnv: unknown
}
