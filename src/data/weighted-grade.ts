/**
 * Weighted average and "what do I need on the rest" maths for the weighted grade calculator,
 * shared with its page copy so the worked example cannot drift from the tool.
 *
 * Each component carries a weight (any units: percentages, credits) and a mark out of 100,
 * or no mark yet. The overall mark is sum(mark x weight) / sum(weight). With some marks still
 * to come, the mark needed on the rest is (target x total weight - marks so far) / weight left:
 * the single average that, scored across every component still to come, lands exactly on the
 * target. Class boundaries come from degree-classification.ts (70 / 60 / 50 / 40).
 */
import { HONOURS_BANDS, classify } from './degree-classification'

export interface Component { name: string; weight: number; mark: number | null }

export type NeedStatus = 'complete' | 'secured' | 'possible' | 'unreachable'

export interface Need { target: number; mark: number | null; status: NeedStatus }

export interface WeightedSummary {
  totalWeight: number
  doneWeight: number
  remainingWeight: number
  /** Average of the marks entered so far, on their own weights */
  averageSoFar: number | null
  /** Overall mark if every component is in (null while marks are missing) */
  final: number | null
  /** Overall mark with 0 and with 100 on everything still to come */
  floor: number
  ceiling: number
}

export function summarise(items: Component[]): WeightedSummary {
  const valid = items.filter((c) => c.weight > 0)
  const totalWeight = valid.reduce((s, c) => s + c.weight, 0)
  const done = valid.filter((c) => c.mark !== null)
  const doneWeight = done.reduce((s, c) => s + c.weight, 0)
  const doneSum = done.reduce((s, c) => s + (c.mark as number) * c.weight, 0)
  const remainingWeight = totalWeight - doneWeight
  return {
    totalWeight,
    doneWeight,
    remainingWeight,
    averageSoFar: doneWeight > 0 ? doneSum / doneWeight : null,
    final: totalWeight > 0 && remainingWeight === 0 ? doneSum / totalWeight : null,
    floor: totalWeight > 0 ? doneSum / totalWeight : 0,
    ceiling: totalWeight > 0 ? (doneSum + 100 * remainingWeight) / totalWeight : 0,
  }
}

/** Average needed across the components still to come to finish exactly on `target`. */
export function markNeeded(items: Component[], target: number): Need {
  const s = summarise(items)
  if (s.totalWeight <= 0 || s.remainingWeight <= 0) return { target, mark: null, status: 'complete' }
  const mark = (target * s.totalWeight - s.floor * s.totalWeight) / s.remainingWeight
  const status: NeedStatus = mark <= 0 ? 'secured' : mark > 100 ? 'unreachable' : 'possible'
  return { target, mark, status }
}

/**
 * Raw marks, for the "Raw marks" tab (formerly exam-score-calculator, merged December 2026).
 *
 * Each paper has the marks scored, or null while it is still to sit, and its maximum. Marks
 * are added straight up, which is how a board totals papers that are not scaled (AQA Chemistry
 * 7405: 105 + 105 + 90 = 300, every paper x1, grade boundaries set on that total). Where a board
 * scales components first, the reader enters scaled marks or uses the weights tab.
 */
export interface Paper { name: string; scored: number | null; outOf: number }

export interface RawSummary {
  totalOutOf: number
  doneOutOf: number
  remainingOutOf: number
  scoredSoFar: number
  /** Percentage on the papers marked so far (null before any mark) */
  pctSoFar: number | null
  /** Overall percentage once every paper has a mark (null while any is still to sit) */
  finalPct: number | null
}

export function rawSummary(papers: Paper[]): RawSummary {
  const valid = papers.filter((p) => p.outOf > 0)
  const totalOutOf = valid.reduce((s, p) => s + p.outOf, 0)
  const done = valid.filter((p) => p.scored !== null)
  const doneOutOf = done.reduce((s, p) => s + p.outOf, 0)
  const scoredSoFar = done.reduce((s, p) => s + Math.min(p.outOf, Math.max(0, p.scored as number)), 0)
  const remainingOutOf = totalOutOf - doneOutOf
  return {
    totalOutOf,
    doneOutOf,
    remainingOutOf,
    scoredSoFar,
    pctSoFar: doneOutOf > 0 ? (scoredSoFar / doneOutOf) * 100 : null,
    finalPct: totalOutOf > 0 && remainingOutOf === 0 ? (scoredSoFar / totalOutOf) * 100 : null,
  }
}

export interface RawNeed {
  /** Target as a mark out of the total (may be fractional when set as a percentage) */
  targetMarks: number
  /** Whole marks still needed across the papers to come, rounded up */
  marks: number | null
  /** Those marks as a percentage of the marks still available */
  pctOfRemaining: number | null
  status: NeedStatus
}

/**
 * Whole marks needed on the papers still to sit to reach `targetMarks` out of the total.
 * Rounded up, because a fraction of a mark short is still short: 70% of 255 is 178.5, so 179.
 * The small allowance stops float noise (0.7 x 300 = 210.00000000000003) adding a mark.
 */
export function rawMarksNeeded(papers: Paper[], targetMarks: number): RawNeed {
  const s = rawSummary(papers)
  if (s.totalOutOf <= 0 || s.remainingOutOf <= 0) return { targetMarks, marks: null, pctOfRemaining: null, status: 'complete' }
  const marks = Math.ceil(targetMarks - s.scoredSoFar - 1e-9)
  const status: NeedStatus = marks <= 0 ? 'secured' : marks > s.remainingOutOf ? 'unreachable' : 'possible'
  return { targetMarks, marks, pctOfRemaining: (marks / s.remainingOutOf) * 100, status }
}

/** A target given as a percentage of the total, in marks: 70% of 300 = 210. */
export const targetMarksFromPct = (targetPct: number, totalOutOf: number) => (targetPct / 100) * totalOutOf

/** The four honours boundaries as targets: First 70, 2:1 60, 2:2 50, Third 40. */
export const CLASS_TARGETS = HONOURS_BANDS.map((b) => ({ label: b.short, mark: b.min }))

export { classify }

/** Marks to at most two decimals for copy: 70.67, 48.8, 4 */
export const pct = (n: number) => (Math.round(n * 100) / 100).toFixed(2).replace(/0+$/, '').replace(/\.$/, '')
