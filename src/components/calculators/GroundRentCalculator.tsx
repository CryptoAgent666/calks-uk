import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import CalcTabs from '@/components/CalcTabs'
import WholeYears from '@/components/WholeYears'
import { RPI_YEARS, RPI_LATEST, RPI_LATEST_LABEL, MONTH_NAMES, rpiFor, rpiReview } from '@/data/rpi-monthly'

const DOUBLING_PERIODS = [10, 15, 20, 25, 33]
// Proposed cap on ground rent under existing leases: Commonhold and Leasehold Reform Bill, introduced
// 19 November 2026. Not law; the government plans it to start six months after Royal Assent (expected
// 2028), with the rent falling to a peppercorn after 40 years. (The Housing Act 1988 assured tenancy
// test at £250/£1,000 no longer applies to leases over 21 years: Renters' Rights Act 2025 s31, from
// 27 December 2025.)
const PROPOSED_CAP = 250
const MAX_TABLE_ROWS = 30

type Band = { from: number; to: number; startRent: number; endRent: number; total: number; cumulative: number }

function calculate(currentRent: number, escalation: string, escalationRate: number, doublingPeriod: number, yearsRemaining: number, reviewEvery: number, nextIncrease: number | null) {
  const years = Math.max(0, Math.floor(yearsRemaining))
  const limit = PROPOSED_CAP
  // RPI or fixed % clauses usually review every few years: the rent stays flat between reviews and
  // then rises by the compound increase since the last review. 1 = a rise every year.
  const review = Math.max(1, Math.floor(reviewEvery) || 1)
  const indexed = escalation === 'rpi' || escalation === 'percentage'
  // The first change comes after `nextIncrease` years (null = not given: a full period from today;
  // 0 = due now), then one every period
  const step = escalation === 'doubling' ? doublingPeriod : review
  const first = nextIncrease ?? step
  const factor = escalation === 'doubling' ? 2 : Math.pow(1 + escalationRate / 100, review)
  const changesAfter = (y: number) => escalation !== 'fixed' && y >= first && (y - first) % step === 0
  // Rows group the years between rent changes (doubling, or reviews of 5 years or more), the whole
  // term (fixed) or 10-year blocks
  const rowPerChange = escalation === 'doubling' || (indexed && review >= 5)
  const blockLength = escalation === 'fixed' ? Math.max(years, 1) : 10

  const bands: Band[] = []
  // An increase that is due now counts from year 1
  let rent = changesAfter(0) ? currentRent * factor : currentRent
  let cumulative = 0
  let firstYearOverLimit = 0
  let bandStart = 1
  let bandStartRent = rent
  let bandTotal = 0
  let finalRent = rent

  for (let y = 1; y <= years; y++) {
    if (!firstYearOverLimit && rent > limit) firstYearOverLimit = y
    bandTotal += rent
    cumulative += rent
    finalRent = rent
    const rowEnds = rowPerChange ? changesAfter(y) : y - bandStart + 1 === blockLength
    if (rowEnds || y === years) {
      bands.push({ from: bandStart, to: y, startRent: bandStartRent, endRent: rent, total: bandTotal, cumulative })
    }
    // Escalation applies from the following year; an RPI or % review applies the compound
    // increase for the whole review period
    if (changesAfter(y)) rent *= factor
    if (rowEnds) {
      bandStart = y + 1
      bandStartRent = rent
      bandTotal = 0
    }
  }

  const average = years > 0 ? cumulative / years : 0
  const overLimitNow = currentRent > limit
  const isDoubling = escalation === 'doubling'

  return { bands, total: cumulative, average, finalRent, years, limit, overLimitNow, firstYearOverLimit, isDoubling }
}

const inputClass = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'

