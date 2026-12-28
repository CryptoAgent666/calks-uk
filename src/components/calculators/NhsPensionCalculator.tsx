import { useState, useMemo } from 'react'
import { formatCurrency, ukPersonalAllowance } from '@/utils'
import { incomeTaxFor } from '@/data/scottish-income-tax'

// NHS Pension Scheme 2015 (career average / CARE):
// each year you bank 1/54 of pensionable pay, revalued while active at
// CPI + 1.5%. Payable in full from State Pension age. Estimates only —
// the definitive figure is your Total Reward Statement.
const ACCRUAL_RATE = 1 / 54
// The projection is in today's money: pay is assumed to rise with CPI (flat in
// real terms), so only the 1.5% of revaluation above CPI is real growth.
const REAL_REVALUATION = 0.015
const COMMUTATION_FACTOR = 12 // £12 lump sum for each £1 a year of pension given up
const LUMP_SUM_ALLOWANCE = 268_275 // HMRC cap on tax-free lump sums across all pensions

type Nation = 'england' | 'scotland' | 'ni'

// Member contribution tiers 2026/27, on actual pensionable pay. The tier rate
// applies to all pensionable pay, not just the slice in the tier.
const ENGLAND_WALES = [
  { upTo: 13_259, rate: 5.2 },
  { upTo: 28_854, rate: 6.5 },
  { upTo: 35_155, rate: 8.3 },
  { upTo: 52_778, rate: 9.8 },
  { upTo: 67_668, rate: 10.7 },
  { upTo: Infinity, rate: 12.5 },
]

// Scotland: SPPA circular 2026/03, table 2. Northern Ireland: HSC Pension Service, from 1 April 2026.
const CONTRIBUTION_RATES: Record<Nation, { upTo: number; rate: number }[]> = {
  england: ENGLAND_WALES,
  scotland: [
    { upTo: 13_330, rate: 5.7 },
    { upTo: 28_987, rate: 6.4 },
    { upTo: 34_302, rate: 7 },
    { upTo: 43_038, rate: 8.7 },
    { upTo: 45_134, rate: 9.8 },
    { upTo: 54_862, rate: 10.5 },
    { upTo: 59_369, rate: 11.2 },
    { upTo: 83_026, rate: 11.6 },
    { upTo: Infinity, rate: 12.7 },
  ],
  ni: [
    { upTo: 13_259, rate: 5.2 },
    { upTo: 28_854, rate: 6.7 },
    { upTo: 35_155, rate: 8.5 },
    { upTo: 52_778, rate: 10 },
    { upTo: 67_668, rate: 10.9 },
    { upTo: Infinity, rate: 12.7 },
  ],
}

function contributionRate(nation: Nation, salary: number) {
  const pay = Math.floor(salary)
  return CONTRIBUTION_RATES[nation].find((band) => pay <= band.upTo)!.rate
}

// Share of the 2015 Scheme pension kept when it starts 0, 1, 2 ... 13 years before Normal
// Pension Age (Government Actuary's Department factors; part years go in a straight line).
// England and Wales from 1 December 2026, Scotland from 1 September 2026, NI from 1 November 2026.
const EARLY_FACTORS: Record<Nation, number[]> = {
  england: [1, 0.946, 0.897, 0.852, 0.81, 0.771, 0.736, 0.702, 0.672, 0.643, 0.616, 0.591, 0.568, 0.545],
  scotland: [1, 0.945, 0.895, 0.849, 0.807, 0.768, 0.732, 0.698, 0.667, 0.638, 0.611, 0.586, 0.563, 0.541],
  ni: [1, 0.947, 0.898, 0.853, 0.811, 0.773, 0.737, 0.704, 0.674, 0.645, 0.618, 0.593, 0.57, 0.548],
}
const MAX_EARLY = 13

function earlyFactor(nation: Nation, years: number) {
  const factors = EARLY_FACTORS[nation]
  const whole = Math.min(Math.floor(years), MAX_EARLY)
  const next = Math.min(whole + 1, MAX_EARLY)
  return factors[whole] + (factors[next] - factors[whole]) * (years - whole)
}

