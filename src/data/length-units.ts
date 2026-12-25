/**
 * Length conversions shared by the length converter and the static chart on its page,
 * so the live answer and the table cannot disagree.
 *
 * Definitions, not measurements: the international yard has been exactly 0.9144 m since the
 * 1959 agreement (Weights and Measures Act 1963, Sch 1), so an inch is exactly 25.4 mm and a
 * mile 1,609.344 m. The international nautical mile is exactly 1,852 m.
 */

export const M_PER_IN = 0.0254
export const M_PER_FT = 0.3048

export const LENGTH_UNITS = [
  { id: 'mm', name: 'Millimetres', short: 'mm', toM: 0.001 },
  { id: 'cm', name: 'Centimetres', short: 'cm', toM: 0.01 },
  { id: 'm', name: 'Metres', short: 'm', toM: 1 },
  { id: 'km', name: 'Kilometres', short: 'km', toM: 1000 },
  { id: 'in', name: 'Inches', short: 'in', toM: M_PER_IN },
  { id: 'ft', name: 'Feet', short: 'ft', toM: M_PER_FT },
  { id: 'yd', name: 'Yards', short: 'yd', toM: 0.9144 },
  { id: 'mi', name: 'Miles', short: 'miles', toM: 1609.344 },
  { id: 'nmi', name: 'Nautical miles', short: 'nautical miles', toM: 1852 },
] as const

/** Whole feet and an inches remainder to 1 decimal. Rounded first, so 11.97 in carries to the next foot. */
export function metresToFtIn(m: number): { ft: number; inch: number } {
  const tenths = Math.round((Math.max(0, m) / M_PER_IN) * 10)
  return { ft: Math.floor(tenths / 120), inch: (tenths % 120) / 10 }
}

/** "7 ft 10.5 in", "12 ft 0 in" */
export function fmtFtIn(m: number): string {
  const { ft, inch } = metresToFtIn(m)
  return `${ft.toLocaleString('en-GB')} ft ${inch} in`
}

/** Reads 5'10", 5' 10, 5 ft 10 in, 5ft, 5 feet 10.5 inches. Returns metres, or null when it is not written that way. */
export function parseFtIn(text: string): number | null {
  const s = text.trim().toLowerCase().replace(/[\u2018\u2019\u2032]/g, "'").replace(/[\u201c\u201d\u2033]|''/g, '"')
  const m = /^(\d+(?:\.\d+)?)\s*(?:'|ft\.?|feet|foot)\s*(?:(\d+(?:\.\d+)?)\s*(?:"|in\.?|inch|inches)?)?$/.exec(s)
  if (!m) return null
  const inches = m[2] ? Number(m[2]) : 0
  if (inches >= 12) return null
  return Number(m[1]) * M_PER_FT + inches * M_PER_IN
}

const UNIT_WORDS: [RegExp, string][] = [
  [/^(?:mm|millimet(?:re|er)s?)$/, 'mm'], [/^(?:cm|centimet(?:re|er)s?)$/, 'cm'], [/^(?:m|met(?:re|er)s?)$/, 'm'], [/^(?:km|kilomet(?:re|er)s?)$/, 'km'],
  [/^(?:"|in|inch|inches)$/, 'in'], [/^(?:ft|feet|foot)$/, 'ft'], [/^(?:yds?|yards?)$/, 'yd'], [/^(?:mi|miles?)$/, 'mi'], [/^(?:nmi|nautical miles?)$/, 'nmi'],
]

/** Splits off a unit typed after the number: "2.4 m", "178cm", "70 in". Returns null when there is none. */
export function splitUnit(text: string): { number: string; id: string } | null {
  const m = /^(.*\d\.?)\s*("|[a-z][a-z ]*)\.?$/.exec(text.trim().toLowerCase().replace(/[\u201c\u201d\u2033]/g, '"'))
  const id = m && UNIT_WORDS.find(([words]) => words.test(m[2]))?.[1]
  return m && id ? { number: m[1], id } : null
}

const CHART_M = [1, 1.2, 1.5, 1.8, 2, 2.1, 2.4, 2.44, 2.5, 2.7, 3, 3.05, 3.5, 3.66, 4, 4.42, 4.5, 5, 6, 7, 8, 9, 10, 12, 15, 20, 25, 50, 100]

/** Metres to feet and inches, 1 m to 100 m, with the lengths UK rooms and sheet materials come in (server-rendered). */
export function metresToFeetChartHtml(): string {
  const rows = CHART_M.map((m) => `<tr><td><strong>${m} m</strong></td><td>${fmtFtIn(m)}</td><td>${(m / M_PER_IN).toLocaleString('en-GB', { maximumFractionDigits: 1 })} in</td><td>${(Math.round(m * 1000) / 10).toLocaleString('en-GB')} cm</td></tr>`).join('')
  return `<table><thead><tr><th>Metres</th><th>Feet and inches</th><th>Inches</th><th>Centimetres</th></tr></thead><tbody>${rows}</tbody></table><p class="text-xs text-muted-foreground mt-2">Inches are rounded to one decimal place. To get kilometres, divide metres by 1,000: 2.4 m is 0.0024 km.</p>`
}