function MonthPicker({ label, year, month, onYear, onMonth }: { label: string; year: number; month: number; onYear: (y: number) => void; onMonth: (m: number) => void }) {
  return (
    <fieldset>
      <legend className="block text-sm font-medium mb-2">{label}</legend>
      <div className="grid grid-cols-2 gap-2">
        <select value={month} onChange={(e) => onMonth(Number(e.target.value))} className={inputClass} aria-label={`${label}: month`}>
          {MONTH_NAMES.map((m, i) => <option key={m} value={i} disabled={rpiFor(year, i) === null}>{m}</option>)}
        </select>
        <select value={year} onChange={(e) => onYear(Number(e.target.value))} className={inputClass} aria-label={`${label}: year`}>
          {[...RPI_YEARS].reverse().map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>
    </fieldset>
  )
}

/** Checks one RPI review: the rent fixed at a past month, moved by the published index. */
function RpiReview() {
  const [rent, setRent] = useState('250')
  const [base, setBase] = useState({ year: 2001, month: 0 })
  const [review, setReview] = useState({ year: 2026, month: 0 })
  const [demanded, setDemanded] = useState('')

  const r = Math.max(0, parseFloat(rent.replace(/[£,\s]/g, '')) || 0)
  const asked = Math.max(0, parseFloat(demanded.replace(/[£,\s]/g, '')) || 0)
  // Switching to the current year keeps the month inside the published figures
  const withYear = (m: { year: number; month: number }, year: number) => ({ year, month: rpiFor(year, m.month) === null ? RPI_LATEST.month : m.month })
  const result = useMemo(() => rpiReview(r, base, review), [r, base, review])
  const diff = result ? asked - result.newRent : 0

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="gr-old" className="block text-sm font-medium mb-2">Rent before the review (£ a year)</label>
          <input id="gr-old" type="text" inputMode="decimal" value={rent} onChange={(e) => setRent(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor="gr-asked" className="block text-sm font-medium mb-2">Rent you are asked to pay (optional)</label>
          <input id="gr-asked" type="text" inputMode="decimal" value={demanded} onChange={(e) => setDemanded(e.target.value)} placeholder="From the notice" className={inputClass} />
        </div>
        <MonthPicker label="RPI month when the rent was set" year={base.year} month={base.month} onYear={(y) => setBase((b) => withYear(b, y))} onMonth={(month) => setBase((b) => ({ ...b, month }))} />
        <MonthPicker label="RPI month for the review" year={review.year} month={review.month} onYear={(y) => setReview((b) => withYear(b, y))} onMonth={(month) => setReview((b) => ({ ...b, month }))} />
      </div>

      {rent.trim() === '' ? (
        <p className="text-sm text-muted-foreground" role="status">Enter the rent before the review to see the new rent.</p>
      ) : !result ? (
        <div role="alert" className="rounded-xl border border-border p-4 text-sm text-muted-foreground">The review month must be later than the month when the rent was set.</div>
      ) : (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Rent after the RPI review</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.newRent)}</p>
            <p className="text-sm text-muted-foreground mt-1">{result.increase >= 0 ? 'Up' : 'Down'} {formatCurrency(Math.abs(result.increase))} ({Math.abs(result.percent).toFixed(1)}%){result.years >= 1 && <>, or {result.perYear.toFixed(2)}% a year</>}</p>
          </div>
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-xl bg-muted/50 p-3"><p className="text-xs text-muted-foreground">RPI, {MONTH_NAMES[base.month].slice(0, 3)} {base.year}</p><p className="text-lg font-bold">{result.from.toFixed(1)}</p></div>
            <div className="rounded-xl bg-muted/50 p-3"><p className="text-xs text-muted-foreground">RPI, {MONTH_NAMES[review.month].slice(0, 3)} {review.year}</p><p className="text-lg font-bold">{result.to.toFixed(1)}</p></div>
            <div className="rounded-xl bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Multiplier</p><p className="text-lg font-bold">{result.factor.toFixed(4)}</p></div>
          </div>
          {asked > 0 && (
            <div className={`rounded-xl p-3 text-sm ${diff > 1 ? 'bg-orange-100 dark:bg-orange-950 text-orange-800 dark:text-orange-300' : 'bg-muted/50 text-muted-foreground'}`}>
              {diff > 1
                ? <p>The notice asks for {formatCurrency(diff)} a year more than this. Check which RPI months the lease names, then ask the freeholder or managing agent to show the calculation before you pay.</p>
                : <p>The rent you are asked to pay matches the RPI figure for these months, to within £1, or is below it.</p>}
            </div>
          )}
        </div>
      )}
      <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-2">
        <p>New rent = old rent × RPI at the review ÷ RPI when the rent was set. Use the two months your lease names. That may be the last figure published before each date, not the figure for the date itself.</p>
        <p>The rent and the month must belong together. If the rent has been reviewed since the lease began, enter the current rent with the month of the last review, or the original rent with the original month.</p>
        <p>The list starts in January 1987, when the index was reset to 100. If your lease quotes an older RPI figure (January 1974 = 100), divide it by 3.945 to put it on today's scale, then do the sum above by hand: old rent × RPI at the review ÷ your result.</p>
        <p>If RPI has fallen, read the clause: an upward-only review keeps the old rent. Uses the ONS all items index (CHAW) up to {RPI_LATEST_LABEL}.</p>
      </div>
    </div>
  )
}

