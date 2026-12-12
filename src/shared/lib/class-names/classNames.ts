import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

// Свои утилиты tailwind-merge не знает: `text-figure` (размер шрифта, src/app/styles/index.css) он принял бы
// за цвет текста и выбросил рядом с `text-success`. Поэтому она объявлена размером шрифта.
const twMerge = extendTailwindMerge({ extend: { classGroups: { 'font-size': [{ text: ['figure'] }] } } })

export function classNames(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
