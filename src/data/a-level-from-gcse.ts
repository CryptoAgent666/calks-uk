import { TRANSITION, TRANSITION_ALL, TRANSITION_LABEL } from './a-level-from-gcse.data'

// What A-level grades students in England got, by their average GCSE grade (DfE, KS5 transition matrices).
export const AL_GRADES = ['A*', 'A', 'B', 'C', 'D', 'E', 'U'] as const
export const AL_POINTS: Record<string, number> = { 'A*': 56, A: 48, B: 40, C: 32, D: 24, E: 16, U: 0 }
export const GCSE_BANDS = ['under 4', '4 to under 5', '5 to under 6', '6 to under 7', '7 to under 8', '8 to under 9', '9'] as const
export const ALL_SUBJECTS = 'All A-levels'
export const AL_SUBJECTS = Object.keys(TRANSITION)
export { TRANSITION_LABEL }

/** Below this many results a band says little, so it is not shown. */
const MIN_RESULTS = 50

export const bandOf = (average: number) => (average < 4 ? 0 : Math.min(6, Math.floor(average) - 3))

export interface Spread { n: number; pct: number[]; middle: string; atLeast: (grade: string) => number }

export function gradeSpread(subject: string, band: number): Spread | null {
  const counts = (subject === ALL_SUBJECTS ? TRANSITION_ALL : TRANSITION[subject])?.[band]
  if (!counts) return null
  const n = counts.reduce((a, b) => a + b, 0)
  if (n < MIN_RESULTS) return null
  const upTo = (i: number) => counts.slice(0, i + 1).reduce((a, b) => a + b, 0)
  return {
    n,
    pct: counts.map((c) => (c / n) * 100),
    middle: AL_GRADES[counts.findIndex((_, i) => upTo(i) * 2 >= n)],
    atLeast: (grade) => (upTo(AL_GRADES.indexOf(grade as (typeof AL_GRADES)[number])) / n) * 100,
  }
}

/** Reads one average ("6.4") or a list of grades ("7 6 6 5 8", "7, 6-6"); null when something is not a 0 to 9 grade. */
export function readGcse(raw: string): { average: number; count: number } | null {
  const parts = raw.trim().split(/[\s,;/-]+/).filter(Boolean)
  // Combined science is often written as a double grade, such as 65
  const nums = parts.flatMap((p) => (/^[1-9]{2}$/.test(p) ? [Number(p[0]), Number(p[1])] : [/^u$/i.test(p) ? 0 : Number(p)]))
  if (!nums.length || nums.some((v) => !Number.isFinite(v) || v < 0 || v > 9)) return null
  return { average: nums.reduce((a, b) => a + b, 0) / nums.length, count: nums.length }
}

const total = TRANSITION_ALL.flat().reduce((a, b) => a + b, 0)
export const TRANSITION_TOTAL = Math.round(total / 1000) * 1000
const pc = (v: number) => `${Math.round(v)}%`
const SHOWN = [1, 2, 3, 4, 5, 6]

export const alFromGcseTableHtml = () => `<table><thead><tr><th>GCSE average</th><th>A* or A</th><th>B or above</th><th>C or above</th><th>Middle grade</th></tr></thead><tbody>${SHOWN.map((b) => {
  const s = gradeSpread(ALL_SUBJECTS, b)!
  return `<tr><td>${GCSE_BANDS[b]}</td><td>${pc(s.atLeast('A'))}</td><td>${pc(s.atLeast('B'))}</td><td>${pc(s.atLeast('C'))}</td><td>${s.middle}</td></tr>`
}).join('')}</tbody></table>`

export const alMiddleBySubjectHtml = () => `<table><thead><tr><th>A-level</th>${SHOWN.slice(0, 5).map((b) => `<th>${GCSE_BANDS[b].replace(' to under ', '&#8209;')}</th>`).join('')}</tr></thead><tbody>${AL_SUBJECTS.map((name) =>
  `<tr><td>${name}</td>${SHOWN.slice(0, 5).map((b) => `<td>${gradeSpread(name, b)?.middle ?? '-'}</td>`).join('')}</tr>`).join('')}</tbody></table>`

export const alShare = (subject: string, band: number, grade: string) => pc(gradeSpread(subject, band)!.atLeast(grade))
export const alMiddle = (subject: string, band: number) => gradeSpread(subject, band)!.middle
