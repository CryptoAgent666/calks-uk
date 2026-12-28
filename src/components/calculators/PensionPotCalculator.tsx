import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// Relief at source: the provider claims basic-rate relief at 20% and adds it to the pot,
// so a £80 payment becomes £100 (gov.uk/tax-on-your-private-pension, "relief at source").
const BASIC_RATE_RELIEF = 0.20

function calculate(targetIncome: number, yearsInRetirement: number, statePension: number, growthInRetirement: number, incomeRise = 0) {
  const annualShortfall = targetIncome - statePension * 52
  if (annualShortfall <= 0) return { annualShortfall: 0, potFor4pct: 0, potForAnnuity: 0, potDrawdown: 0, monthlyNeed: 0 }

  // 4% rule
  const potFor4pct = annualShortfall / 0.04

  // Annuity-based: 5.5% is a starting rate for an income that rises each year.
  // Hargreaves Lansdown best rates, 24 Dec 2026, age 65, per £100,000: joint life 50%
  // rising 3% £5,523; single life RPI-linked £5,695; single life level £8,086.
  const potForAnnuity = annualShortfall / 0.055

  // Drawdown: present value of a monthly income that runs the pot to nil after
  // `yearsInRetirement`. With incomeRise = 0 the income is level and never keeps up
  // with prices; a positive incomeRise grows it by that much a year (paid monthly).
  const monthlyNeed = annualShortfall / 12
  const monthlyGrowth = Math.pow(1 + growthInRetirement / 100, 1 / 12) - 1
  const monthlyRise = Math.pow(1 + incomeRise / 100, 1 / 12) - 1
  const months = yearsInRetirement * 12
  let potDrawdown: number
  if (Math.abs(monthlyGrowth - monthlyRise) > 1e-12) {
    potDrawdown = monthlyNeed * (1 - Math.pow((1 + monthlyRise) / (1 + monthlyGrowth), months)) / (monthlyGrowth - monthlyRise)
  } else {
    potDrawdown = monthlyNeed * months / (1 + monthlyGrowth)
  }

  return { annualShortfall, potFor4pct, potForAnnuity, potDrawdown, monthlyNeed }
}

// Saving towards the 4% rule target: today's pot and a monthly payment grow at the
// pre-retirement rate (a yearly rate, after charges), payments at each month end.
// The target is in today's money, so inflation comes off the growth rate and every figure
// here is in today's money too, with payments assumed to rise with prices.
// The employer's payment goes in as it is: only the member's own payment gets the 20% added.
function accumulate(currentPot: number, yearsToRetirement: number, monthlyYouPay: number, growthBefore: number, targetPot: number, inflation = 0, monthlyEmployer = 0) {
  const months = Math.round(yearsToRetirement * 12)
  if (months <= 0) return null
  const i = Math.pow((1 + growthBefore / 100) / (1 + inflation / 100), 1 / 12) - 1
  const growthFactor = Math.pow(1 + i, months)
  const contributionFactor = Math.abs(i) > 1e-12 ? (growthFactor - 1) / i : months
  const monthlyIntoPot = monthlyYouPay / (1 - BASIC_RATE_RELIEF) + monthlyEmployer
  const potGrown = currentPot * growthFactor
  const contributionsGrown = monthlyIntoPot * contributionFactor
  const projectedPot = potGrown + contributionsGrown
  const stillToBuild = Math.max(0, targetPot - potGrown)
  const neededIntoPot = stillToBuild / contributionFactor
  const neededYouPay = Math.max(0, neededIntoPot - monthlyEmployer) * (1 - BASIC_RATE_RELIEF)
  return { months, monthlyIntoPot, potGrown, contributionsGrown, projectedPot, stillToBuild, neededIntoPot, neededYouPay, gap: projectedPot - targetPot }
}

const MAX_YEARS = 60
const num = (v: string) => parseFloat(v.replace(/[£,%\s]/g, '')) || 0
const rate = (v: string) => Math.min(20, Math.max(-10, num(v)))

