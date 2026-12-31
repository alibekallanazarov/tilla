import type { GrowthPoint } from '~/shared/lib/finance'

interface GrowthChartProps {
  formatAxis: (value: number) => string
  label: string
  points: readonly GrowthPoint[]
}

// Область графика в условных единицах: SVG растягивается на ширину и высоту контейнера.
const PLOT_SIZE = 100

// Верх оси с удобной половиной: 338 млн → 400 млн, тогда деления 0 / 200 / 400, а не 169,1 / 338,3. Ступени 2,5 нет:
// подписи сокращены до десятых, и половина 2,5 млрд, 1,25 млрд, подписалась бы как «1,3 млрд».
const NICE_STEPS = [1, 1.2, 1.5, 2, 3, 4, 5, 6, 8, 10] as const
// До этого верха ступени не годятся: подписи меньше тысячи — целые сумы, и половина верха 3 или 15 (1,5 и 7,5)
// подписалась бы как «2» и «8». Такой верх округляется до чётного числа сумов.
const EVEN_TOP_LIMIT = 20

// Диаграмма с накоплением: вложенные деньги (accent) и начисленные проценты (success) по годам.
export function GrowthChart({ formatAxis, label, points }: Readonly<GrowthChartProps>) {
  const top = Math.max(0, ...points.map((p) => p.balance))
  // Без денег верх оси условный: подписан только 0.
  const isEmpty = top === 0
  const max = niceCeil(Math.max(1, top))
  const lastYear = points.at(-1)?.year ?? 1

  const x = (year: number): number => (year / Math.max(1, lastYear)) * PLOT_SIZE
  const y = (value: number): number => PLOT_SIZE - (value / max) * PLOT_SIZE
  const point = (year: number, value: number): string => `${String(x(year))},${String(y(value))}`

  const area = (key: 'balance' | 'contributed'): string => {
    const line = points.map((p) => `L${point(p.year, p[key])}`).join(' ')

    return `M${point(0, 0)} ${line} L${point(lastYear, 0)} Z`
  }

  // Сверху вниз, как идут подписи оси.
  const ticks = [1, 0.5, 0].map((t) => t * max)
  const yearStep = Math.max(1, Math.ceil(lastYear / 5))

  return (
    // Подписи осей — текст HTML вокруг SVG, а не внутри него: внутри они сжимались бы вместе с графиком
    // (до 7,5px на экране 320px). Для вспомогательных технологий всё вместе — одно изображение с подписью.
    <div
      aria-label={label}
      className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-1.5 gap-y-1 text-xs text-muted tabular-nums"
      role="img"
    >
      {/* -my-1.5 — половина строки: середина подписи встаёт на свою линию. */}
      <div className="-my-1.5 flex flex-col justify-between text-end leading-none">
        {ticks.map((tick) => (
          <span key={tick}>{isEmpty && tick > 0 ? '' : formatAxis(tick)}</span>
        ))}
      </div>
      <svg
        className="h-40 w-full overflow-visible"
        preserveAspectRatio="none"
        viewBox={`0 0 ${String(PLOT_SIZE)} ${String(PLOT_SIZE)}`}
      >
        {ticks.map((tick) => (
          <line
            key={tick}
            stroke="var(--separator)"
            vectorEffect="non-scaling-stroke"
            x1={0}
            x2={PLOT_SIZE}
            y1={y(tick)}
            y2={y(tick)}
          />
        ))}
        {/* Сплошная заливка: легенда точно совпадает с областями в обеих темах. */}
        <path d={area('balance')} fill="var(--success)" />
        <path d={area('contributed')} fill="var(--accent)" />
      </svg>
      <div className="relative col-start-2 h-4 leading-none">
        {points
          // Последний год подписан всегда, а кратный шагу — если до последнего не меньше половины шага: иначе
          // на узком экране «20» и «21» слились бы в «2021».
          .filter((p) => p.year === lastYear || (p.year % yearStep === 0 && lastYear - p.year >= yearStep / 2))
          .map((p) => (
            <span
              className="absolute -translate-x-1/2"
              key={p.year}
              style={{ insetInlineStart: `${String(x(p.year))}%` }}
            >
              {p.year}
            </span>
          ))}
      </div>
    </div>
  )
}

function niceCeil(value: number): number {
  if (value < EVEN_TOP_LIMIT) {
    return Math.ceil(value / 2) * 2
  }

  const magnitude = 10 ** Math.floor(Math.log10(value))

  return (NICE_STEPS.find((step) => step * magnitude >= value) ?? 10) * magnitude
}