// HMRC limits the lump sum to 25% of the capital value after commutation,
// where capital value = 20 × reduced pension + lump sum. With £12 per £1 given
// up: L = 0.25 × (20 × (P − L/12) + L), so L = 30P/7 (about 4.29 × pension),
// and never more than the Lump Sum Allowance.
function maxLumpSum(pension: number) {
  const uncapped = (0.25 * 20 * pension) / (1 + (0.25 * 20) / COMMUTATION_FACTOR - 0.25)
  return Math.min(uncapped, LUMP_SUM_ALLOWANCE)
}

function calculate(nation: Nation, salary: number, yearsService: number, yearsToRetirement: number, yearsEarly: number) {
  if (salary <= 0) return null

  const contribRate = contributionRate(nation, salary)
  const annualContrib = salary * (contribRate / 100)
  const monthlyContrib = annualContrib / 12
  // Contributions are taken before tax (net pay arrangement): relief is the
  // income tax saved, including the 60% effective rate in the £100,000–£125,140
  // taper zone. HMRC pays 20% after the tax year on any part that falls inside the
  // Personal Allowance, where there is no tax to save.
  const region = nation === 'scotland' ? 'scotland' : 'ruk'
  const taxedPay = salary - annualContrib
  const insideAllowance = Math.max(0, Math.min(annualContrib, ukPersonalAllowance(taxedPay) - taxedPay))
  const taxRelief = incomeTaxFor(region, salary) - incomeTaxFor(region, taxedPay) + insideAllowance * 0.2
  const monthlyNetCost = (annualContrib - taxRelief) / 12

  const thisYearPension = salary * ACCRUAL_RATE

  // Past and future years are one series: a year banked n years before the pension
  // starts is worth 1/54 of pay x 1.015^n in today's money.
  const toGo = Math.max(yearsToRetirement, 0)
  const early = Math.min(yearsEarly, toGo)
  const service = Math.max(yearsService, 0) + toGo
  const bankedAfter = (n: number) => (thisYearPension * (Math.pow(1 + REAL_REVALUATION, n) - 1)) / REAL_REVALUATION
  // Taken early: build-up stops sooner and the scheme then reduces the pension for life
  const factor = earlyFactor(nation, early)
  const totalPension = bankedAfter(service - early) * factor
  const pensionIfWait = bankedAfter(service)

  // Optional commutation: give up £1 of pension for £12 of lump sum
  const lumpSum = maxLumpSum(totalPension)
  const lumpSumCapped = lumpSum >= LUMP_SUM_ALLOWANCE
  const reducedPension = totalPension - lumpSum / COMMUTATION_FACTOR

  return { contribRate, annualContrib, monthlyContrib, taxRelief, monthlyNetCost, thisYearPension, totalPension, early, factor, pensionIfWait, monthlyPension: totalPension / 12, maxLumpSum: lumpSum, lumpSumCapped, reducedPension }
}

