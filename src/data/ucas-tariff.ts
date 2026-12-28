/**
 * UCAS Tariff points shared by the UCAS points calculator, its page copy and its tables,
 * so the calculator and the prose cannot disagree.
 *
 * Source: UCAS Tariff tables for 2027 entry ("Tariff points applicable from September 2027",
 * update of September 2026), downloaded from ucas.com on 3 December 2026 and read row by row:
 * the "Multiple awarding bodies" rows for A level, AS, Extended Project and T Level; the
 * Pearson BTEC Level 3 National rows (first teaching from September 2016); "Scottish Higher"
 * and "Scottish Advanced Higher" on the TARIFF SCOTLAND sheet; "WJEC Level 3 Advanced Skills
 * Baccalaureate Wales"; and the IBO Certificate rows for Higher Level, Standard Level, Theory
 * of Knowledge and Extended Essay. Core Maths, music performance grades 6 to 8 and the ACCESS TO HE
 * sheet were read from the same file on 28 December 2026. Each qualification has a size band and a grade band, and
 * the two multiply to give the points (A level: size 4 x grade band 14 at A* = 56).
 *
 * The 2027 table matches the 2026-entry table except for the International Baccalaureate:
 * from 2027 entry HL grades 5 to 1 and SL grades 5 to 1 earn more (2026 entry in IB_2026).
 */

export const ENTRY_YEAR = 2027
export const TARIFF_TABLES_URL = 'https://www.ucas.com/media/229086/download'
export const TARIFF_PAGE_URL = 'https://www.ucas.com/applying/you-apply/what-and-where-study/entry-requirements/ucas-tariff-points'
export const TARIFF_CALCULATOR_URL = 'https://www.ucas.com/ucas/tariff-calculator'

export type QualId =
  | 'alevel' | 'as' | 'epq' | 'core-maths' | 'music6' | 'music7' | 'music8'
  | 'btec-ed' | 'btec-dip' | 'btec-fd' | 'btec-ec' | 'btec-cert'
  | 'tlevel' | 'higher' | 'adv-higher' | 'asbw'
  | 'ib-hl' | 'ib-sl' | 'ib-tok' | 'ib-ee'

export interface TariffQual {
  id: QualId
  /** Label in the calculator's picker */
  label: string
  /** Short name for tables and the result breakdown */
  short: string
  group: 'England, Wales and NI' | 'Vocational' | 'Scotland' | 'International Baccalaureate' | 'Music exams'
  /** Grades from best to worst with their 2027-entry Tariff points */
  grades: [string, number][]
}

