import { classNames } from '~/shared/lib/class-names'

// Портал медресе, обрезанный краем монеты (r = 50). Опоры и перемычка равны штриху букв
// Wix Madefor Display при диаметре знака 0.9em, вершина арки стоит на x-высоте.
const PORTAL =
  'M23.5 20H76.5V92.4A50 50 0 0 1 64 98V58C64 47.29 57 37.6 50 32.5' +
  'C43 37.6 36 47.29 36 58V98A50 50 0 0 1 23.5 92.4Z'

interface LogoMarkProps {
  // Размер задаёт вызывающий код, например `size-12`.
  className?: string
}

// Знак Tilla: золотая монета с порталом медресе Тилля-Кари. Декоративный: название рядом передаёт текст.
// Тот же знак лежит в `public/favicon.svg`.
export function LogoMark({ className }: Readonly<LogoMarkProps>) {
  return (
    <svg aria-hidden className={classNames('shrink-0', className)} viewBox="0 0 100 100">
      <circle className="fill-brand" cx="50" cy="50" r="50" />
      <path className="fill-brand-foreground" d={PORTAL} />
    </svg>
  )
}