export default function NhsPensionCalculator() {
  const [salary, setSalary] = useState('39,959')
  const [years, setYears] = useState('10')
  const [toGo, setToGo] = useState('20')
  const [nation, setNation] = useState<Nation>('england')
  const [early, setEarly] = useState('0')

  const s = parseFloat(salary.replace(/[£,\s]/g, '')) || 0
  const ys = parseFloat(years) || 0
  const yr = parseFloat(toGo) || 0
  const ye = parseInt(early) || 0
  const tooLong = yr > 100 || ys > 100
  const result = useMemo(() => (tooLong ? null : calculate(nation, s, ys, yr, ye)), [nation, s, ys, yr, ye, tooLong])
  const schemeYears = (Date.now() - Date.UTC(2015, 3, 1)) / 31_557_600_000 // the 2015 Scheme began on 1 April 2015
  const yearsText = (n: number) => `${Number(n.toFixed(1))} ${n === 1 ? 'year' : 'years'}`

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-sm font-medium mb-2">Where You Work</label>
          <select value={nation} onChange={(e) => setNation(e.target.value as Nation)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Where You Work">
            <option value="england">England or Wales</option>
            <option value="scotland">Scotland</option>
            <option value="ni">Northern Ireland</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Pensionable Pay</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input type="text" inputMode="numeric" value={salary} onChange={(e) => setSalary(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Pensionable Pay" />
          </div>
          <p className="text-xs text-muted-foreground mt-1">Your Agenda for Change / medical basic pay</p>
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Years Already in 2015 Scheme</label>
          <input type="number" min="0" max="45" step="0.5" value={years} onChange={(e) => setYears(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Years Already in 2015 Scheme" />
          <p className="text-xs text-muted-foreground mt-1">Count from April 2015, or from April 2022 if you were in the scheme before April 2012</p>
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Years until State Pension age</label>
          <input type="number" min="0" max="50" step="0.5" value={toGo} onChange={(e) => setToGo(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Years until State Pension age" />
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">When You Take It</label>
          <select value={early} onChange={(e) => setEarly(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="When You Take It">
            <option value="0">At State Pension age</option>
            {Array.from({ length: MAX_EARLY }, (_, i) => i + 1).map((n) => <option key={n} value={String(n)}>{n} {n === 1 ? 'year' : 'years'} early</option>)}
          </select>
        </div>
      </div>

      {tooLong && <p className="text-sm text-destructive" role="alert">Enter 100 years or fewer.</p>}
      {(years.trim() === '' || toGo.trim() === '') && (
        <p className="text-sm text-muted-foreground" role="status">A blank years box counts as 0. Fill in both to see your full pension.</p>
      )}
      {!tooLong && ys > schemeYears && (
        <p className="text-sm text-muted-foreground" role="status">The 2015 Scheme began on 1 April 2015, so nobody has {yearsText(ys)} in it yet. Earlier service is in the 1995 or 2008 Section, which works out differently and is paid on top.</p>
      )}
      {result && result.early < ye && toGo.trim() !== '' && (
        <p className="text-sm text-muted-foreground" role="status">{result.early > 0 ? `You are ${yearsText(result.early)} from State Pension age, so this shows the pension taken now.` : 'With 0 years to go you are at State Pension age, so this shows the full pension.'}</p>
      )}

      {result && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Projected Annual NHS Pension (today's money)</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.totalPension)}</p>
            <p className="text-sm text-muted-foreground mt-1">
              {formatCurrency(result.monthlyPension)}/month {result.early > 0 ? `taken ${yearsText(result.early)} before State Pension age` : 'from State Pension age'} in today's money, then rising with CPI for life
            </p>
            {result.early > 0 && (
              <p className="text-sm mt-1">Taking it early takes {((1 - result.factor) * 100).toFixed(1)}% off for life. Staying in the scheme until State Pension age would give {formatCurrency(result.pensionIfWait)} a year.{result.early >= 10 ? ' Check your age too: the earliest is 55, and 57 from 6 April 2028 unless you have a protected age.' : ''}</p>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Banked This Year</p><p className="text-lg font-bold">{formatCurrency(result.thisYearPension)}</p></div>
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Your Contribution</p><p className="text-lg font-bold">{result.contribRate}%</p></div>
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Cost/Month (gross)</p><p className="text-lg font-bold">{formatCurrency(result.monthlyContrib)}</p></div>
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">After Tax Relief*</p><p className="text-lg font-bold">{formatCurrency(result.monthlyNetCost)}</p></div>
          </div>

          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            <p>
              <strong className="text-foreground">Optional tax-free lump sum:</strong> exchange pension at £12 lump sum per £1 given up —
              up to {formatCurrency(result.maxLumpSum)} lump sum with a reduced pension of {formatCurrency(result.reducedPension)}/year.
              {result.lumpSumCapped
                ? ' This is capped by the £268,275 Lump Sum Allowance.'
                : ' That is the HMRC maximum: 25% of the capital value (20 × the reduced pension plus the lump sum).'}
            </p>
            <p className="mt-1">
              *Contributions come out before tax, so the net cost is after income tax relief at {nation === 'scotland' ? 'Scottish' : 'UK'} rates. If you earn less than the Personal Allowance, HMRC pays 20% after the tax year instead.
              Figures are in today's money: the estimate assumes your pay keeps pace with CPI and revaluation of CPI + 1.5% (2015 scheme only —
              1995/2008 legacy and McCloud remedy service is on top) and that you stay in the scheme until the pension starts.
              {nation === 'scotland' ? ' In Scotland the rate for staff already in post is set on last year\'s pay, so yours may be one tier different.' : ''}{' '}
              Check your Total Reward Statement for exact figures.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
