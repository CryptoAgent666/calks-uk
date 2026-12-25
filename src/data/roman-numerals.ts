// Roman numerals: used by the converter and by the charts in its page text. Standard numerals run from
// 1 to 3,999. Above that a line over a letter multiplies it by 1,000, so 4,000 is I̅V̅ (up to 3,999,999).
const ROMAN_MAP: [string, number][] = [['M',1000],['CM',900],['D',500],['CD',400],['C',100],['XC',90],['L',50],['XL',40],['X',10],['IX',9],['V',5],['IV',4],['I',1]]

const LARGE_MAP = ROMAN_MAP.slice(0, -1).map(([roman, value]): [string, number] => [[...roman].map((c) => `${c}\u0305`).join(''), value * 1000])
export const MAX_ROMAN = 3_999_999

export function toRoman(num: number): string {
  let result = ''
  let n = num
  for (const [roman, value] of [...LARGE_MAP, ...ROMAN_MAP]) {
    while (n >= value) { result += roman; n -= value }
  }
  return result
}

// A calendar date as day, month and year numerals: 2026-12-25 gives XXV, XII, MMXXVI
export function dateToRoman(iso: string): { day: string; month: string; year: string } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!m) return null
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])]
  if (year < 1 || year > 3999) return null
  return { day: toRoman(day), month: toRoman(month), year: toRoman(year) }
}

export function romanListHtml(from: number, to: number, columns = 'grid-cols-3 sm:grid-cols-5'): string {
  const items = Array.from({ length: to - from + 1 }, (_, i) => `<li><strong>${from + i}</strong> ${toRoman(from + i)}</li>`)
  return `<ul class="grid ${columns} gap-x-4 gap-y-1 text-sm list-none pl-0">${items.join('')}</ul>`
}
