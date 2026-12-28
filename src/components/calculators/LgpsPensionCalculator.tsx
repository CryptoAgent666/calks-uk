import { useState, useMemo } from 'react'
import { formatCurrency, ukPersonalAllowance } from '@/utils'
import { incomeTaxFor } from '@/data/scottish-income-tax'

// Local Government Pension Scheme 2014 (England & Wales, career average):
// each year banks 1/49 of pensionable pay (1/98 in the 50/50 section),
// revalued with CPI. Normal Pension Age = State Pension age.
// The projection is in today's money: pay is assumed to keep pace with CPI and
// revaluation is exactly CPI, so every year's credit keeps its value in real
// terms and there is no real growth to compound. (Compounding 2% a year on
// flat cash pay mixed nominal and real figures and overstated the pension.)
const ACCRUAL_FULL = 1 / 49
const ACCRUAL_5050 = 1 / 98

// Main-section member contribution bands (England & Wales) from 1 April 2026:
// 2025/26 thresholds uprated by September 2025 CPI (3.8%), rounded down to £100
type Nation = 'england' | 'scotland' | 'ni'

const ENGLAND_WALES = [
  { upTo: 18_400, rate: 5.5 },
  { upTo: 29_000, rate: 5.8 },
  { upTo: 47_300, rate: 6.5 },
  { upTo: 59_800, rate: 6.8 },
  { upTo: 84_000, rate: 8.5 },
  { upTo: 119_100, rate: 9.9 },
  { upTo: 140_400, rate: 10.5 },
  { upTo: 210_700, rate: 11.4 },
  { upTo: Infinity, rate: 12.5 },
]
// Northern Ireland from 1 April 2026 (NILGOSC circular 04/2026)
const NORTHERN_IRELAND = [
  { upTo: 18_900, rate: 5.5 },
  { upTo: 29_100, rate: 5.8 },
  { upTo: 48_700, rate: 6.5 },
  { upTo: 59_300, rate: 6.8 },
  { upTo: 117_800, rate: 8.5 },
  { upTo: Infinity, rate: 10.5 },
]
// Scotland from 1 April 2026 (SPPA circular 2026/02): each rate applies to its own slice of pay,
// and the average, rounded to 0.1%, is then charged on the whole of it.
const SCOTLAND_SLICES = [
  { upTo: 28_500, rate: 5.5 },
  { upTo: 34_900, rate: 7.25 },
  { upTo: 47_800, rate: 8.5 },
  { upTo: 63_800, rate: 9.5 },
  { upTo: Infinity, rate: 12 },
]

function mainSectionRate(nation: Nation, salary: number) {
  const pay = Math.floor(salary)
  if (nation !== 'scotland') return (nation === 'ni' ? NORTHERN_IRELAND : ENGLAND_WALES).find((band) => pay <= band.upTo)!.rate
  if (pay <= SCOTLAND_SLICES[0].upTo) return SCOTLAND_SLICES[0].rate
  let from = 0
  let total = 0
  for (const slice of SCOTLAND_SLICES) {
    total += Math.max(0, Math.min(pay, slice.upTo) - from) * slice.rate
    from = slice.upTo
  }
  return Math.round((total / pay) * 10) / 10
}

// Percentage taken off a pension that starts 0, 1, 2 ... 13 years before Normal Pension Age, for
// retirements from 1 August 2026 (part years go in a straight line)
const EARLY_REDUCTIONS: Record<Nation, number[]> = {
  england: [0, 5, 9.6, 13.9, 17.8, 21.5, 24.9, 28.1, 31.1, 33.9, 36.6, 39, 41.4, 43.6],
  scotland: [0, 5.2, 9.9, 14.3, 18.4, 22.2, 25.7, 29, 32, 34.9, 37.5, 40, 42.4, 44.6],
  ni: [0, 5.1, 9.8, 14.1, 18.2, 21.9, 25.4, 28.6, 31.6, 34.5, 37.1, 41.1, 43.5, 45.7],
}
const MAX_EARLY = 13

function earlyReduction(nation: Nation, years: number) {
  const cuts = EARLY_REDUCTIONS[nation]
  const whole = Math.min(Math.floor(years), MAX_EARLY)
  const next = Math.min(whole + 1, MAX_EARLY)
  return cuts[whole] + (cuts[next] - cuts[whole]) * (years - whole)
}

const LUMP_SUM_ALLOWANCE = 268_275

