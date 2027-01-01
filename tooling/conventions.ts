import { execSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'

// Дополнение: соглашения, которых не проверяют ESLint, Prettier и tsc (AGENTS.md, «Готовность»). Запуск — pnpm run
// conventions:check (входит в pnpm run check); Node.js выполняет файл без сборки. Находка — строка
// «[проверка] файл:строка: сообщение», при находках код выхода 1.

interface PackageJson {
  devDependencies: Record<string, string>
  devEngines: { runtime: { version: string } }
  scripts: Record<string, string>
}

// Собственные скиллы проекта; остальные скопированы из зависимостей и сверяются только между каталогами.
const OWN_SKILLS = new Set(['checklist'])
// Каталоги скиллов разных агентов: .agents (открытый формат) и .claude (Claude Code).
const SKILL_DIRS = ['.agents/skills', '.claude/skills']
const HEROUI_COMPONENTS = 'node_modules/@heroui/react/dist/components'
const HEROUI_STYLES = 'node_modules/@heroui/styles/dist/components'
const STYLES = 'src/app/styles/index.css'
const TAILWIND_THEME = 'node_modules/tailwindcss/theme.css'
// Компоненты HeroUI без своего CSS в STYLES: варианты RadioGroup оформлены как ToggleButton (причина — там же).
const UNSTYLED_COMPONENTS = new Set(['radio', 'radio-group'])

const read = (file: string): string => readFileSync(file, 'utf8')
const readJson = (file: string): unknown => JSON.parse(read(file))
const version = (file: string): string => (readJson(file) as { version: string }).version
const split = (text: string): string[] => text.replace(/\n$/, '').split('\n')
const lines = (file: string): string[] => split(read(file))
// Скрипты, которые называет строка: pnpm run <скрипт>.
const scriptsIn = (line: string): string[] => [...line.matchAll(/pnpm run ([\w:-]+)/g)].map(([, script = '']) => script)
// Стили и код приложения, в которых ищутся CSS и классы Tailwind.
const isSource = (name: string): boolean => /^src\/.*\.(css|tsx?)$/.test(name)
// Исходник без комментариев: правило ищется в коде, а комментарий, который его называет, находкой не
// считается. Комментарий заменяется пробелами с теми же переносами строк: номера строк сохраняются. В коде
// комментарий начинается с начала строки, после пробела или «{» (JSX): «//» в адресе и «/*» в пути ('../*.md')
// ими не считаются.
const codeOf = (file: string): string => {
  const blank = (comment: string): string => comment.replaceAll(/[^\n]/g, ' ')
  const code = read(file)

  return file.endsWith('.css')
    ? code.replaceAll(/(?<=^|\s)\/\*[^]*?\*\//gm, blank)
    : code.replaceAll(/(?<=^|[\s{])(?:\/\*[^]*?\*\/|\/\/.*$)/gm, blank)
}
const codeLines = (file: string): string[] => split(codeOf(file))
const major = (value: string | undefined): string | undefined => value?.match(/\d+/)?.[0]

// Пути из вывода команды git. git ищется в PATH, как в хуках и скриптах проекта.
const git = (args: string): string[] =>
  execSync(`git ${args} -z`, { encoding: 'utf8' })
    .split('\0')
    .filter((file) => file !== '')
// Отслеживаемые и новые файлы без игнорируемых; удалённый, но ещё не убранный из индекса файл пропускается.
const files = git('ls-files --cached --others --exclude-standard').filter((file) => existsSync(file))
const pkg = readJson('package.json') as PackageJson

const findings: string[] = []
const report = (check: string, at: string, message: string): void => {
  findings.push(`[${check}] ${at}: ${message}`)
}
const compare = (at: string, what: string, actual: string | undefined, expected: string | undefined): void => {
  if (actual !== expected) {
    report('versions', at, `${what}: ${actual ?? 'нет'}, ожидается ${expected ?? 'нет'}`)
  }
}

// Скилл, которому принадлежит файл (каталог внутри .agents/skills или .claude/skills), или undefined: например, для
// .gitignore самого каталога скиллов.
const skillOf = (file: string): string | undefined => {
  const dir = SKILL_DIRS.find((name) => file.startsWith(`${name}/`))
  const [skill, ...rest] = dir === undefined ? [] : file.slice(dir.length + 1).split('/')
  return rest.length > 0 ? skill : undefined
}
const ownDocs = files.filter((file) => {
  const skill = skillOf(file)
  return file.endsWith('.md') && (skill === undefined || OWN_SKILLS.has(skill))
})

// Размер инструкций агента: AGENTS.md и CLAUDE.md — до 200 строк и 40 000 символов, SKILL.md — до 500 строк
// (документация Claude Code: memory, skills). Длинные инструкции занимают контекст, и агент хуже их соблюдает; предел
// в символах нужен, потому что в одной строке бывает целый абзац. Имя сверяется без каталога: правила каталога
// (e2e/AGENTS.md) — те же инструкции.
const MAIN_INSTRUCTIONS = new Set(['AGENTS.md', 'CLAUDE.md'])
const isMainInstruction = (file: string): boolean => MAIN_INSTRUCTIONS.has(file.slice(file.lastIndexOf('/') + 1))
const MAX_CHARS = 40_000
const limitOf = (file: string): number | undefined => {
  if (file.endsWith('SKILL.md')) {
    return 500
  }
  return isMainInstruction(file) ? 200 : undefined
}
const checkInstructionSize = (): void => {
  for (const file of ownDocs) {
    const limit = limitOf(file)
    const count = lines(file).length
    if (limit !== undefined && count > limit) {
      report('size', file, `${String(count)} строк, предел ${String(limit)}`)
    }
    const chars = read(file).length
    if (isMainInstruction(file) && chars > MAX_CHARS) {
      report('size', file, `${String(chars)} символов, предел ${String(MAX_CHARS)}`)
    }
  }
}

// Ссылки в документации: путь в обратных кавычках, который начинается с отслеживаемого элемента корня (AGENTS.md,
// src/, tooling/…), с каталога в src/ (entities/, pages/…) или с алиаса ~/, существует, а pnpm run называет скрипт
// из package.json.
// Шаблоны и заполнители (<имя>, *, …, {}) не проверяются, как и разделы о файлах другого проекта, которых здесь нет
// намеренно.
const FOREIGN_SECTIONS = new Set(['## Отличия от шаблона'])
// Пути вместе с каталогами, в которых они лежат.
const withParents = (paths: string[]): Set<string> =>
  new Set(paths.flatMap((file) => file.split('/').map((_, index, parts) => parts.slice(0, index + 1).join('/'))))
// Файлы и каталоги из списка выше: файл, который git игнорирует (локальный или созданный установкой), ссылкой не
// считается, иначе проверка зависела бы от машины. Новый файл, ещё не добавленный в git, считается: без коммита его
// не будет в CI, и там проверка упадёт. Модуль назван и без расширения, как в импорте.
const tracked = withParents([...files, ...files.map((file) => file.replace(/\.tsx?$/, ''))])
// Удалённые файлы и каталоги: по ним находится ссылка на удалённый элемент корня, ведь начинается она уже не с
// отслеживаемого. Имя, которого в проекте не было (файл другого инструмента), ссылкой не считается. В CI история
// бывает неполной, тогда такую ссылку находит только локальный запуск.
const removed = withParents([
  ...git('ls-files --deleted'),
  ...git('diff --cached --diff-filter=D --name-only --no-renames'),
  // --all: без него git log в репозитории без коммитов завершается ошибкой.
  ...git('log --all --diff-filter=D --format= --name-only --no-renames'),
])
const isIn = (paths: Set<string>, target: string): boolean => paths.has(target) || paths.has(`src/${target}`)
const checkLine = (at: string, line: string): void => {
  // Команда из нескольких слов проверяется по словам: путь бывает и её аргументом.
  const words = [...line.matchAll(/`([^`]+)`/g)].flatMap(([, code = '']) => code.split(/\s+/))
  for (const word of words) {
    const target = word.replace(/\/$/, '').replace(/^~\//, 'src/')
    const [root = ''] = target.split('/')
    const isLink = isIn(tracked, root) || isIn(removed, target)
    if (!/[<>*…{}$]/.test(target) && isLink && !isIn(tracked, target)) {
      report('links', at, `нет файла или каталога ${target}`)
    }
  }

  for (const script of scriptsIn(line)) {
    if (!(script in pkg.scripts)) {
      report('links', at, `нет скрипта ${script} в package.json`)
    }
  }
}
const checkDocLinks = (): void => {
  for (const file of ownDocs) {
    let foreign = false
    for (const [index, line] of lines(file).entries()) {
      foreign = line.startsWith('## ') ? FOREIGN_SECTIONS.has(line) : foreign
      if (!foreign) {
        checkLine(`${file}:${String(index + 1)}`, line)
      }
    }
  }
}

// Действия GitHub закреплены в lock-файле (AGENTS.md, «Общее»): запись каждого действия есть и в списке своего
// workflow, и в dependencies. Отступы и кавычки в файле задаёт gh actions-lock.
const ACTIONS_LOCK = '.github/workflows/actions.lock'
const checkPinnedActions = (): void => {
  const lock = existsSync(ACTIONS_LOCK) ? read(ACTIONS_LOCK) : ''

  for (const file of files.filter((name) => /^\.github\/workflows\/[^/]+\.ya?ml$/.test(name))) {
    const listed = lock.split(`    '${file}':\n`)[1]?.split(/^ {4}'/m)[0] ?? ''

    for (const [index, line] of lines(file).entries()) {
      const [, action = ''] = /uses: ([^\s@]+@\S+)/.exec(line) ?? []
      const isLocked = listed.includes(`- '${action}'\n`) && lock.includes(`    '${action}':\n`)
      if (action !== '' && !isLocked) {
        report('actions', `${file}:${String(index + 1)}`, `${action} нет в ${ACTIONS_LOCK}`)
      }
    }
  }
}

// CI выполняет те же проверки, что pnpm run check (скилл checklist, «Согласование проектов»): каждый скрипт из check
// запускает шаг CI — сам или скриптом, который его вызывает (types:check выполняет build). Комментарии YAML тоже
// называют скрипты, поэтому отбрасываются.
const CI = '.github/workflows/ci.yml'
const checkCi = (): void => {
  const ran = new Set<string>()
  const run = (script: string): void => {
    if (!ran.has(script)) {
      ran.add(script)
      scriptsIn(pkg.scripts[script] ?? '').forEach(run)
    }
  }
  lines(CI)
    .flatMap((line) => scriptsIn(line.replace(/(^|\s)#.*$/, '')))
    .forEach(run)

  for (const script of scriptsIn(pkg.scripts.check ?? '')) {
    if (!ran.has(script)) {
      report('ci', CI, `pnpm run ${script} из скрипта check не выполняется в CI`)
    }
  }
}

// Версии, которые обновляются вместе (AGENTS.md, «Общее»): точная версия Node.js в devEngines.runtime (на другой pnpm
// прерывает установку), .nvmrc и README.md, мажорная — в @types/node; @tanstack/router-core — той версии, от которой
// зависит @tanstack/react-router.
const checkVersions = (): void => {
  const exact = pkg.devEngines.runtime.version
  compare('.nvmrc', 'версия Node.js', read('.nvmrc').trim(), exact)
  compare('README.md', 'версия Node.js', /Node\.js (\d+\.\d+\.\d+)/.exec(read('README.md'))?.[1], exact)
  compare('package.json', 'мажорная версия @types/node', major(pkg.devDependencies['@types/node']), major(exact))

  const router = readJson('node_modules/@tanstack/react-router/package.json') as {
    dependencies: Record<string, string>
  }
  const required = router.dependencies['@tanstack/router-core']?.replace(/^\D+/, '')
  compare('package.json', '@tanstack/router-core', version('node_modules/@tanstack/router-core/package.json'), required)
}

// CSS каждого компонента HeroUI, который рисует приложение, подключён в STYLES (AGENTS.md, «UI: HeroUI v3»): без него
// компонент отрисуется без стилей. Компоненты — импортированные в src и те, что рисуют они сами: Tabs — scroll-shadow,
// Toast — button, close-button и spinner. Каталог узнаётся по имени без дефисов: ListBox и listBoxVariants — list-box.
const checkComponentStyles = (): void => {
  const flat = (name: string): string =>
    name
      .replace(/Variants$/, '')
      .replaceAll('-', '')
      .toLowerCase()
  const components = new Map(readdirSync(HEROUI_COMPONENTS).map((name) => [flat(name), name]))
  // Без комментариев: закомментированный импорт стили не подключает.
  const styles = codeOf(STYLES)
  const missing = new Set(
    readdirSync(HEROUI_STYLES)
      .filter((file) => file.endsWith('.css') && !styles.includes(`/components/${file}'`))
      .map((file) => file.replace('.css', ''))
      .filter((name) => !UNSTYLED_COMPONENTS.has(name)),
  )
  // Компонент и все, что он рисует: их импортируют из '../<имя>/index.js' его файл или index.js (части ListBox).
  const drawnBy = (component: string, drawn = new Set<string>()): Set<string> => {
    if (!drawn.has(component)) {
      drawn.add(component)
      const code = ['index', component].map((name) => read(`${HEROUI_COMPONENTS}/${component}/${name}.js`)).join('\n')
      for (const [, child = ''] of code.matchAll(/from '\.\.\/([\w-]+)\/index\.js'/g)) {
        drawnBy(child, drawn)
      }
    }
    return drawn
  }

  for (const file of files.filter((name) => /^src\/.*\.tsx?$/.test(name) && !name.includes('.test.'))) {
    const imported = [...read(file).matchAll(/import \{([^}]*)\} from '@heroui\/(?:react|styles)'/g)].flatMap(
      ([, names = '']) => names.split(',').map((name) => name.trim().split(' as ')[0] ?? ''),
    )

    for (const name of imported) {
      const component = components.get(flat(name))
      for (const drawn of component === undefined ? [] : drawnBy(component)) {
        if (missing.has(drawn)) {
          report('styles', file, `для ${name} в ${STYLES} не подключён ${drawn}.css`)
        }
      }
    }
  }
}

// CSS, которого нет в браузерах из «Требований» README.md (Chrome 111, Firefox 128, Safari 16.4): такой браузер
// отбрасывает объявление, и раскладка расходится, а тесты идут в свежем Chromium и этого не видят. Ищется само слово
// в коде без комментариев: так находится и класс Tailwind, и значение в CSS или в style. Границей слова считается
// всё, кроме букв и цифр: в значении Tailwind в [] пробел пишется подчёркиванием (grid-cols-[subgrid_[a]]), а для
// \b оно часть слова. Улучшение, без которого раскладка остаётся той же (scrollbar-gutter), сюда не входит.
const NEWER_CSS = [
  // caniuse: css-subgrid.
  { name: 'subgrid', pattern: /(?<![a-z\d])subgrid(?![a-z\d])/i, since: 'Chrome 117' },
]
const checkBrowserSupport = (): void => {
  for (const file of files.filter(isSource)) {
    for (const [index, line] of codeLines(file).entries()) {
      for (const { name, pattern, since } of NEWER_CSS) {
        if (pattern.test(line)) {
          const message = `${name} появился в ${since}: в браузерах из «Требований» README.md его нет`
          report('browsers', `${file}:${String(index + 1)}`, message)
        }
      }
    }
  }
}

// Своих цветов нет (AGENTS.md, «Тема»): цвет приходит из палитры через семантические утилиты и переменные темы.
// Не бывает hex-цветов, цветовых функций, утилит цвета с прозрачностью (bg-surface/85), утилит палитры Tailwind
// (bg-white, text-red-500) и цвета в [] или (); в CSS цвета задаются только в слое theme (палитра и блок Telegram)
// и в @theme (цвета логотипа). Тесты не проверяются: в них цвета темы клиента Telegram и ожидаемые значения.
// Hex-цвет — запись #rgb, #rgba, #rrggbb или #rrggbbaa, но не &#39; и не часть слова.
const HEX_COLOR = /(?<![&\w])#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})\b/i
const COLOR_FUNCTION = /(?<![\w-])(?:--alpha|color-mix|hsla?|hwb|lab|lch|oklab|oklch|rgba?)\(/
// Утилиты Tailwind, которые принимают цвет; у border — и для отдельных сторон (border-t-red-500).
const COLOR_UTILITIES =
  'accent|bg|border(?:-(?:be|bs|[belrstxy]))?|caret|decoration|divide|drop-shadow|fill|from|inset-ring|inset-shadow|' +
  'outline|placeholder|ring|ring-offset|scrollbar-thumb|scrollbar-track|shadow|stroke|text|text-shadow|to|via'
// Цвета палитры Tailwind по умолчанию, из темы установленной версии: семантических утилит HeroUI с такими именами нет.
const TAILWIND_HUES = [
  ...new Set([...read(TAILWIND_THEME).matchAll(/--color-([a-z]+)-\d+:/g)].map(([, hue = '']) => hue)),
].join('|')
// Утилита цвета не из палитры темы: с прозрачностью числом, в [] или в () (text-sm/6 — размер шрифта с высотой
// строки, а не цвет; shadow-lg/20 — цвет), из палитры Tailwind, со значением в [] или () — тип color, имя цвета
// или переменная (text-[13px] — размер).
const COLOR_CLASS = new RegExp(
  String.raw`(?<![\w-])(?:${COLOR_UTILITIES})-` +
    String.raw`(?:(?!(?<=text-)(?:base|lg|sm|xl|xs)/)[a-z][\w-]*/[\d[(]|` +
    String.raw`(?:black|white|(?:${TAILWIND_HUES})-\d{2,3})(?![\w-])|\[(?:color:|[a-z]+\]|var\(|--)|\(--)`,
)
// Объявление цвета в CSS не переменной темы: color: white.
const CSS_COLOR = new RegExp(
  String.raw`(?:^|[\s;{])(?:[a-z-]*color|background|fill|stroke)\s*:\s*` +
    String.raw`(?!(?:currentcolor|inherit|initial|none|revert|transparent|unset)\b|var\()[#a-z]`,
  'i',
)
// Блоки CSS, где цвета заданы по правилу.
const COLOR_BLOCK = /^@(?:layer theme|theme)\b/
const checkOwnColors = (): void => {
  for (const file of files.filter((name) => isSource(name) && !name.includes('.test.'))) {
    const isCss = file.endsWith('.css')
    let block = ''
    let depth = 0

    for (const [index, line] of codeLines(file).entries()) {
      block = depth === 0 ? line.trim() : block
      const isOwn =
        HEX_COLOR.test(line) || COLOR_FUNCTION.test(line) || COLOR_CLASS.test(line) || (isCss && CSS_COLOR.test(line))
      if (isOwn && !(isCss && COLOR_BLOCK.test(block))) {
        report('colors', `${file}:${String(index + 1)}`, `свой цвет: цвета задаёт палитра в слое theme файла ${STYLES}`)
      }
      depth += line.split('{').length - line.split('}').length
    }
  }
}

// Копии скилла в .agents/skills и .claude/skills одинаковы: каждый агент читает свой каталог.
const checkSkillCopies = (): void => {
  const names = new Set(
    files.flatMap((file) => {
      const dir = SKILL_DIRS.find((name) => file.startsWith(`${name}/`))
      return dir !== undefined && skillOf(file) !== undefined ? [file.slice(dir.length + 1)] : []
    }),
  )

  for (const name of names) {
    const [agents = '', claude = ''] = SKILL_DIRS.map((dir) => `${dir}/${name}`)
    if (!existsSync(agents) || !existsSync(claude)) {
      report('skills', name, `файл есть только в одном из каталогов ${SKILL_DIRS.join(' и ')}`)
    } else if (read(agents) !== read(claude)) {
      report('skills', name, `копии в ${SKILL_DIRS.join(' и ')} различаются`)
    }
  }
}

// Переменные окружения объявлены в client.d.ts и перечислены в .env.example и в таблице README.md (AGENTS.md,
// «Общее»).
const envNames = (file: string, pattern: RegExp): string =>
  existsSync(file)
    ? [...read(file).matchAll(pattern)]
        .map((match) => match[1] ?? '')
        .toSorted((first, second) => first.localeCompare(second))
        .join(', ')
    : ''
const checkEnv = (): void => {
  const declared = envNames('src/app/declarations/vite/client.d.ts', /readonly (VITE_\w+)/g)
  const example = envNames('.env.example', /^(VITE_\w+)=/gm)
  const readme = envNames('README.md', /^\| `(VITE_\w+)`/gm)

  if (example !== declared || readme !== declared) {
    report('env', 'src/app/declarations/vite/client.d.ts', `${declared}; .env.example: ${example}; README: ${readme}`)
  }
}

// Стор данных с safePersist читается при запуске и очищается сбросом всех данных (docs/data.md): стор, которого
// нет в PERSISTED_STORES, не прочитал бы сохранённое, а пропущенный в сбросе пережил бы удаление всех данных.
// Стор ищется в самих списках: импорта или другого использования в файле недостаточно.
const STORE_USERS = [
  { file: 'src/app/entrypoint/main.tsx', lists: /PERSISTED_STORES = \[([^\]]*)\]/g, name: 'PERSISTED_STORES' },
  { file: 'src/pages/settings/model/reset.ts', lists: /for \(const store of \[([^\]]*)\]\)/g, name: 'списках сброса' },
]
const checkStores = (): void => {
  // Имена, названные в списках каждого файла; закомментированный стор не читается и не сбрасывается.
  const users = STORE_USERS.map((user) => ({
    ...user,
    listed: new Set([...codeOf(user.file).matchAll(user.lists)].flatMap(([, list = '']) => list.match(/\w+/g) ?? [])),
  }))
  const sources = files.filter((name) => /^src\/.*\.ts$/.test(name) && !name.includes('.test.'))

  for (const file of sources.filter((name) => read(name).includes('safePersist({'))) {
    for (const [, store = ''] of read(file).matchAll(/^export const (use\w+) = create/gm)) {
      for (const user of users.filter(({ listed }) => !listed.has(store))) {
        report('stores', file, `${store} сохраняется, но не назван в ${user.name} (${user.file})`)
      }
    }
  }
}

checkInstructionSize()
checkDocLinks()
checkPinnedActions()
checkCi()
checkVersions()
checkComponentStyles()
checkBrowserSupport()
checkOwnColors()
checkSkillCopies()
checkEnv()
checkStores()

console.log(findings.length > 0 ? findings.join('\n') : 'Соглашения соблюдены')
if (findings.length > 0) {
  process.exitCode = 1
}
