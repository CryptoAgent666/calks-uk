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

/** The four honours boundaries as targets: First 70, 2:1 60, 2:2 50, Third 40. */
export const CLASS_TARGETS = HONOURS_BANDS.map((b) => ({ label: b.short, mark: b.min }))

export { classify }

/** Marks to at most two decimals for copy: 70.67, 48.8, 4 */
export const pct = (n: number) => (Math.round(n * 100) / 100).toFixed(2).replace(/0+$/, '').replace(/\.$/, '')