export const QUALS: TariffQual[] = [
  { id: 'alevel', label: 'A level', short: 'A level', group: 'England, Wales and NI', grades: [['A*', 56], ['A', 48], ['B', 40], ['C', 32], ['D', 24], ['E', 16]] },
  { id: 'as', label: 'AS level', short: 'AS', group: 'England, Wales and NI', grades: [['A', 20], ['B', 16], ['C', 12], ['D', 10], ['E', 6]] },
  { id: 'epq', label: 'Extended Project (EPQ)', short: 'EPQ', group: 'England, Wales and NI', grades: [['A*', 28], ['A', 24], ['B', 20], ['C', 16], ['D', 12], ['E', 8]] },
  // Every Core Maths title in the tables except OCR's Quantitative Methods, which scores half
  { id: 'core-maths', label: 'Core Maths', short: 'Core Maths', group: 'England, Wales and NI', grades: [['A', 20], ['B', 16], ['C', 12], ['D', 10], ['E', 6]] },
  { id: 'asbw', label: 'Advanced Skills Baccalaureate Wales', short: 'Adv. Skills Bacc Wales', group: 'England, Wales and NI', grades: [['A*', 56], ['A', 48], ['B', 40], ['C', 32], ['D', 24], ['E', 16]] },
  { id: 'btec-ed', label: 'BTEC National Extended Diploma', short: 'BTEC Ext. Diploma', group: 'Vocational', grades: [['D*D*D*', 168], ['D*D*D', 160], ['D*DD', 152], ['DDD', 144], ['DDM', 128], ['DMM', 112], ['MMM', 96], ['MMP', 80], ['MPP', 64], ['PPP', 48]] },
  { id: 'btec-dip', label: 'BTEC National Diploma', short: 'BTEC Diploma', group: 'Vocational', grades: [['D*D*', 112], ['D*D', 104], ['DD', 96], ['DM', 80], ['MM', 64], ['MP', 48], ['PP', 32]] },
  { id: 'btec-fd', label: 'BTEC National Foundation Diploma', short: 'BTEC Found. Diploma', group: 'Vocational', grades: [['D*', 84], ['D', 72], ['M', 48], ['P', 24]] },
  { id: 'btec-ec', label: 'BTEC National Extended Certificate', short: 'BTEC Ext. Certificate', group: 'Vocational', grades: [['D*', 56], ['D', 48], ['M', 32], ['P', 16]] },
  { id: 'btec-cert', label: 'BTEC National Certificate', short: 'BTEC Certificate', group: 'Vocational', grades: [['D*', 28], ['D', 24], ['M', 16], ['P', 8]] },
  { id: 'tlevel', label: 'T Level (overall grade)', short: 'T Level', group: 'Vocational', grades: [['Distinction*', 168], ['Distinction', 144], ['Merit', 120], ['Pass (C or above on the core)', 96], ['Pass (D or E on the core)', 72]] },
  { id: 'higher', label: 'Scottish Higher', short: 'Higher', group: 'Scotland', grades: [['A', 33], ['B', 27], ['C', 21], ['D', 15]] },
  { id: 'adv-higher', label: 'Scottish Advanced Higher', short: 'Advanced Higher', group: 'Scotland', grades: [['A', 56], ['B', 48], ['C', 40], ['D', 32]] },
  { id: 'ib-hl', label: 'IB Higher Level subject', short: 'IB HL', group: 'International Baccalaureate', grades: [['7', 56], ['6', 48], ['5', 40], ['4', 32], ['3', 24], ['2', 16], ['1', 12]] },
  { id: 'ib-sl', label: 'IB Standard Level subject', short: 'IB SL', group: 'International Baccalaureate', grades: [['7', 28], ['6', 24], ['5', 20], ['4', 16], ['3', 12], ['2', 8], ['1', 6]] },
  { id: 'ib-tok', label: 'IB Theory of Knowledge', short: 'IB TOK', group: 'International Baccalaureate', grades: [['A', 12], ['B', 10], ['C', 8], ['D', 6], ['E', 4]] },
  { id: 'ib-ee', label: 'IB Extended Essay', short: 'IB Extended Essay', group: 'International Baccalaureate', grades: [['A', 12], ['B', 10], ['C', 8], ['D', 6], ['E', 4]] },
  // Practical and performance grades (ABRSM, RSL, MTB rows); theory grades are worth less
  { id: 'music8', label: 'Music performance grade 8', short: 'Music grade 8', group: 'Music exams', grades: [['Distinction', 30], ['Merit', 27], ['Pass', 24]] },
  { id: 'music7', label: 'Music performance grade 7', short: 'Music grade 7', group: 'Music exams', grades: [['Distinction', 16], ['Merit', 14], ['Pass', 12]] },
  { id: 'music6', label: 'Music performance grade 6', short: 'Music grade 6', group: 'Music exams', grades: [['Distinction', 12], ['Merit', 10], ['Pass', 8]] },
]

/** Access to HE Diploma: 45 graded credits. This reproduces all 136 grade profiles in the 2027 table. */
export const ACCESS_CREDITS = 45
export const accessPoints = (distinction: number, merit: number, pass: number): number =>
  Math.round(((3 * distinction + 2 * merit + pass) * 16) / 15)

/** 2026-entry IB values, for the note on what changed: HL and SL grades 5 to 1 only */
export const IB_2026: Record<'ib-hl' | 'ib-sl', Record<string, number>> = {
  'ib-hl': { '7': 56, '6': 48, '5': 32, '4': 24, '3': 12, '2': 0, '1': 0 },
  'ib-sl': { '7': 28, '6': 24, '5': 16, '4': 12, '3': 6, '2': 0, '1': 0 },
}

export const qualById = (id: QualId): TariffQual => QUALS.find((q) => q.id === id) ?? QUALS[0]

export function pointsFor(id: QualId, grade: string): number {
  return qualById(id).grades.find(([g]) => g === grade)?.[1] ?? 0
}

export interface Entry { qual: QualId; grade: string }

