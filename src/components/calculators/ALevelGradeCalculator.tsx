import { useState } from 'react'
import CalcTabs from '@/components/CalcTabs'
import ALevelFromGcse from './ALevelFromGcse'

const UCAS_POINTS: Record<string, number> = { 'A*': 56, 'A': 48, 'B': 40, 'C': 32, 'D': 24, 'E': 16 }
const GRADES = Object.keys(UCAS_POINTS)
const rank = (g: string) => GRADES.indexOf(g)

// Three-grade offers from the top of the scale down. These are grade profiles only, not a claim
// about which universities ask for them: offers are set course by course (UCAS), and the page
// copy cites the few that were checked at source (Oxford, Cambridge, December 2026).
const GRADE_OFFERS = ['A*A*A', 'A*AA', 'AAA', 'AAB', 'ABB', 'BBB', 'BBC', 'BCC', 'CCC', 'CCD', 'CDD', 'DDD']

const split = (profile: string) => profile.match(/A\*|[A-E]/g) ?? []

/**
 * A grade offer is met grade by grade, not on points: A*BC is 128 points like ABB but misses an
 * ABB offer because the C is below a B. With both lists sorted best first, the offer is met when
 * each of the best three grades is at least the offer grade in the same position.
 */
export function meetsOffer(best3: string[], offer: string): boolean {
  const want = split(offer)
  if (best3.length < want.length) return false
  return want.every((g, i) => rank(best3[i]) <= rank(g))
}

function GradesAndOffers() {
  const [grades, setGrades] = useState<string[]>(['A', 'B', 'B'])

  const addGrade = () => setGrades([...grades, 'C'])
  const removeGrade = (i: number) => setGrades(grades.filter((_, idx) => idx !== i))
  const updateGrade = (i: number, g: string) => setGrades(grades.map((v, idx) => idx === i ? g : v))

  const points = (g: string) => UCAS_POINTS[g] || 0
  // Best three grades, the usual basis for offers
  const best3 = [...grades].sort((a, b) => points(b) - points(a)).slice(0, 3)
  const best3Points = best3.reduce((s, g) => s + points(g), 0)
  // Every grade entered, for offers made in tariff points
  const totalPoints = grades.reduce((s, g) => s + points(g), 0)
  const hasThree = grades.length >= 3
  const highestMet = hasThree ? GRADE_OFFERS.find((o) => meetsOffer(best3, o)) : undefined
  const sameUcasNotMet = hasThree ? GRADE_OFFERS.find((o) => !meetsOffer(best3, o) && split(o).reduce((s, g) => s + points(g), 0) <= best3Points) : undefined
  const offerLine = !hasThree
    ? 'Add at least three A-levels to compare with grade offers'
    : highestMet ? `Meets a grade offer of ${highestMet} or lower` : `Below a grade offer of ${GRADE_OFFERS[GRADE_OFFERS.length - 1]}`

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between"><h3 className="text-sm font-semibold">A-Level Grades</h3><button onClick={addGrade} className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium">+ Add</button></div>
      <div className="flex flex-wrap gap-2">
        {grades.map((g, i) => (
          <div key={i} className="flex items-center gap-1">
            <select value={g} onChange={(e) => updateGrade(i, e.target.value)} aria-label={`A-level ${i + 1} grade`} className="rounded-lg border border-input bg-background px-3 py-2 font-medium focus:outline-none focus:ring-2 focus:ring-ring">
              {Object.entries(UCAS_POINTS).map(([gr, pts]) => <option key={gr} value={gr}>{gr} ({pts} pts)</option>)}
            </select>
            <button onClick={() => removeGrade(i)} aria-label={`Remove A-level ${i + 1}`} className="px-1.5 py-2 rounded-lg bg-muted hover:bg-destructive/10 text-xs">x</button>
          </div>
        ))}
      </div>

      <div className="space-y-4 animate-fade-in-up" aria-live="polite">
        <div className="rounded-2xl bg-primary/10 p-6 text-center">
          <p className="text-sm text-muted-foreground">{hasThree ? 'Best three grades' : 'Grades entered'}</p>
          {best3.length > 0 && <p className="text-4xl font-bold text-primary mt-1">{best3.join('')}</p>}
          <p className="text-lg font-semibold mt-1">{best3Points} UCAS points</p>
          <p className="text-sm text-muted-foreground mt-1">{offerLine}</p>
        </div>
        {sameUcasNotMet && (
          <div className="rounded-xl bg-orange-100 dark:bg-orange-950 p-4 text-sm text-orange-800 dark:text-orange-300">
            {best3.join('')} has at least as many UCAS points as {sameUcasNotMet} ({split(sameUcasNotMet).reduce((s, g) => s + points(g), 0)}) but does not meet an offer of {sameUcasNotMet}, because grade offers are read grade by grade, unless the university says it accepts that mix. An offer of the same number of UCAS points would be met.
          </div>
        )}
        {grades.length > 3 && (
          <div className="rounded-xl bg-muted/50 p-4 text-center text-sm">
            <p className="text-muted-foreground">All {grades.length} A-levels together</p>
            <p className="text-xl font-bold">{totalPoints} UCAS points</p>
            <p className="text-xs text-muted-foreground mt-1">Relevant only where an offer is made in tariff points and counts every A-level; grade offers such as ABB look at your best three.</p>
          </div>
        )}
        <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
          <p className="font-medium text-foreground">Grade offers</p>
          <div className="flex flex-wrap gap-2 mt-2">
            {GRADE_OFFERS.map((o) => {
              const met = hasThree && meetsOffer(best3, o)
              return (
                <span key={o} className={`px-2 py-1 rounded text-xs ${met ? 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300' : 'bg-muted'}`}>
                  {o} {met ? 'met' : 'not met'}
                </span>
              )
            })}
          </div>
          <p className="mt-3 font-medium text-foreground">UCAS points</p>
          <div className="flex flex-wrap gap-3 mt-1">{Object.entries(UCAS_POINTS).map(([g, p]) => <span key={g} className="px-2 py-1 rounded bg-muted text-xs">{g} = {p}</span>)}</div>
          <p className="mt-2">Each university sets its own offer for each course, in grades or in UCAS points, often with a grade in a named subject. Check the course page or the UCAS course search.</p>
        </div>
      </div>
    </div>
  )
}

export default function ALevelGradeCalculator() {
  return (
    <CalcTabs
      label="A-level grade tools"
      tabs={[
        { id: 'grades', label: 'Grades and offers', render: () => <GradesAndOffers /> },
        { id: 'from-gcse', label: 'From GCSE results', render: () => <ALevelFromGcse /> },
      ]}
    />
  )
}
