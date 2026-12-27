import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// Statutory Sick Pay 2026/27: the lower of the flat rate and 80% of normal weekly earnings, for up to 28 weeks
const SSP_WEEKLY = 123.25
const SSP_EARNINGS_SHARE = 0.8
const SSP_MAX_WEEKS = 28

// Published quotes, not a model: Drewberry, October 2026. £1,500 a month to age 65, 8-week wait, non-smoker, own occupation
const SAMPLE_QUOTES = [
  { age: 25, office: '£17.92', manual: '£30.85' },
  { age: 35, office: '£24.05', manual: '£45.74' },
  { age: 45, office: '£38.04', manual: '£67.05' },
]

function calculate(salary: number, coverPct: number, deferredWeeks: number, employee: boolean) {
  const annualCover = salary * coverPct / 100
  const sspWeekly = employee ? Math.min(SSP_WEEKLY, (salary / 52) * SSP_EARNINGS_SHARE) : 0
  const sspWeeks = Math.min(deferredWeeks, SSP_MAX_WEEKS)
  return { monthlyCover: annualCover / 12, annualCover, sspWeekly, sspWeeks, sspTotal: sspWeekly * sspWeeks }
}

export default function IncomeProtectionCalculator() {
  const [salary, setSalary] = useState('40000')
  const [cover, setCover] = useState('60')
  const [deferred, setDeferred] = useState('13')
  const [retire, setRetire] = useState('67')
  const [age, setAge] = useState('35')
  const [work, setWork] = useState('employee')
  const [quote, setQuote] = useState('')

  const s = Math.max(0, parseFloat(salary.replace(/[£,\s]/g, '')) || 0)
  const q = Math.max(0, parseFloat(quote.replace(/[£,\s]/g, '')) || 0)
  const weeks = parseInt(deferred)
  // NaN while a box is blank: no term is shown then
  const years = parseInt(retire) - parseInt(age)
  const result = useMemo(() => calculate(s, parseFloat(cover), weeks, work === 'employee'), [s, cover, weeks, work])
  const totalPremiums = q * 12 * years

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Annual Salary</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={salary} onChange={(e) => setSalary(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Annual Salary" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Cover Level (%)</label><select value={cover} onChange={(e) => setCover(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Cover Level (%)"><option value="50">50%</option><option value="60">60% (typical)</option><option value="70">70%</option></select></div>
        <div><label className="block text-sm font-medium mb-2">Deferred Period</label><select value={deferred} onChange={(e) => setDeferred(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Deferred Period"><option value="4">4 weeks</option><option value="8">8 weeks</option><option value="13">13 weeks</option><option value="26">26 weeks</option><option value="52">52 weeks</option></select></div>
        <div><label className="block text-sm font-medium mb-2">Your Age</label><input type="number" min="18" max="64" value={age} onChange={(e) => setAge(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Your Age" /></div>
        <div><label className="block text-sm font-medium mb-2">Cover Until Age</label><input type="number" min="55" max="70" value={retire} onChange={(e) => setRetire(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Cover Until Age" /></div>
        <div><label className="block text-sm font-medium mb-2">Your Work</label><select value={work} onChange={(e) => setWork(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Your Work"><option value="employee">Employee</option><option value="self">Self-employed</option></select></div>
        <div className="col-span-2"><label className="block text-sm font-medium mb-2">A quote you have been given (£ a month, optional)</label><input type="text" inputMode="decimal" value={quote} onChange={(e) => setQuote(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="A quote you have been given (£ a month, optional)" /></div>
      </div>

      {!(years > 0) && <p className="text-sm text-muted-foreground" role="status">Enter your age, and a higher Cover Until Age, to see how long the cover runs.</p>}
      {s > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Monthly Benefit (if you can't work)</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.monthlyCover)}</p>
            <p className="text-sm text-muted-foreground mt-1">{cover}% of salary &middot; Pays after {deferred} weeks</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Annual Benefit</p><p className="text-lg font-bold">{formatCurrency(result.annualCover)}</p></div>
            {years > 0 && <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Cover Duration</p><p className="text-lg font-bold">{years} {years === 1 ? 'year' : 'years'}</p></div>}
            {q > 0 && years > 0 && (
              <>
                <div className="rounded-xl bg-destructive/10 p-4 text-center"><p className="text-xs text-muted-foreground">Total premiums to age {parseInt(retire)}, if the price never changes</p><p className="text-lg font-bold text-destructive">{formatCurrency(totalPremiums)}</p></div>
                <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">That equals</p><p className="text-lg font-bold">{(totalPremiums / result.monthlyCover).toFixed(1)} months of benefit</p></div>
              </>
            )}
          </div>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-3">
            {work === 'employee'
              ? <p>While you wait: Statutory Sick Pay of {formatCurrency(result.sspWeekly)} a week, {formatCurrency(result.sspTotal)} over {result.sspWeeks} weeks before tax.{weeks > SSP_MAX_WEEKS && ` It stops after ${SSP_MAX_WEEKS} weeks, so ${weeks - SSP_MAX_WEEKS} weeks of the wait have no sick pay.`} Your contract may pay more.</p>
              : <p>While you wait: self-employed people get no Statutory Sick Pay, so savings must cover {deferred} weeks. You may be able to claim New Style Employment and Support Allowance.</p>}
            <p>Real quotes to compare with, a month, for £1,500 a month to age 65 after an 8-week wait:</p>
            <table className="w-full text-sm">
              <thead><tr className="border-b border-border"><th className="text-left py-2 font-medium">Age</th><th className="text-right py-2 font-medium">Accountant</th><th className="text-right py-2 font-medium">Plumber</th></tr></thead>
              <tbody>{SAMPLE_QUOTES.map((r) => <tr key={r.age} className="border-b border-border/50"><td className="py-1.5">{r.age}</td><td className="text-right tabular-nums">{r.office}</td><td className="text-right tabular-nums">{r.manual}</td></tr>)}</tbody>
            </table>
            <p>Healthy non-smokers, own occupation cover, fixed price (Drewberry, October 2026). Your health, job, wait and end age change the price.</p>
          </div>
        </div>
      )}
    </div>
  )
}
