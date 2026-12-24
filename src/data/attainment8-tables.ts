/**
 * Tables for the GCSE grade page: what an Attainment 8 score means, the national average by
 * year, and the average point score. Averages come from one DfE table, so a new release is one
 * new row here plus NATIONAL_A8 in attainment8.ts.
 *
 * Source: DfE, Key stage 4 performance, academic year 2025/26, Table 1 (provisional), all
 * state-funded schools in England, 2018/19 to 2025/26. Read 25 December 2026.
 * The release says comparisons to 2020, 2021 and 2022 "should be made with caution".
 */
import { NATIONAL_A8, attainment8, rowPoints, DEFAULT_ROWS } from './attainment8'

export const KS4_RELEASE_URL = 'https://explore-education-statistics.service.gov.uk/find-statistics/key-stage-4-performance'

export const A8_BY_YEAR: { year: number; a8: number; em5: number; note: string }[] = [
  { year: 2026, a8: 46.2, em5: 46.3, note: 'Provisional' },
  { year: 2025, a8: 46.1, em5: 45.4, note: '' },
  { year: 2024, a8: 45.9, em5: 45.9, note: '' },
  { year: 2023, a8: 46.3, em5: 45.3, note: 'Return to pre-pandemic grading' },
  { year: 2022, a8: 48.8, em5: 49.8, note: 'Exams back, graded more generously' },
  { year: 2021, a8: 50.9, em5: 51.9, note: 'Grades set by teachers' },
  { year: 2020, a8: 50.2, em5: 49.9, note: 'Grades set by schools' },
  { year: 2019, a8: 46.7, em5: 43.2, note: 'Last year before the pandemic' },
]

if (A8_BY_YEAR[0].a8 !== NATIONAL_A8) throw new Error('attainment8-tables: latest year and NATIONAL_A8 differ')

const one = (n: number) => n.toFixed(1)

const MEANING: Record<number, string> = {
  90: 'Grade 9 in every slot, the maximum',
  80: 'Mostly 8s',
  70: 'Mostly 7s, the old grade A',
  60: 'Mostly 6s',
  50: 'Grade 5 throughout, the strong pass',
  40: 'Grade 4 throughout, the standard pass',
  30: 'Mostly 3s, below the standard pass',
}

/** What each score means: score and average grade per slot */
export function attainment8MeaningTableHtml(): string {
  const scores = [90, 80, 70, 60, 50, NATIONAL_A8, 40, 30]
  const rows = scores.map((s) => {
    const nat = s === NATIONAL_A8
    const text = nat ? `National average, state-funded schools in England, ${A8_BY_YEAR[0].year}` : MEANING[s]
    return `<tr><td><strong>${nat ? one(s) : s}</strong></td><td>${one(s / 10)}</td><td>${text}</td></tr>`
  }).join('')
  return `<table><thead><tr><th>Score</th><th>Average grade</th><th>What it means</th></tr></thead><tbody>${rows}</tbody></table>`
}

export function attainment8ByYearSectionHtml(): string {
  const [now, prev] = A8_BY_YEAR
  const y2019 = A8_BY_YEAR[A8_BY_YEAR.length - 1]
  const rows = A8_BY_YEAR.map((r) => `<tr><td>${r.year}</td><td><strong>${one(r.a8)}</strong></td><td>${one(r.em5)}%</td><td>${r.note}</td></tr>`).join('')
  return `<p>The average Attainment 8 score in state-funded schools in England was <strong>${one(now.a8)} in ${now.year}</strong>, against ${one(prev.a8)} in ${prev.year} and ${one(y2019.a8)} in ${y2019.year}. The high averages of 2020 to 2022 come from the way grades were awarded in the pandemic, so compare a score with ${y2019.year} or with 2023 onwards.</p>`
    + `<table><thead><tr><th>GCSEs sat in</th><th>Average Attainment 8</th><th>Grade 5+ in English and maths</th><th>Note</th></tr></thead><tbody>${rows}</tbody></table>`
    + `<p class="text-xs">Source: <a href="${KS4_RELEASE_URL}" class="text-primary underline" target="_blank" rel="noopener noreferrer">DfE, Key stage 4 performance</a>. The final ${now.year} figures follow early in ${now.year + 1}.</p>`
}

/** The calculator's own starting grades, so the example on the page matches what the reader sees */
export function averagePointScoreSectionHtml(): string {
  const grades = DEFAULT_ROWS.flatMap((r) => (r.type === 'combined' ? r.grade.split('-').map(Number) : [rowPoints(r)]))
  const total = grades.reduce((a, b) => a + b, 0)
  const a8 = attainment8(DEFAULT_ROWS).total
  return `<p>An average point score (APS) is your total GCSE points divided by the number of GCSEs you took, with every subject counting once. Each grade is worth its own number: a 7 is 7 points, a U is 0. Combined science counts as two GCSEs.</p>`
    + `<p>The grades this calculator opens with add up to ${total} points over ${grades.length} GCSEs, so the APS is ${total} &divide; ${grades.length} = <strong>${(total / grades.length).toFixed(2)}</strong>. The same grades give an Attainment 8 score of ${a8}, or ${(a8 / 10).toFixed(1)} a slot, because English and maths count twice there and weaker extra subjects drop out.</p>`
    + `<p>If a sixth form or college asks for an average GCSE point score, check how it works it out. Some count your best eight subjects only, and a short course or a vocational award may not count as a full GCSE. To see what A-level grades students with your average went on to get, open <a href="/calculator/a-level-grade-calculator/#from-gcse" class="text-primary underline">From GCSE results</a> in the A-level calculator.</p>`
}