function RentOverLease() {
  const [rent, setRent] = useState('300')
  const [escalation, setEscalation] = useState('doubling')
  const [period, setPeriod] = useState('25')
  const [rate, setRate] = useState('3')
  const [years, setYears] = useState('90')
  const [reviewEvery, setReviewEvery] = useState('1')
  const [nextIncrease, setNextIncrease] = useState('')

  const r = Math.max(0, parseFloat(rent) || 0)
  const rt = parseFloat(rate) || 0
  const p = parseInt(period) || 25
  const y = Math.min(parseInt(years) || 0, 999)
  const rv = Math.min(Math.max(parseInt(reviewEvery) || 1, 1), 99)
  // To the nearest whole year, because the projection runs year by year. Blank = not given, 0 = due now.
  const nx = nextIncrease === '' ? null : Math.min(Math.max(Math.round(parseFloat(nextIncrease)) || 0, 0), 999)
  const gap = escalation === 'doubling' ? p : rv
  const asksNext = escalation === 'doubling' || (escalation !== 'fixed' && rv > 1)
  const result = useMemo(() => calculate(r, escalation, rt, p, y, rv, asksNext ? nx : null), [r, escalation, rt, p, y, rv, asksNext, nx])
  const shownBands = result.bands.slice(0, MAX_TABLE_ROWS)
  // Blank is not 0: a rise of 0% would hide most of the cost. A typed 0 still counts
  const needsRate = (escalation === 'rpi' || escalation === 'percentage') && rate.trim() === ''
  const ask = rent.trim() === '' || needsRate

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div><label className="block text-sm font-medium mb-2">Current ground rent (£ a year)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="number" min="0" value={rent} onChange={(e) => setRent(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Current ground rent (£ a year)" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Escalation</label><select value={escalation} onChange={(e) => setEscalation(e.target.value)} className={inputClass} aria-label="Escalation"><option value="fixed">Fixed (no increase)</option><option value="doubling">Doubling</option><option value="rpi">RPI-linked (assumed rate)</option><option value="percentage">Fixed % increase a year</option></select></div>
        {escalation === 'doubling' && <div><label className="block text-sm font-medium mb-2">Doubles every</label><select value={period} onChange={(e) => setPeriod(e.target.value)} className={inputClass} aria-label="Doubling period (years)">{DOUBLING_PERIODS.map(d => <option key={d} value={d}>{d} years</option>)}</select></div>}
        {(escalation === 'rpi' || escalation === 'percentage') && <div><label className="block text-sm font-medium mb-2">{escalation === 'rpi' ? 'Assumed RPI (% a year)' : 'Annual increase (%)'}</label><input type="number" min="0" max="10" step="0.5" value={rate} onChange={(e) => setRate(e.target.value)} className={inputClass} aria-label={escalation === 'rpi' ? 'Assumed RPI (% a year)' : 'Annual increase (%)'} /></div>}
        {(escalation === 'rpi' || escalation === 'percentage') && <div><label className="block text-sm font-medium mb-2">Rent review every (years)</label><input type="number" min="1" max="99" value={reviewEvery} onChange={(e) => setReviewEvery(e.target.value)} className={inputClass} aria-label="Rent review every (years)" /><p className="text-xs text-muted-foreground mt-1">1 = a rise every year. Many leases review every 5, 10 or 25 years, with the rent flat in between.</p></div>}
        {asksNext && <div><label className="block text-sm font-medium mb-2">Years to the next increase</label><input type="number" min="0" max="999" value={nextIncrease} onChange={(e) => setNextIncrease(e.target.value)} placeholder={String(gap)} className={inputClass} aria-label="Years to the next increase" /><WholeYears value={nextIncrease} used={nx ?? 0} />{nx !== null && nx > gap && <p className="text-xs text-orange-600 mt-1" role="status">That is longer than the {gap} years between increases. Check the lease, and enter a number of years, not a date.</p>}<p className="text-xs text-muted-foreground mt-1">Count from today to the next date in the lease (0 if the increase is due now). Left blank, a full {gap} years is assumed.</p></div>}
        <div><label className="block text-sm font-medium mb-2">Years left on the lease</label><input type="number" min="1" max="999" value={years} onChange={(e) => setYears(e.target.value)} className={inputClass} aria-label="Years left on the lease" /></div>
      </div>

      {(result.overLimitNow || result.firstYearOverLimit > 0 || result.isDoubling) && (
        <div className="rounded-xl bg-orange-100 dark:bg-orange-950 p-3 text-sm text-orange-800 dark:text-orange-300 space-y-1">
          {result.overLimitNow && <p>This ground rent is above {formatCurrency(result.limit)} a year, the cap on existing leases proposed in the Commonhold and Leasehold Reform Bill (introduced 19 November 2026). The Bill is not law: if it passes, the cap is planned to start six months after Royal Assent, expected in 2028, and the rent would fall to a peppercorn after 40 years.</p>}
          {!result.overLimitNow && result.firstYearOverLimit > 0 && <p>On this escalation the rent passes {formatCurrency(result.limit)} a year in year {result.firstYearOverLimit}, above the cap proposed in the Commonhold and Leasehold Reform Bill (not law; planned from 2028 if the Bill passes).</p>}
          {result.isDoubling && <p>Doubling clauses are the escalation most often treated as onerous by lenders and buyers, and can make a flat hard to mortgage or sell.</p>}
        </div>
      )}

      {ask && <p className="text-sm text-muted-foreground" role="status">Enter the {needsRate ? `${rent.trim() === '' ? 'current ground rent and the ' : ''}yearly increase` : 'current ground rent'} to see the total over the lease.</p>}
      {!ask && result.years > 0 && result.bands.length > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-destructive/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Total ground rent over the remaining {result.years} years</p>
            <p className="text-3xl font-bold text-destructive mt-1">{formatCurrency(Math.round(result.total))}</p>
            <p className="text-sm text-muted-foreground mt-1">Average {formatCurrency(Math.round(result.average * 100) / 100)} a year &middot; {formatCurrency(Math.round(result.finalRent))} in the final year</p>
          </div>
          <div className="overflow-x-auto">
          <table className="w-full text-xs min-[361px]:text-sm">
            <thead><tr className="border-b border-border"><th className="text-left py-2 font-medium text-muted-foreground">Years</th><th className="text-right py-2 font-medium text-muted-foreground">Annual rent</th><th className="text-right py-2 font-medium text-muted-foreground">Paid in period</th><th className="text-right py-2 font-medium text-muted-foreground">Cumulative</th></tr></thead>
            <tbody>{shownBands.map(b => (
              <tr key={b.from} className="border-b border-border/50"><td className="py-1.5">{b.from === b.to ? b.from : `${b.from}-${b.to}`}</td><td className="text-right tabular-nums">{Math.round(b.startRent) === Math.round(b.endRent) ? formatCurrency(Math.round(b.startRent)) : `${formatCurrency(Math.round(b.startRent))} → ${formatCurrency(Math.round(b.endRent))}`}</td><td className="text-right tabular-nums">{formatCurrency(Math.round(b.total))}</td><td className="text-right tabular-nums">{formatCurrency(Math.round(b.cumulative))}</td></tr>
            ))}</tbody>
          </table></div>
          {result.bands.length > MAX_TABLE_ROWS && <p className="text-xs text-muted-foreground">The table shows the first {MAX_TABLE_ROWS} periods; the total covers all {result.years} years.</p>}
        </div>
      )}
      <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-2">
        <p>Since 30 June 2022 most new long residential leases in England and Wales must have a peppercorn (zero) ground rent under the Leasehold Reform (Ground Rent) Act 2022; for retirement homes the rule applied from 1 April 2023. Existing leases keep their ground rent. A statutory lease extension reduces the ground rent to a peppercorn. The Commonhold and Leasehold Reform Bill, introduced on 19 November 2026, would cap ground rent on existing leases at £250 a year, moving to a peppercorn after 40 years, but it is not yet law.</p>
        <p>Until 27 December 2025 a ground rent above £250 a year (£1,000 in Greater London) could make a long lease of your only or main home an assured tenancy under the Housing Act 1988, giving the freeholder stronger possession rights over rent arrears. The Renters' Rights Act 2025 ended that: a lease of more than 21 years can no longer be an assured tenancy.</p>
      </div>
    </div>
  )
}

export default function GroundRentCalculator() {
  return (
    <CalcTabs
      label="Ground rent calculators"
      tabs={[
        { id: 'rpi-review', label: 'RPI rent review', render: () => <RpiReview /> },
        { id: 'over-the-lease', label: 'Rent over the lease', render: () => <RentOverLease /> },
      ]}
    />
  )
}
