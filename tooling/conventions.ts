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
// Компоненты HeroUI без своего CSS в STYLES: варианты RadioGroup оформлены как ToggleButton (причина — там же).
const UNSTYLED_COMPONENTS = new Set(['radio', 'radio-group'])

const read = (file: string): string => readFileSync(file, 'utf8')
const readJson = (file: string): unknown => JSON.parse(read(file))
const version = (file: string): string => (readJson(file) as { version: string }).version
const lines = (file: string): string[] => read(file).replace(/\n$/, '').split('\n')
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
// в символах нужен, потому что в одной строке бывает целый абзац.
const MAIN_INSTRUCTIONS = new Set(['AGENTS.md', 'CLAUDE.md'])
const MAX_CHARS = 40_000
const limitOf = (file: string): number | undefined => {
  if (file.endsWith('SKILL.md')) {
    return 500
  }
  return MAIN_INSTRUCTIONS.has(file) ? 200 : undefined
}
const checkInstructionSize = (): void => {
  for (const file of ownDocs) {
    const limit = limitOf(file)
    const count = lines(file).length
    if (limit !== undefined && count > limit) {
      report('size', file, `${String(count)} строк, предел ${String(limit)}`)
    }
    const chars = read(file).length
    if (MAIN_INSTRUCTIONS.has(file) && chars > MAX_CHARS) {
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

  for (const [, script = ''] of line.matchAll(/pnpm run ([\w:-]+)/g)) {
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

// Действия GitHub закреплены по SHA коммита с тегом версии в комментарии (AGENTS.md, «Общее»).
const checkPinnedActions = (): void => {
  for (const file of files.filter((name) => /^\.github\/workflows\/[^/]+\.ya?ml$/.test(name))) {
    for (const [index, line] of lines(file).entries()) {
      const [, action = '', ref = ''] = /uses: ([^\s@]+)@(\S+)/.exec(line) ?? []
      if (action !== '' && !/^[\da-f]{40}$/.test(ref)) {
        report('actions', `${file}:${String(index + 1)}`, `${action} не закреплено по SHA коммита`)
      } else if (action !== '' && !/# v\d/.test(line)) {
        report('actions', `${file}:${String(index + 1)}`, `у ${action} нет тега версии в комментарии`)
      }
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
  const styles = read(STYLES)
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

checkInstructionSize()
checkDocLinks()
checkPinnedActions()
checkVersions()
checkComponentStyles()
checkSkillCopies()
checkEnv()

console.log(findings.length > 0 ? findings.join('\n') : 'Соглашения соблюдены')
if (findings.length > 0) {
  process.exitCode = 1
}
