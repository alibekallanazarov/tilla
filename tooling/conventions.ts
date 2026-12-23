import { execSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'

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

const read = (file: string): string => readFileSync(file, 'utf8')
const readJson = (file: string): unknown => JSON.parse(read(file))
const version = (file: string): string => (readJson(file) as { version: string }).version
const lines = (file: string): string[] => read(file).replace(/\n$/, '').split('\n')
const major = (value: string | undefined): string | undefined => value?.match(/\d+/)?.[0]

// Отслеживаемые и новые файлы без игнорируемых; удалённый, но ещё не убранный из индекса файл пропускается. git
// ищется в PATH, как в хуках и скриптах проекта.
// eslint-disable-next-line sonarjs/no-os-command-from-path -- команда без пользовательского ввода
const files = execSync('git ls-files -z --cached --others --exclude-standard', { encoding: 'utf8' })
  .split('\0')
  .filter((file) => file !== '' && existsSync(file))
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

// Размер инструкций агента: AGENTS.md и CLAUDE.md — до 200 строк, SKILL.md — до 500 (документация Claude Code:
// memory, skills). Длинные инструкции занимают контекст, и агент хуже их соблюдает.
const limitOf = (file: string): number | undefined => {
  if (file.endsWith('SKILL.md')) {
    return 500
  }
  return ['AGENTS.md', 'CLAUDE.md'].includes(file) ? 200 : undefined
}
const checkInstructionSize = (): void => {
  for (const file of ownDocs) {
    const limit = limitOf(file)
    const count = lines(file).length
    if (limit !== undefined && count > limit) {
      report('size', file, `${String(count)} строк, предел ${String(limit)}`)
    }
  }
}

// Ссылки в документации: путь в обратных кавычках, который начинается с отслеживаемого элемента корня (AGENTS.md,
// src/, tooling/…) или с каталога в src/ (entities/, pages/…), существует, а pnpm run называет скрипт из package.json.
// Шаблоны и заполнители (<имя>, *, …, {}) не проверяются, как и разделы о файлах другого проекта, которых здесь нет
// намеренно.
const FOREIGN_SECTIONS = new Set(['## Отличия от шаблона'])
// Файлы и каталоги из списка выше: файл, который git игнорирует (локальный или созданный установкой), ссылкой не
// считается, иначе проверка зависела бы от машины. Новый файл, ещё не добавленный в git, считается: без коммита его
// не будет в CI, и там проверка упадёт.
const tracked = new Set(
  files.flatMap((file) => file.split('/').map((_, index, parts) => parts.slice(0, index + 1).join('/'))),
)
const isTracked = (target: string): boolean => tracked.has(target) || tracked.has(`src/${target}`)
const checkLine = (at: string, line: string): void => {
  for (const [, token = ''] of line.matchAll(/`([^`\s]+)`/g)) {
    const target = token.replace(/\/$/, '')
    const [root = ''] = target.split('/')
    if (!/[<>*…{}$]/.test(target) && isTracked(root) && !isTracked(target)) {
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

// Образы GitLab CI: Node.js — той же мажорной версии, что в .nvmrc, Playwright — версии playwright (в образе только
// браузеры своей версии).
const checkGitlabImages = (node: string | undefined): void => {
  const playwright = version('node_modules/playwright/package.json')
  for (const [index, line] of lines('.gitlab-ci.yml').entries()) {
    const at = `.gitlab-ci.yml:${String(index + 1)}`
    const nodeImage = /image: node:(\d+)/.exec(line)?.[1]
    const runtime = /pnpm runtime set node (\d+)/.exec(line)?.[1]
    const playwrightImage = /mcr\.microsoft\.com\/playwright:v([\d.]+)-/.exec(line)?.[1]

    if (nodeImage !== undefined) {
      compare(at, 'образ Node.js', nodeImage, node)
    }
    if (runtime !== undefined) {
      compare(at, 'pnpm runtime set node', runtime, node)
    }
    if (playwrightImage !== undefined) {
      compare(at, 'образ Playwright', playwrightImage, playwright)
    }
  }
}

// Версии, которые обновляются вместе (AGENTS.md, «Общее»): точная версия Node.js в devEngines.runtime (на другой pnpm
// прерывает установку), .nvmrc и README.md, мажорная — в @types/node и образах CI; @tanstack/router-core — той версии,
// от которой зависит @tanstack/react-router.
const checkVersions = (): void => {
  const exact = pkg.devEngines.runtime.version
  const node = major(exact)
  compare('.nvmrc', 'версия Node.js', read('.nvmrc').trim(), exact)
  compare('README.md', 'версия Node.js', /Node\.js (\d+\.\d+\.\d+)/.exec(read('README.md'))?.[1], exact)
  compare('package.json', 'мажорная версия @types/node', major(pkg.devDependencies['@types/node']), node)
  if (existsSync('.gitlab-ci.yml')) {
    checkGitlabImages(node)
  }

  const router = readJson('node_modules/@tanstack/react-router/package.json') as {
    dependencies: Record<string, string>
  }
  const required = router.dependencies['@tanstack/router-core']?.replace(/^\D+/, '')
  compare('package.json', '@tanstack/router-core', version('node_modules/@tanstack/router-core/package.json'), required)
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
checkSkillCopies()
checkEnv()

console.log(findings.length > 0 ? findings.join('\n') : 'Соглашения соблюдены')
if (findings.length > 0) {
  process.exitCode = 1
}