function calculate(nation: Nation, salary: number, yearsService: number, yearsToRetirement: number, yearsEarly: number, fiftyFifty: boolean) {
  if (salary <= 0) return null

  const contribRate = Number((mainSectionRate(nation, salary) / (fiftyFifty ? 2 : 1)).toFixed(2))

  const accrual = fiftyFifty ? ACCRUAL_5050 : ACCRUAL_FULL
  const annualContrib = salary * (contribRate / 100)
  const monthlyContrib = annualContrib / 12
  // Contributions come out before tax (net pay arrangement), so relief is the
  // income tax saved, including the 60% effective rate in the £100,000–£125,140
  // taper zone. HMRC pays 20% after the tax year on any part that falls inside the
  // Personal Allowance, where there is no tax to save.
  const region = nation === 'scotland' ? 'scotland' : 'ruk'
  const taxedPay = salary - annualContrib
  const insideAllowance = Math.max(0, Math.min(annualContrib, ukPersonalAllowance(taxedPay) - taxedPay))
  const taxRelief = incomeTaxFor(region, salary) - incomeTaxFor(region, taxedPay) + insideAllowance * 0.2
  const monthlyNetCost = (annualContrib - taxRelief) / 12
  const thisYearPension = salary * accrual

  // Past service assumed banked in the main section; in today's money each
  // year's credit is simply carried forward (CPI revaluation = price inflation)
  const toGo = Math.max(yearsToRetirement, 0)
  const early = Math.min(yearsEarly, toGo)
  const banked = salary * ACCRUAL_FULL * Math.max(yearsService, 0)
  // Taken early: build-up stops sooner and the scheme then reduces the pension for life
  const reduction = earlyReduction(nation, early)
  const totalPension = (banked + thisYearPension * (toGo - early)) * (1 - reduction / 100)
  const pensionIfWait = banked + thisYearPension * toGo

  // £12 of lump sum per £1 of pension given up. HMRC caps the lump sum at 25% of
  // the capital value (20 x the reduced pension + the lump sum), which works out
  // at 30/7 of the full pension, and at the £268,275 Lump Sum Allowance.
  const maxLumpSum = Math.min(totalPension * 30 / 7, LUMP_SUM_ALLOWANCE)
  const lumpSumCapped = maxLumpSum >= LUMP_SUM_ALLOWANCE
  const reducedPension = totalPension - maxLumpSum / 12

  return { contribRate, annualContrib, monthlyContrib, monthlyNetCost, thisYearPension, totalPension, early, reduction, pensionIfWait, monthlyPension: totalPension / 12, maxLumpSum, lumpSumCapped, reducedPension }
}

export default function LgpsPensionCalculator() {
  const [salary, setSalary] = useState('30,000')
  const [years, setYears] = useState('8')
  const [toGo, setToGo] = useState('25')
  const [fiftyFifty, setFiftyFifty] = useState(false)
  const [nation, setNation] = useState<Nation>('england')
  const [early, setEarly] = useState('0')

  const s = parseFloat(salary.replace(/[£,\s]/g, '')) || 0
  const ys = parseFloat(years) || 0
  const yr = parseFloat(toGo) || 0
  const ye = parseInt(early) || 0
  const tooLong = yr > 100 || ys > 100
  const result = useMemo(() => (tooLong ? null : calculate(nation, s, ys, yr, ye, fiftyFifty)), [nation, s, ys, yr, ye, fiftyFifty, tooLong])
  const startYear = nation === 'england' ? 2014 : 2015 // career average began on 1 April of this year
  const schemeYears = (Date.now() - Date.UTC(startYear, 3, 1)) / 31_557_600_000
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
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Years in LGPS since April {startYear}</label>
          <input type="number" min="0" max="45" step="0.5" value={years} onChange={(e) => setYears(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label={`Years in LGPS since April ${startYear}`} />
          <p className="text-xs text-muted-foreground mt-1">Leave out earlier years: they are final salary and paid on top</p>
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
        <p className="text-sm text-muted-foreground" role="status">The career average scheme began on 1 April {startYear}, so nobody has {yearsText(ys)} in it yet. Earlier membership is final salary and is paid on top.</p>
      )}
      {result && result.early < ye && toGo.trim() !== '' && (
        <p className="text-sm text-muted-foreground" role="status">{result.early > 0 ? `You are ${yearsText(result.early)} from State Pension age, so this shows the pension taken now.` : 'With 0 years to go you are at State Pension age, so this shows the full pension.'}</p>
      )}

      <label className="flex items-center gap-3 cursor-pointer">
        <input type="checkbox" checked={fiftyFifty} onChange={(e) => setFiftyFifty(e.target.checked)} className="h-5 w-5 rounded border-border" />
        <span className="text-sm">50/50 section from now on <span className="text-muted-foreground">(half contributions, half pension build-up)</span></span>
      </label>

      {result && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Projected Annual LGPS Pension (today's money)</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.totalPension)}</p>
            <p className="text-sm text-muted-foreground mt-1">
              {formatCurrency(result.monthlyPension)}/month {result.early > 0 ? `taken ${yearsText(result.early)} before State Pension age` : 'from State Pension age'} in today's money, then rising with CPI for life
            </p>
            {result.early > 0 && (
              <p className="text-sm mt-1">Taking it early takes {result.reduction.toFixed(1)}% off for life. Staying in the scheme until State Pension age would give {formatCurrency(result.pensionIfWait)} a year.{result.early >= 10 ? ' Check your age too: the earliest is 55, and 57 from 6 April 2028 unless you have a protected age.' : ''}</p>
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
              <strong className="text-foreground">Optional tax-free lump sum:</strong> exchange £1 of pension for £12 lump sum —
              up to {formatCurrency(result.maxLumpSum)} with a reduced pension of {formatCurrency(result.reducedPension)}/year.
              {result.lumpSumCapped ? ' This is capped by the £268,275 Lump Sum Allowance.' : ''}
            </p>
            <p className="mt-1">
              *Contributions come out before tax, so the net cost is after income tax relief at {nation === 'scotland' ? 'Scottish' : 'UK'} rates;
              if you earn less than the Personal Allowance, HMRC pays a 20% top-up after the tax year instead.
              Figures are in today's money: the estimate assumes your pay keeps pace with CPI, and CPI revaluation keeps each year's pension level with prices.
              Past service is assumed in the main section. If you were in the scheme before {nation === 'scotland' ? 'December' : 'October'} 2006, the 85-year rule may lower the early reduction on part of it. Your fund's annual statement gives the exact figure.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