export default function PensionPotCalculator() {
  const [target, setTarget] = useState('25000')
  const [years, setYears] = useState('25')
  const [sp, setSp] = useState('241.30')
  const [growth, setGrowth] = useState('3')
  const [rise, setRise] = useState('2')
  const [pot, setPot] = useState('25000')
  const [yearsToGo, setYearsToGo] = useState('30')
  const [monthly, setMonthly] = useState('200')
  const [growthBefore, setGrowthBefore] = useState('4.5')
  const [inflation, setInflation] = useState('2')
  const [employer, setEmployer] = useState('0')

  const t = Math.max(0, num(target))
  const y = num(years)
  const s = Math.max(0, num(sp))
  const g = rate(growth)
  const r = rate(rise)
  const cp = Math.max(0, num(pot))
  const ytg = num(yearsToGo)
  const m = Math.max(0, num(monthly))
  const gb = rate(growthBefore)
  const inf = rate(inflation)
  const em = Math.max(0, num(employer))
  const yearsOk = y >= 1 && y <= MAX_YEARS && ytg >= 0 && ytg <= MAX_YEARS
  const result = useMemo(() => calculate(t, yearsOk ? y : 1, s, g, r), [t, y, yearsOk, s, g, r])
  const saving = useMemo(() => (yearsOk && result.annualShortfall > 0 && result.potFor4pct ? accumulate(cp, ytg, m, gb, result.potFor4pct, inf, em) : null), [cp, ytg, m, gb, inf, em, yearsOk, result])

  const inputCls = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'
  const moneyCls = 'w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        <div><label className="block text-sm font-medium mb-2">Target Annual Income</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={target} onChange={(e) => setTarget(e.target.value)} className={moneyCls}  aria-label="Target Annual Income" /></div><p className="text-xs text-muted-foreground mt-1">Before tax, in today's money</p></div>
        <div><label className="block text-sm font-medium mb-2">Years in Retirement</label><input type="number" min="1" max="60" value={years} onChange={(e) => setYears(e.target.value)} className={inputCls}  aria-label="Years in Retirement" /></div>
        <div><label className="block text-sm font-medium mb-2">State Pension (£/wk)</label><input type="number" min="0" max="300" step="0.01" value={sp} onChange={(e) => setSp(e.target.value)} className={inputCls}  aria-label="State Pension (£/wk)" />{sp.trim() === '' && <p className="text-xs text-muted-foreground mt-1" role="status">Blank counts as no State Pension</p>}</div>
        <div><label className="block text-sm font-medium mb-2">Growth in Retirement (%)</label><input type="number" min="0" max="8" step="0.5" value={growth} onChange={(e) => setGrowth(e.target.value)} className={inputCls}  aria-label="Growth in Retirement (%)" /></div>
        <div><label className="block text-sm font-medium mb-2">Income Rise a Year (%)</label><input type="number" min="0" max="5" step="0.5" value={rise} onChange={(e) => setRise(e.target.value)} className={inputCls}  aria-label="Income Rise a Year (%)" /><p className="text-xs text-muted-foreground mt-1">2 keeps up with 2% inflation, 0 = level income</p></div>
      </div>

      <div>
        <p className="text-sm font-medium mb-2">Saving towards it</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          <div><label className="block text-sm font-medium mb-2">Current Pension Pot</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={pot} onChange={(e) => setPot(e.target.value)} className={moneyCls}  aria-label="Current Pension Pot" /></div></div>
          <div><label className="block text-sm font-medium mb-2">Years to Retirement</label><input type="number" min="1" max="50" value={yearsToGo} onChange={(e) => setYearsToGo(e.target.value)} className={inputCls}  aria-label="Years to Retirement" /></div>
          <div><label className="block text-sm font-medium mb-2">You Pay Each Month</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={monthly} onChange={(e) => setMonthly(e.target.value)} className={moneyCls}  aria-label="You Pay Each Month" /></div><p className="text-xs text-muted-foreground mt-1">Before 20% relief is added</p></div>
          <div><label className="block text-sm font-medium mb-2">Employer Pays Each Month</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={employer} onChange={(e) => setEmployer(e.target.value)} className={moneyCls} aria-label="Employer Pays Each Month" /></div></div>
          <div><label className="block text-sm font-medium mb-2">Growth Before Retirement (%)</label><input type="number" min="0" max="10" step="0.5" value={growthBefore} onChange={(e) => setGrowthBefore(e.target.value)} className={inputCls}  aria-label="Growth Before Retirement (%)" /><p className="text-xs text-muted-foreground mt-1">After charges</p></div>
          <div><label className="block text-sm font-medium mb-2">Inflation Before Retirement (%)</label><input type="number" min="0" max="10" step="0.5" value={inflation} onChange={(e) => setInflation(e.target.value)} className={inputCls} aria-label="Inflation Before Retirement (%)" /></div>
        </div>
      </div>

      {!yearsOk && (
        <p className="rounded-xl bg-muted/50 p-4 text-sm">Enter 1 to {MAX_YEARS} years in retirement, and no more than {MAX_YEARS} years to retirement.</p>
      )}
      {t > 0 && yearsOk && result.annualShortfall > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Pension Pot Needed (drawdown, {r > 0 ? `income rising ${r}% a year` : 'level income'})</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.potDrawdown)}</p>
            <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.monthlyNeed)}/month shortfall after State Pension{r > 0 ? ' in the first year' : ''}, paid for {y} years</p>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Drawdown ({g}% growth)</p><p className="text-lg font-bold">{formatCurrency(result.potDrawdown)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">4% Rule</p><p className="text-lg font-bold">{formatCurrency(result.potFor4pct)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Rising Annuity (~5.5%)</p><p className="text-lg font-bold">{formatCurrency(result.potForAnnuity)}</p></div>
          </div>
          {saving && (
            <div className="rounded-xl bg-muted/50 p-4 text-sm">
              <p className="font-medium">Projected pot in {ytg} years, in today's money: {formatCurrency(saving.projectedPot)}</p>
              <p className="text-muted-foreground mt-1">Your {formatCurrency(cp)} grows to {formatCurrency(saving.potGrown)}, and {formatCurrency(saving.monthlyIntoPot)} a month going in ({formatCurrency(m)} from you, basic-rate relief{em > 0 ? ` and ${formatCurrency(em)} from your employer` : ''}) adds {formatCurrency(saving.contributionsGrown)}. This takes {inf}% inflation off the growth and assumes the payments rise with prices each year.</p>
              <p className="text-muted-foreground mt-1">
                {saving.stillToBuild > 0
                  ? <>To reach the 4% rule target of {formatCurrency(result.potFor4pct)} you need {formatCurrency(saving.neededIntoPot)} a month going in, which is {formatCurrency(saving.neededYouPay)} a month from you after 20% relief{em > 0 ? ' and your employer\'s share' : ''}, rising with prices.</>
                  : <>Your current pot alone grows past the 4% rule target of {formatCurrency(result.potFor4pct)}.</>}
              </p>
            </div>
          )}
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            <p>3 methods: Drawdown (invest and withdraw until the pot runs out after the years you set; with a 0% income rise the income stays level and loses value to inflation), 4% Rule (safe withdrawal rate, rising with inflation), Annuity (guaranteed income for life, at a 5.5% starting rate for income that rises each year; a level annuity pays more at first but never rises). State Pension provides {formatCurrency(s * 52)}/yr — the rest must come from your pot. The saving projection uses relief at source, where your provider adds 20% basic-rate relief to what you pay.</p>
            <p className="mt-2">You can usually take a private pension from age 55, rising to 57 from 6 April 2028. The State Pension starts later, at 66 to 68 depending on your date of birth, so if you stop work first the pot has to cover the full income until then.</p>
          </div>
        </div>
      )}
      {result.annualShortfall <= 0 && t > 0 && (
        <div className="rounded-2xl bg-green-100 dark:bg-green-950 p-6 text-center"><p className="text-lg font-bold text-green-700 dark:text-green-400">State Pension covers your target income!</p></div>
      )}
    </div>
  )
}
