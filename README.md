# Tilla

Tilla (Тилла) — Telegram Mini App по финансовой грамотности для Узбекистана на React и TypeScript. Архитектура — [Feature-Sliced Design](https://feature-sliced.design/).

Приложение — [t.me/TillaAppBot/app](https://t.me/TillaAppBot/app), в браузере — [tilla-alibekallanazarov.vercel.app](https://tilla-alibekallanazarov.vercel.app).

Проект собран 6 декабря 2026 года: зависимости, настройки и подходы соответствуют официальной документации и лучшим практикам на эту дату. Конфигурация и структура повторяют [шаблон](https://github.com/alibekallanazarov/template); отличия перечислены в разделе «Отличия от шаблона».

Приложение работает без бэкенда, внешних API и аналитики: данные пользователя хранятся только на его устройстве.

- **Функции:** бюджет по правилу 50/30/20, цели накоплений (пополнение цели записывается в расходы месяца как сбережения), учёт долгов (кредиты, рассрочки, микрозаймы, личные долги: остаток по оставшимся платежам, платежи в месяц и их доля дохода по сравнению с нормой Центрального банка; подсказка, какой долг гасить первым и сколько примерно это сэкономит), калькуляторы (вклад, кредит с проверкой долговой нагрузки вместе с записанными долгами по норме Центрального банка, рассрочка с наценкой в виде годовой ставки и той же проверкой нагрузки, инфляция; кнопка «Добавить в долги» переносит расчёт кредита или рассрочки в форму нового долга), 7 уроков с тестами и XP.
- **Локализация:** oʻzbekcha (латиница) и русский; валюта — сум; нормы и ставки Узбекистана (cbu.uz, lex.uz, stat.uz).

## Стек

- **Сборка:** TypeScript, Vite
- **UI:** HeroUI v3 (React Aria), React, Tailwind CSS
- **Telegram:** `@tma.js/sdk-react` (кнопки Back, Main и Settings, тема, DeviceStorage)
- **Маршрутизация:** TanStack Router (файловые маршруты, история в памяти)
- **Состояние:** Zustand с `persist`; данные проверяются Zod при загрузке
- **Формы:** React Hook Form, Zod
- **i18n и даты:** date-fns, i18next, react-i18next
- **Тесты:** axe-core и Playwright (e2e и доступность), Vitest (unit в Node.js и browser-тесты в Chromium)
- **Качество кода:** commitlint, ESLint, husky, lint-staged, Prettier, Steiger (проверка FSD)
- **CI/CD:** GitHub Actions, Vercel

## Требования

- Node.js 26.14.0 (версия в `.nvmrc`)
- pnpm 12; точную версию pnpm берёт из поля `packageManager` в `package.json`

## Быстрый старт

```sh
pnpm install
pnpm run dev  # http://localhost:3000
```

В браузере приложение показывает свои кнопки вместо нативных кнопок Telegram и хранит данные в `localStorage`. Переменных окружения у приложения нет.

## Скрипты

Скрипты запускаются через `pnpm run`: встроенная команда pnpm с тем же именем перекрыла бы сокращение `pnpm <скрипт>`.

| Команда                      | Что делает                                                                             |
| ---------------------------- | -------------------------------------------------------------------------------------- |
| `pnpm install`               | Установка зависимостей                                                                 |
| `pnpm run browsers:install`  | Установка Chromium для browser- и e2e-тестов (`pnpm run check` выполняет её сам)       |
| `pnpm run arch:check`        | Проверка архитектуры FSD (Steiger)                                                     |
| `pnpm run build`             | Проверка типов и сборка в `dist`                                                       |
| `pnpm run check`             | Все проверки по очереди: ESLint, Prettier, типы, архитектура, соглашения, тесты, e2e   |
| `pnpm run check:fix`         | Автоисправление ESLint и форматирование Prettier                                       |
| `pnpm run conventions:check` | Проверка соглашений, которых не проверяют ESLint и Prettier (`tooling/conventions.ts`) |
| `pnpm run dev`               | Dev-сервер на порту 3000                                                               |
| `pnpm run format`            | Форматирование Prettier                                                                |
| `pnpm run format:check`      | Проверка форматирования Prettier                                                       |
| `pnpm run lint`              | Проверка ESLint                                                                        |
| `pnpm run lint:fix`          | Автоисправление ESLint                                                                 |
| `pnpm run preview`           | Просмотр собранного приложения на порту 3000                                           |
| `pnpm run routes:generate`   | Генерация дерева маршрутов (входит в `pnpm run types:check`)                           |
| `pnpm run test`              | Тесты Vitest однократно                                                                |
| `pnpm run test:coverage`     | Тесты Vitest с отчётом покрытия в `coverage`                                           |
| `pnpm run test:e2e`          | E2E-тесты Playwright и проверка доступности (сами собирают приложение)                 |
| `pnpm run test:watch`        | Тесты Vitest в режиме наблюдения                                                       |
| `pnpm run types:check`       | Генерация дерева маршрутов и проверка типов                                            |

## Структура

```text
docs/        аватар и обложка бота для BotFather (см. «CI и публикация»)
e2e/         Playwright: сценарии и доступность
src/
  app/       инициализация приложения: точка входа (Telegram → сторы → i18n), провайдеры, роутер, маршруты, макеты, стили
  pages/     экраны; формы и сценарии, которые нужны одному экрану, лежат в нём
  widgets/   панель вкладок
  entities/  debt, goal, lesson, progress, transaction: модели, сторы, бизнес-логика
  shared/    переиспользуемый код без бизнес-логики: конфигурация (i18n, тема), утилиты, UI
```

Слой `features` добавляется по мере необходимости: пока сценарий нужен одному экрану, он живёт в странице. Импорты из других слоёв — через алиас `~/`.

`eslint.config.js` и `vite.config.ts` собираются из модулей в `tooling/eslint/` и `tooling/vite/`; `tooling/conventions.ts` проверяет соглашения, которых не проверяют ESLint и Prettier.

## Тесты

- `*.test.ts(x)` выполняются в Node.js без DOM.
- `*.browser.test.ts(x)` выполняются в настоящем Chromium (Vitest Browser Mode).
- `e2e/*.spec.ts` — Playwright по production-сборке: основные сценарии и WCAG 2.2 AA (axe) на основных экранах в светлой и тёмной теме; тест падает при ошибке в консоли.
- SDK Telegram подменяется только в тестах Vitest. Изменения, связанные с Telegram (кнопки, тема, хранилище), проверяйте в настоящем клиенте.

## UI и тема

- **HeroUI v3** без провайдера. Стили подключены в `src/app/styles/index.css`: `tailwindcss`, затем выборочный импорт `@heroui/styles` (только используемые компоненты; это вдвое уменьшает CSS): сначала общие компоненты, как в самом пакете, затем остальные. Для нового компонента HeroUI добавьте строку `@import` в этом файле.
- **Тема:** палитра собрана в конструкторе тем HeroUI (heroui.com/en/themes): жёлтый акцент, нейтральные цвета в его тоне. Цвета палитры не меняются. В Telegram по умолчанию тоже палитра приложения; если в настройках выбрана тема Telegram (`data-telegram` на `<html>`), нейтральные цвета, акцент и логотип берутся из `--tg-theme-*`, статусные цвета остаются от палитры приложения. Светлая или тёмная тема задаётся атрибутом `data-theme` на `<html>`: в Telegram по теме клиента, в браузере по настройке ОС.
- **Анимации:** HeroUI учитывает `data-reduce-motion="true"` и `prefers-reduced-motion`; атрибут ставится на слабых Android-устройствах.
- **Локаль React Aria:** `I18nProvider` получает язык интерфейса. Значения слайдеров (`aria-valuetext`) `SliderField` берёт из строк приложения, например «24 месяца»: в данных `Intl` нет узбекских названий единиц.

## Безопасность

- **CSP:** в production-сборку добавляется `<meta http-equiv="Content-Security-Policy">` (`connect-src 'self'`, `object-src 'none'`, `script-src 'self'`). `frame-ancestors` не задаётся намеренно: в `<meta>` директива не действует, а в HTTP-заголовке она ограничила бы встраивание списком адресов клиентов Telegram, которого Telegram не публикует; ошибка в этом списке сломала бы запуск в Telegram Web. `style-src 'unsafe-inline'` нужен атрибутам `style`: через них React Aria позиционирует бегунки слайдеров и всплывающие элементы, а Telegram задаёт свои стили. Zod работает без JIT (`z.config({ jitless: true })` в `src/app/entrypoint/zodConfig.ts`): иначе он пробует `new Function`, и браузер сообщает о нарушении политики. E2E проверяют, что нарушений нет.
- **Referrer:** `<meta name="referrer" content="no-referrer">` в `index.html`, а ссылки на источники открываются с `noreferrer`: сайты источников не узнают адрес приложения.
- **XSS:** нет `dangerouslySetInnerHTML` и `innerHTML`; разметка в переводах рендерится через `<Trans>`.
- **CSRF:** не применимо, сервера и cookie нет.
- **Telegram:** `initData` не используется для доверенных действий (без сервера его не проверить); имя и язык пользователя берутся только для отображения.
- **Данные:** всё хранится локально. Перед загрузкой из хранилища данные проверяются схемами Zod, битые записи отбрасываются по одной. Чтение и запись DeviceStorage ограничены 3 секундами. Если хранилище не прочиталось, приложение показывает предупреждение и до следующего запуска или сброса всех данных не пишет данные, которые не удалось прочитать, чтобы не затереть сохранённое. Если данные не записались, приложение тоже предупреждает и предлагает записать их ещё раз.

## Доступность (WCAG 2.2 AA)

- axe и Playwright проверяют экраны из списка `SCREENS` (`e2e/a11y.spec.ts`) в светлой и тёмной теме: все маршруты приложения, форму с ошибками, вкладки калькуляторов, вопрос урока с пояснением и результат урока.
- Навигация сделана ссылками (`aria-current`), у полей есть подписи, ошибки валидации выводятся текстом и связаны с полем (`aria-describedby`, `aria-invalid`), экран ошибки и предупреждение о сбое хранилища озвучиваются (`role="alert"`), масштабирование страницы разрешено.
- Компоненты HeroUI построены на React Aria: клавиатура, фокус и ARIA-роли (одиночный выбор — `radiogroup`, калькуляторы — `tablist`). При отправке формы фокус переходит к первому неверному полю.
- Учитывается `prefers-reduced-motion`; на слабых Android-устройствах анимации отключаются (по рекомендации Telegram).
- Контраст текста axe-тесты не проверяют (`color-contrast` отключено): вторичный, красный и акцентный текст палитры HeroUI ниже 4,5:1.

## Отличия от шаблона

- **Нет axios, MSW, TanStack Query (и его скилла `router-query`) и переменных окружения:** у приложения нет сервера и сетевых запросов. Когда появится API, они подключаются как в шаблоне. Поэтому `vite.config.ts` экспортирует объект, а не функцию с `loadEnv`, нет `ImportMetaEnv` в `src/app/declarations/vite/client.d.ts` и `VITE_API_URL` в заданиях `build` и `test` в `ci.yml`, нет `vitest.unit.setup.ts` (в шаблоне он запускает MSW в unit-тестах) и его строки в `include` файла `tsconfig.app.json`. Без TanStack Query нет `@tanstack/eslint-plugin-query` в ESLint, контекста роутера (`createRootRouteWithContext`), теста повтора запроса в `ErrorPage.browser.test.tsx`, `QueryClientProvider` в `Providers`, `ReactQueryDevtools` в `RootLayout`, `src/app/declarations/@tanstack/react-query.d.ts` и `src/shared/api` с `queryClient`. По той же причине нет каталога `src/mocks` и всего, что к нему относится: группы `~/mocks` в `importOrder` Prettier, исключения `src/mocks/**` из покрытия, в ESLint — `settings.vitest.vitestImports`, `src/mocks/test-extend.ts` в `no-empty-pattern` и запрета импортировать `test` в browser-тестах не из `~/mocks/test-extend`, в `AGENTS.md` — упоминания `src/mocks` среди слоёв, правила импорта `test` и раздела «Запросы к API (MSW 3)». Пункт `AGENTS.md` о переменных окружения говорит, что их нет, и как добавить первую: `.env.example` создаётся вместе с ней.
- **Нет заготовки авторизации** (группы маршрутов `_authenticated` и `_unauthenticated`, их макеты и страницы, виджет `authenticated-sidebar`): без сервера нет учётных записей.
- **`shared/lib` разделён на слайсы** (`class-names`, `date`, `finance` и др.) с публичным API в `index.ts`, а не лежит одним сегментом, как в шаблоне: утилит много, и у каждой группы свои зависимости (SDK Telegram импортирует только `telegram`); поэтому в `AGENTS.md` пути к `classNames` и его тесту ведут в слайс `class-names`. Есть и сегмент `shared/ui` (общие компоненты), его называет «Структура». `shared/config` — один сегмент с подкаталогами `i18n` и `theme` и общим `index.ts` вместо `constants.ts` шаблона: переменных окружения нет, а у языка и темы свои сторы.
- **`classNames` знает утилиту `text-figure`:** `twMerge` создаётся через `extendTailwindMerge`, а не импортируется готовым, как в шаблоне. Иначе tailwind-merge принял бы размер шрифта `text-figure` за цвет текста и выбросил бы его рядом с `text-success` (тест `keeps the figure size next to a text color`).
- **Зависимости приложения** (i18n, SDK Telegram, сторы, формы и др., см. «Стек») добавлены к зависимостям шаблона.
- **Точная версия Node.js** (`26.14.0` в `.nvmrc` и `devEngines.runtime`), а не мажорная `26`: версии зафиксированы на дату сборки проекта, а по диапазону `^26.0.0` CI ставил бы последний выпуск 26.x. Точную версию закрепляет и ui-kit (`.node-version`).
- **История роутера в памяти:** у мини-приложения нет адресной строки, а Telegram передаёт параметры запуска в hash.
- **`defaultPendingComponent` в роутере:** экраны загружаются отдельными чанками, и если чанк грузится медленно, вместо пустого экрана показывается индикатор загрузки (`RoutePending`, пояснение — в `src/app/router/router.ts`).
- **Предзагрузка экранов** (`defaultPreload` в `src/app/router/router.ts`, `RootLayout`, `TabBar`): чанк экрана загружается до нажатия, иначе до его загрузки оставался бы прежний экран. Правило для переходов не по `Link` — в `AGENTS.md` («Маршруты»).
- **Без `defaultViewTransition`:** появление вложенного экрана анимирует `RootLayout` (вкладки переключаются без анимации), и анимация учитывает `data-reduce-motion` (пояснение — в `src/app/router/router.ts`).
- **Страница ошибки без текста ошибки** и в режиме разработки, а не с `<pre>`, как в шаблоне: ошибку, пойманную границей ошибок роутера, React сам выводит в консоль (`onCaughtError` в `createRoot` по умолчанию), а экран собран из общего `EmptyState`. Тесты страниц ошибки и 404 ищут заголовок с `level: 1`: заголовок экрана — `h1`, на него `RootLayout` переводит фокус при смене экрана.
- **Запуск в `src/app/entrypoint/main.tsx`** не сводится к `createRoot().render()`, как в шаблоне. Перед рендером запускается SDK Telegram, восстанавливаются сторы и загружается чанк первого экрана. После первой отрисовки (`OnRendered`) вызывается `ready()`, иначе Telegram скрыл бы заглушку загрузки раньше, чем появится экран. Если запуск не удался или React убрал экран из-за непойманной ошибки (`onUncaughtError`), вместо экрана показывается текст ошибки на двух языках. Это проверяют browser-тесты `main*.browser.test.ts` рядом с файлом. Точка входа `index.ts` импортирует `./zodConfig` раньше `./main`, чтобы настройка Zod выполнялась до создания схем (поэтому `AGENTS.md`, «Различия с ui-kit», называет оба импорта).
- **E2E-тесты axe и Playwright** дополняют тесты Vitest: проверяют production-сборку и доступность основных экранов. Поэтому в таблице скриптов тесты Vitest названы явно, а Chromium устанавливается и для e2e; «Структура» называет каталог `e2e`, а «Тесты» — файлы `e2e/*.spec.ts`. По той же причине `.gitignore` исключает `playwright-report` и `test-results`, `.vscode/extensions.json` рекомендует расширение Playwright, ESLint (`tooling/eslint/tests.js`) требует импортировать `expect` и `test` в e2e из `e2e/fixtures.ts` (его фикстура валит тест при ошибках страницы), `lint-staged.config.js` поясняет, почему e2e не запускаются в pre-commit, а `tsconfig.node.json` проверяет и `e2e`, и `playwright.config.ts` (комментарии его настроек и ссылки на него в `tsconfig.json` называют Playwright рядом с Vite). В `AGENTS.md` e2e названы и в «Различиях с ui-kit»: среди проверок экранов и в составе `pnpm run check`.
- **Один CI:** GitHub Actions с публикацией на Vercel (задание `deploy`, ручной запуск `workflow_dispatch`); GitLab CI нет, поэтому нет и того, что относится к нему: `.pnpm-store` в `.gitignore`, упоминаний GitLab в `AGENTS.md` («Общее»: пункты о CI, вместе с правилом о теге образа Playwright, и о Node.js; «Различия с ui-kit»: пункты о `.nvmrc`, CI и покрытии) и в комментариях `ci.yml` (шапка, задания `commitlint` и `test`), исключения `.gitlab-ci.yml` в ESLint. Идущий запуск в `main` не отменяется новым коммитом (`cancel-in-progress`), чтобы публикация не прерывалась; из ожидающих запусков остаётся последний. Задание `deploy` публикует артефакт `dist` задания `build`, без повторной сборки. Секреты Vercel лежат в окружении `production`, доступном только ветке `main`, а не в секретах репозитория, как в ui-kit: их не получит задание из другой ветки.
- **`index.html` для мини-приложения:** в порядке файла: `lang="uz-Latn"`, `viewport-fit=cover` (экран под вырезами, отступы — из безопасной области Telegram), `color-scheme: light dark` (системные элементы следуют теме), `<meta name="referrer" content="no-referrer">` (см. «Безопасность»), favicon, заголовок `<title>` и описание приложения, фон и цвет текста темы HeroUI на `<body>`.
- **Чанки:** нет общей группы `common`: она загружала бы поля, списки и слайдеры HeroUI при запуске. `zodConfig.ts` входит в группу `vendor`, чтобы настройка Zod выполнялась раньше его кода (пояснение — в `tooling/vite/build.ts`).
- **HeroUI v3 вместо `tw-animate-css`:** интерфейс собран из компонентов HeroUI, их анимации не используют `tw-animate-css`. Стили HeroUI импортируются после Tailwind (порядок важен, см. «UI и тема»). Для агентов добавлены скиллы HeroUI и MCP-сервер (см. `AGENTS.md`, «UI: HeroUI v3»): каталоги скиллов исключены из ESLint (`globalIgnores`), Prettier (`.prettierignore`, кроме собственного `checklist`) и сканирования классов Tailwind (`@source not` в `src/app/styles/index.css`), а `args` серверов в `.mcp.json` не сортируются (`jsonc/sort-array-values`). Сам `.mcp.json` в `AGENTS.md` («Комментарии») назван среди файлов, формат которых не допускает комментариев: его поясняет раздел «UI: HeroUI v3». `no-restricted-syntax` в ESLint требует компоненты `Description`, `FieldError` и `Label` вместо их классов.
- **Сборка и CSP** (`tooling/vite/build.ts`, `tooling/vite/content-security-policy.ts`): `assetsInlineLimit: 0` (политика не пускает шрифты из `data:`), порог `chunkSizeWarningLimit` 600 кБ под общий vendor-чанк, `<meta>` с CSP. Поэтому `AGENTS.md` («Общее») называет плагин Content Security Policy среди модулей `tooling/vite/`.
- **TanStack Router в ESLint** проверяется пресетом `flat/react-recommended-type-checked`, а не `flat/recommended`: пресет появился в `@tanstack/eslint-plugin-router` 1.163, а версии шаблона зафиксированы раньше. Пресет подключён в блоке `**/*.{ts,tsx}`, а не на верхнем уровне: правилам с учётом типов нужен парсер TypeScript с информацией о типах.
- **Setup browser-тестов** (`vitest.browser.setup.ts`): импортирует `src/app/styles`, иначе компоненты HeroUI отрисовались бы без CSS, и проверки видимости и размеров (например, высоты тоста) шли бы не по тому, что видит пользователь; запускает i18n на русском, языке тестов; очищает `localStorage` после каждого теста, потому что сторы сохраняют туда данные.
- **Уточнения в AGENTS.md («Тесты»),** которых нет в шаблоне: DOM нужен и тесту, который использует только `localStorage`; SDK Telegram подменяется целиком, по образцу `src/shared/lib/telegram/telegram.browser.test.tsx`; вариант `RadioGroup` нажимается по тексту, потому что скрытый `input` перекрыт подписью; тесты идут на русском, `localStorage` очищается после каждого теста (см. setup browser-тестов выше), а сторы сбрасываются в `beforeEach`; локаторы нормализуют пробелы, поэтому текст с неразрывными пробелами (суммы) сверяется по `textContent`. Из граничных случаев убраны «неуспешные запросы», а среди внешних границ, которые можно мокать, сеть через MSW заменена SDK Telegram: сетевых запросов нет. По той же причине пример browser-теста — тест формы приложения (`GoalForm`), а не обработчик MSW, как в шаблоне.
- **Правила приложения в AGENTS.md:** вводный абзац о проекте и разделы «Маршруты», «UI: HeroUI v3» (его скиллы и MCP-сервер — в пункте о HeroUI выше), «Тема», «Данные», «Тексты» и «E2E» (в порядке файла) описывают решения приложения, которых нет в шаблоне; в общих пунктах вместо «шаблона» — «проект», а пункт о заранее сделанных настройках говорит о том, что может понадобиться приложению, а не каждому проекту на основе шаблона.
- **`optimizeDeps.include` browser-тестов** дополнен пакетами, которые импортируют тесты приложения: `@heroui/react`, `@tanstack/react-router-devtools`, `react-dom/client` (так предписывает AGENTS.md, «Browser-тесты»).
- **Чек-лист `checklist`** дополнен пунктами приложения: новый экран в `SCREENS` и проверка в настоящем клиенте Telegram (пункт о проверке интерфейса), сверка узбекских строк с русскими; в пунктах о согласовании назван один CI и раздел «Отличия от шаблона», а среди файлов без автоматической проверки — `.mcp.json`.
- **Вступление README** называет ссылки на приложение в Telegram и в браузере, шаблон, на котором собран проект, работу без бэкенда, функции и локализацию приложения.
- **Разделы README** «UI и тема», «Безопасность», «Доступность (WCAG 2.2 AA)» и «Поддержка» описывают приложение, а в «Быстром старте», «Структуре» и «Тестах» описаны работа в браузере, слои приложения и проверка изменений, связанных с Telegram, в настоящем клиенте; «CI» называется «CI и публикация» из-за публикации на Vercel. Раздела «Переменные окружения» нет: у приложения их нет. Поэтому и пункт о `README.md` в `AGENTS.md` («Различия с ui-kit») называет разделы приложения и то, что скиллы и MCP-сервер описаны только в «Отличиях от шаблона». Каталог `docs/telegram` хранит аватар и обложку бота для BotFather.

## Коммиты

Сообщения коммитов — по [Conventional Commits](https://www.conventionalcommits.org/): `type(scope): subject`. Перед коммитом husky и lint-staged проверяют изменения, commitlint проверяет сообщение.

## CI и публикация

Конвейер GitHub Actions описан в `.github/workflows/ci.yml`: сборка, проверка сообщений коммитов, e2e, линтинг и тесты Vitest. Версии GitHub Actions раз в неделю обновляет Dependabot (`.github/dependabot.yml`).

При пуше в `main` или ручном запуске из `main` после всех проверок, включая сообщения коммитов, задание `deploy` публикует сборку на Vercel: берёт артефакт `dist` задания `build`, раскладывает его по [Build Output API](https://vercel.com/docs/build-output-api) и выполняет `vercel deploy --prebuilt --prod` закреплённой версией Vercel CLI, как в ui-kit (`pnpm dlx` ставит CLI без lockfile, поэтому версии его зависимостей не закреплены). Секреты Vercel доступны только окружению `production`, а оно — только ветке `main`. Vercel ничего не собирает сам, поэтому версии Node.js и pnpm на Vercel не важны. Rewrites для SPA не нужны: история роутера в памяти, адрес страницы не меняется. Файлы `assets/` (с хешем в имени) отдаются с `Cache-Control: public, max-age=31536000, immutable` (маршрут в `config.json`), поэтому при повторном запуске браузер не перепроверяет их на сервере; `favicon.svg` и `index.html` — с заголовком Vercel по умолчанию, и новая сборка видна сразу.

1. Создайте репозиторий на GitHub и пустой проект Vercel (_Add New → Project → Create an empty project_); production-домен — `tilla-alibekallanazarov.vercel.app`. Проект не подключайте к репозиторию через Git-интеграцию, иначе Vercel будет публиковать каждый push сам, в обход проверок.
2. Создайте токен Vercel (_Account Settings → Tokens_) с доступом только к этому проекту. В репозитории создайте окружение `production` (_Settings → Environments_) с правилом _Deployment branches and tags → Selected branches and tags_: `main` и задайте в секретах окружения `VERCEL_ORG_ID` (Team ID), `VERCEL_PROJECT_ID` (Project ID) и `VERCEL_TOKEN`. При утечке отзовите токен, создайте новый с той же областью и замените секрет.
3. В [@BotFather](https://t.me/BotFather) выполните `/newbot`, затем `/newapp`: название `Tilla`, описание — текст из `<meta name="description">` в `index.html`, фото `docs/telegram/cover.png` (640×360), адрес страницы. Получите ссылку вида `t.me/<bot>/<app>`.
4. Оформите бота: `/setabouttext` — короткий текст (до 120 символов): «Byudjet tuzing, jamgʻaring va pulni boshqarishni oʻrganing.» и «Ведите бюджет, копите и учитесь обращаться с деньгами.» на двух строках, `/setdescription` — тот же текст, что у Mini App, `/setuserpic` — `docs/telegram/avatar.png`.
5. В `/mybots` → Bot Settings: Allow Groups — выключите: приложение личное; Configure Mini App — адрес страницы (основное Mini App: кнопка запуска в профиле бота); Menu Button — адрес страницы и текст `Ochish · Открыть`.

Токен бота приложению не нужен. На `/start` бот не отвечает: сервера нет, приложение открывают кнопкой меню или ссылкой.

## Поддержка

- Ставки и нормы меняются: сверяйте `src/pages/tools/model/defaults.ts`, правила досрочного погашения в `src/pages/debts/lib/payoff.ts` и тексты уроков (`src/entities/lesson/content`) с cbu.uz, lex.uz, stat.uz.
- Дайте вычитать узбекские тексты носителю языка.

## Лицензия

[MIT](LICENSE)