/** Total Tariff points for every entry, plus the best three A levels where more than three are entered. */
export function tariffTotal(entries: Entry[]): { total: number; aLevelCount: number; bestThreeALevels: number } {
  const total = entries.reduce((s, e) => s + pointsFor(e.qual, e.grade), 0)
  const aLevels = entries.filter((e) => e.qual === 'alevel').map((e) => pointsFor('alevel', e.grade)).sort((a, b) => b - a)
  return { total, aLevelCount: aLevels.length, bestThreeALevels: aLevels.slice(0, 3).reduce((s, p) => s + p, 0) }
}

const A_LEVEL = qualById('alevel').grades
const gradeOrder = (g: string) => A_LEVEL.findIndex(([x]) => x === g)

/** Every three-A-level grade profile (A*A*A* down to EEE) with its points, best first. */
export function threeGradeProfiles(): { profile: string; points: number }[] {
  const out: { profile: string; points: number }[] = []
  for (let i = 0; i < A_LEVEL.length; i++)
    for (let j = i; j < A_LEVEL.length; j++)
      for (let k = j; k < A_LEVEL.length; k++)
        out.push({ profile: A_LEVEL[i][0] + A_LEVEL[j][0] + A_LEVEL[k][0], points: A_LEVEL[i][1] + A_LEVEL[j][1] + A_LEVEL[k][1] })
  return out.sort((a, b) => b.points - a.points || gradeOrder(a.profile[0]) - gradeOrder(b.profile[0]))
}

/** The usual way a points total is written as three A levels: grades no more than one apart (128 = ABB). */
export function evenProfile(points: number): string | null {
  const p = threeGradeProfiles().find((x) => x.points === points && spread(x.profile) <= 1)
  return p ? p.profile : null
}

function letters(profile: string): string[] {
  return profile.match(/A\*|[A-E]/g) ?? []
}
function spread(profile: string): number {
  const idx = letters(profile).map(gradeOrder)
  return Math.max(...idx) - Math.min(...idx)
}

/** All three-A-level profiles that add up to exactly `points`, e.g. 120: A*AE, A*BD, A*CC, AAD, ABC, BBB. */
export function profilesFor(points: number): string[] {
  return threeGradeProfiles().filter((x) => x.points === points).map((x) => x.profile)
}

/** The best three-grade profile whose points are at or below `points` (136 -> AAB, 130 -> ABB). */
export function aLevelEquivalent(points: number): { profile: string; points: number } | null {
  const even = threeGradeProfiles().filter((x) => spread(x.profile) <= 1)
  return even.find((x) => x.points <= points) ?? null
}

/** Typical offers written as points, with the grades they stand for. */
export const COMMON_OFFERS = [96, 104, 112, 120, 128, 136, 144, 152]

/**
 * The lowest EPQ grade and the lowest AS grade that would each close a gap of `gap` points on
 * their own. Either is null when even the top grade (EPQ A* 28, AS A 20) falls short.
 */
export function topUpFor(gap: number): { epq: [string, number] | null; as: [string, number] | null } {
  const lowest = (id: QualId) => [...qualById(id).grades].reverse().find(([, p]) => p >= gap) ?? null
  return gap > 0 ? { epq: lowest('epq'), as: lowest('as') } : { epq: null, as: null }
}

/** HTML table: three-A-level totals from 168 to 48 with every grade mix that reaches each one. */
export function threeALevelTableHtml(): string {
  const totals = [...new Set(threeGradeProfiles().map((x) => x.points))].sort((a, b) => b - a)
  const rows = totals.map((t) => {
    const all = profilesFor(t)
    const usual = evenProfile(t)
    const others = all.filter((p) => p !== usual)
    return `<tr><td>${t}</td><td>${usual ?? '&ndash;'}</td><td>${others.length ? others.join(', ') : '&ndash;'}</td></tr>`
  })
  return `<table><thead><tr><th>UCAS points</th><th>Usually written as</th><th>Other three-grade mixes with the same total</th></tr></thead><tbody>${rows.join('')}</tbody></table>`
}

/** HTML tables of the Tariff values used by the calculator, one row per qualification. */
export function tariffValuesTableHtml(): string {
  const row = (q: TariffQual) => `<tr><td>${q.label}</td><td>${q.grades.map(([g, p]) => `${g} ${p}`).join(', ')}</td></tr>`
  return `<table><thead><tr><th>Qualification</th><th>Grade and Tariff points, ${ENTRY_YEAR} entry</th></tr></thead><tbody>${QUALS.map(row).join('')}</tbody></table>`
}
