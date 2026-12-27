import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

type Place = 'gb' | 'ni'

// Great Britain: gov.uk/driving-test-cost and gov.uk/driving-licence-fees (online fee).
// Northern Ireland: nidirect.gov.uk/articles/driving-test-fees and /articles/cost-driving-licence.
const FEES: Record<Place, { provisional: number; theory: number; practical: number; practicalWeekend: number }> = {
  gb: { provisional: 34, theory: 23, practical: 62, practicalWeekend: 75 },
  ni: { provisional: 62.5, theory: 23, practical: 65, practicalWeekend: 95 },
}
const AVERAGE_HOURS = 45 // DVSA research

function calculate(place: Place, hours: number, rate: number, isWeekend: boolean, hasProvisional: boolean, passedTheory: boolean, theoryTests: number, practicalTests: number) {
  const fees = FEES[place]
  const provisional = hasProvisional ? 0 : fees.provisional
  const theory = passedTheory ? 0 : fees.theory * theoryTests
  const practical = (isWeekend ? fees.practicalWeekend : fees.practical) * practicalTests
  const lessonCost = hours * rate
  return { provisional, theory, practical, lessonCost, total: provisional + theory + practical + lessonCost }
}

export default function DrivingTestCostCalculator() {
  const [lessons, setLessons] = useState(String(AVERAGE_HOURS))
  const [rate, setRate] = useState('38')
  const [weekend, setWeekend] = useState(false)
  const [hasProv, setHasProv] = useState(false)
  const [passedTheory, setPassedTheory] = useState(false)
  const [place, setPlace] = useState<Place>('gb')
  const [theoryTests, setTheoryTests] = useState('1')
  const [practicalTests, setPracticalTests] = useState('1')

  // Negative entries count as zero, so a stray minus sign cannot take money off the fixed fees.
  const l = Math.max(0, parseFloat(lessons) || 0)
  const r = Math.max(0, parseFloat(rate) || 0)
  const t = Number(theoryTests)
  const p = Number(practicalTests)
  const result = useMemo(() => calculate(place, l, r, weekend, hasProv, passedTheory, t, p), [place, l, r, weekend, hasProv, passedTheory, t, p])
  const fees = FEES[place]
  const selectClass = 'w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring'
  const counts = ['1', '2', '3', '4', '5', '6']

  return (
    <div className="space-y-6">
      <div>
        <p id="dtc-place" className="block text-sm font-medium mb-2">Where will you take your tests?</p>
        <div role="group" aria-labelledby="dtc-place" className="grid grid-cols-2 gap-2">
          <button type="button" aria-pressed={place === 'gb'} onClick={() => setPlace('gb')} className={`px-3 py-3 rounded-xl text-sm font-medium border ${place === 'gb' ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border'}`}>England, Scotland &amp; Wales</button>
          <button type="button" aria-pressed={place === 'ni'} onClick={() => setPlace('ni')} className={`px-3 py-3 rounded-xl text-sm font-medium border ${place === 'ni' ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border'}`}>Northern Ireland</button>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">Hours of Lessons</label><input type="number" min="0" max="100" value={lessons} onChange={(e) => setLessons(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Hours of Lessons" /><p className="text-xs text-muted-foreground mt-1">Learners average about {AVERAGE_HOURS} hours of lessons plus private practice (DVSA research)</p></div>
        <div><label className="block text-sm font-medium mb-2">Lesson Rate (£/hour)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="number" min="0" step="1" value={rate} onChange={(e) => setRate(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Lesson Rate (£/hour)" /></div><p className="text-xs text-muted-foreground mt-1">Half of instructors in Great Britain charge £36 to £40 (DVSA survey, October 2025)</p></div>
        {!passedTheory && <div><label className="block text-sm font-medium mb-2">Theory Tests Taken</label><select value={theoryTests} onChange={(e) => setTheoryTests(e.target.value)} className={selectClass} aria-label="Theory Tests Taken">{counts.map((n) => <option key={n} value={n}>{n}</option>)}</select></div>}
        <div><label className="block text-sm font-medium mb-2">Practical Tests Taken</label><select value={practicalTests} onChange={(e) => setPracticalTests(e.target.value)} className={selectClass} aria-label="Practical Tests Taken">{counts.map((n) => <option key={n} value={n}>{n}</option>)}</select><p className="text-xs text-muted-foreground mt-1">You pay the full fee again for each retest. Add any extra lessons to the hours.</p></div>
      </div>
      <div className="space-y-2">
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={hasProv} onChange={(e) => setHasProv(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Already have provisional licence</span></label>
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={passedTheory} onChange={(e) => setPassedTheory(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Already passed theory test</span></label>
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={weekend} onChange={(e) => setWeekend(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Evening, weekend or bank holiday practical test (+£{fees.practicalWeekend - fees.practical})</span></label>
      </div>

      <div className="space-y-4 animate-fade-in-up">
        <div className="rounded-2xl bg-primary/10 p-6 text-center">
          <p className="text-sm text-muted-foreground">Total Estimated Cost</p>
          <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.total)}</p>
        </div>
        <table className="w-full text-sm">
          <tbody>
            {result.provisional > 0 && <tr className="border-b border-border/50"><td className="py-2">Provisional Licence</td><td className="text-right tabular-nums">{formatCurrency(result.provisional)}</td></tr>}
            {result.theory > 0 && <tr className="border-b border-border/50"><td className="py-2">Theory Test{t > 1 ? ` (${t} x ${formatCurrency(fees.theory)})` : ''}</td><td className="text-right tabular-nums">{formatCurrency(result.theory)}</td></tr>}
            <tr className="border-b border-border/50"><td className="py-2">Practical Test{weekend ? ' (evening or weekend)' : ''}{p > 1 ? ` (${p} x ${formatCurrency(weekend ? fees.practicalWeekend : fees.practical)})` : ''}</td><td className="text-right tabular-nums">{formatCurrency(result.practical)}</td></tr>
            <tr className="border-b border-border/50"><td className="py-2">Driving Lessons ({l} hours x {formatCurrency(r)})</td><td className="text-right tabular-nums">{formatCurrency(result.lessonCost)}</td></tr>
            <tr className="font-semibold"><td className="py-2">Total</td><td className="text-right tabular-nums text-primary">{formatCurrency(result.total)}</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  )
}
