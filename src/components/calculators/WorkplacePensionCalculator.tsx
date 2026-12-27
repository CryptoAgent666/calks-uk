import WholeYears from '@/components/WholeYears'
import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// Auto-enrolment minimums (5% from you, 3% from your employer) apply to qualifying
// earnings between £6,240 and £50,270 in 2026/27 and 2027/28 (trigger £10,000);
// many schemes use full salary instead
const QE_LOWER = 6_240
const QE_UPPER = 50_270
const EARNINGS_TRIGGER = 10_000
const INFLATION = 2 // % a year, used only to show the pot in today's money
const ANNUAL_ALLOWANCE = 60_000
const SCOTTISH_HIGHER_FROM = 43_662 // 42% above this in Scotland, 2026/27
// Defaults: 5% is the highest middle rate the FCA allows in projections (COBS 13 Annex 2); 0.5% is close to the 0.48% average charge in
// auto-enrolment schemes (DWP survey 2020, legal cap on default funds 0.75%); 3% is close to the rise in average
// weekly earnings from October 2006 to October 2026 (ONS KAB9, 3.2% a year)

// Income tax rate on the top slice of income, 2026/27 (rest of UK and Scotland)
const TAX_RATES = [
  { value: 'basic', label: 'Basic rate 20%', rate: 20 },
  { value: 'higher', label: 'Higher rate 40%', rate: 40 },
  { value: 'additional', label: 'Additional rate 45%', rate: 45 },
  { value: 'sco19', label: 'Scotland starter 19%', rate: 19 },
  { value: 'sco20', label: 'Scotland basic 20%', rate: 20 },
  { value: 'sco21', label: 'Scotland intermediate 21%', rate: 21 },
  { value: 'sco42', label: 'Scotland higher 42%', rate: 42 },
  { value: 'sco45', label: 'Scotland advanced 45%', rate: 45 },
  { value: 'sco48', label: 'Scotland top 48%', rate: 48 },
]

function calculate(salary: number, employeePct: number, employerPct: number, currentPot: number, yearsToRetirement: number, growthRate: number, qualifyingOnly: boolean, taxRate = 20, payRise = 0, charge = 0) {
  const base = qualifyingOnly ? Math.max(0, Math.min(salary, QE_UPPER) - QE_LOWER) : salary
  const monthlyEmployee = (base * employeePct / 100) / 12
  const monthlyEmployer = (base * employerPct / 100) / 12
  const monthlyTotal = monthlyEmployee + monthlyEmployer
  // The yearly growth less the charge on the pot, as a monthly rate, so 5% typed is 5% a year (same method as the SIPP page)
  const monthlyGrowth = Math.pow(Math.max(0, (1 + growthRate / 100) * (1 - charge / 100)), 1 / 12) - 1
  let monthlyIn = monthlyTotal // rises with pay once a year; the earnings band is taken to rise with it

  let pot = currentPot
  const yearlyData: { year: number; contributions: number; growth: number; total: number }[] = []
  let totalContributions = currentPot

  for (let y = 1; y <= yearsToRetirement; y++) {
    for (let m = 0; m < 12; m++) {
      pot = pot * (1 + monthlyGrowth) + monthlyIn
    }
    totalContributions += monthlyIn * 12
    monthlyIn *= 1 + payRise / 100
    yearlyData.push({ year: y, contributions: totalContributions, growth: pot - totalContributions, total: pot })
  }

  const annualEmployee = base * employeePct / 100
  const annualEmployer = base * employerPct / 100
  // Your percentage is the gross contribution; relief is part of it, not added on top.
  // Relief at source adds 20% for everyone, starter-rate Scots included, and the rest of a
  // higher rate is claimed back; net pay gives the full marginal rate through payroll.
  const reliefRate = Math.max(20, taxRate)
  const taxRelief = annualEmployee * reliefRate / 100
  const basicRelief = annualEmployee * 0.20
  const extraRelief = taxRelief - basicRelief

  return {
    base, youPayMonthly: monthlyEmployee * (1 - reliefRate / 100), reliefRate,
    netPayMonthlyAtTaxRate: monthlyEmployee * (1 - taxRate / 100),
    pot, potTodaysMoney: pot / Math.pow(1 + INFLATION / 100, yearsToRetirement),
    totalContributions, totalGrowth: pot - totalContributions,
    annualEmployee, annualEmployer, annualTotal: annualEmployee + annualEmployer,
    monthlyEmployee, monthlyEmployer, monthlyTotal, taxRelief, basicRelief, extraRelief, yearlyData,
  }
}

export default function WorkplacePensionCalculator() {
  const [salary, setSalary] = useState('40000')
  const [employeePct, setEmployeePct] = useState('5')
  const [employerPct, setEmployerPct] = useState('3')
  const [currentPot, setCurrentPot] = useState('0')
  const [years, setYears] = useState('37')
  const [qualifyingOnly, setQualifyingOnly] = useState(true)
  const [growth, setGrowth] = useState('5')
  const [payRise, setPayRise] = useState('3')
  const [charge, setCharge] = useState('0.5')
  const [taxBand, setTaxBand] = useState('basic')

  const s = parseFloat(salary.replace(/[£,\s]/g, '')) || 0
  const ep = parseFloat(employeePct) || 0
  const erp = parseFloat(employerPct) || 0
  const cp = parseFloat(currentPot.replace(/[£,\s]/g, '')) || 0
  const tooLong = (parseInt(years) || 0) > 100 // each year is a pass of the loop, so a huge number would freeze the page
  const y = tooLong ? 0 : parseInt(years) || 0
  const g = parseFloat(growth) || 0
  const pr = Math.min(20, Math.max(0, parseFloat(payRise) || 0))
  const ch = Math.min(5, Math.max(0, parseFloat(charge) || 0))
  const taxRate = (TAX_RATES.find((t) => t.value === taxBand) ?? TAX_RATES[0]).rate
  const result = useMemo(() => calculate(s, ep, erp, cp, y, g, qualifyingOnly, taxRate, pr, ch), [s, ep, erp, cp, y, g, qualifyingOnly, taxRate, pr, ch])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div>
          <label className="block text-sm font-medium mb-2">Annual Salary</label>
          <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input type="text" inputMode="numeric" value={salary} onChange={(e) => setSalary(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Annual Salary" /></div>
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Your Contribution (%)</label>
          <input type="number" min="0" max="100" step="0.5" value={employeePct} onChange={(e) => setEmployeePct(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Your Contribution (%)" />
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Employer Contribution (%)</label>
          <input type="number" min="0" max="100" step="0.5" value={employerPct} onChange={(e) => setEmployerPct(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Employer Contribution (%)" />
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Current Pension Pot</label>
          <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input type="text" inputMode="numeric" value={currentPot} onChange={(e) => setCurrentPot(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Current Pension Pot" /></div>
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Years to Retirement</label>
          <input type="number" min="1" max="50" value={years} onChange={(e) => setYears(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Years to Retirement" /><WholeYears value={years} />
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Expected Growth (%)</label>
          <input type="number" min="0" max="15" step="0.5" value={growth} onChange={(e) => setGrowth(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Expected Growth (%)" /><p className="text-xs text-muted-foreground mt-1">A year, before charges. 5% is the most the FCA allows as the middle rate in projections</p>
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Yearly Charge (%)</label>
          <input type="number" min="0" max="5" step="0.05" value={charge} onChange={(e) => setCharge(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Yearly Charge (%)" /><p className="text-xs text-muted-foreground mt-1">The average was 0.48% in 2020 (DWP). Default funds are capped at 0.75%</p>
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Pay Rise a Year (%)</label>
          <input type="number" min="0" max="20" step="0.5" value={payRise} onChange={(e) => setPayRise(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Pay Rise a Year (%)" /><p className="text-xs text-muted-foreground mt-1">UK pay has risen about 3% a year since 2006 (ONS). Enter 0 for flat pay</p>
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Your Income Tax Rate</label>
          <select value={taxBand} onChange={(e) => setTaxBand(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Your income tax rate">{TAX_RATES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</select>
        </div>
      </div>
      <label className="flex items-start gap-3 cursor-pointer"><input type="checkbox" checked={qualifyingOnly} onChange={(e) => setQualifyingOnly(e.target.checked)} className="h-5 w-5 mt-0.5 rounded border-border" /><span className="text-sm">Contributions on qualifying earnings only (£6,240 to £50,270, the auto-enrolment basis) <span className="text-muted-foreground">— untick if your scheme uses your full salary</span></span></label>

      {tooLong && <p className="text-sm text-destructive" role="alert">Enter 100 years or fewer.</p>}

      {s > 0 && y > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Projected Pension Pot at Retirement</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.pot)}</p>
            <p className="text-sm text-muted-foreground mt-1">25% tax-free lump sum: {formatCurrency(Math.min(result.pot * 0.25, 268_275))}{result.pot * 0.25 > 268_275 ? ' (capped at the £268,275 Lump Sum Allowance)' : ''}</p>
            <p className="text-xs text-muted-foreground mt-1">About {formatCurrency(result.potTodaysMoney)} in today&apos;s money if prices rise {INFLATION}% a year</p>
            <p className="text-xs text-muted-foreground mt-1">Assumes {g}% growth less a {ch}% charge, and {pr > 0 ? `contributions that rise ${pr}% a year with your pay` : 'the same contribution every year'}.{qualifyingOnly && pr > 0 ? ' The £6,240 and £50,270 limits are taken to rise at the same rate.' : ''}{qualifyingOnly && pr > 0 && s >= QE_UPPER ? ' The government plans no change to them in 2027/28, so your contributions would not rise yet and the pot would be smaller.' : ''} The real figure can be lower or higher.</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Your Monthly (gross)</p><p className="text-lg font-bold">{formatCurrency(result.monthlyEmployee)}</p><p className="text-xs text-muted-foreground">you pay {formatCurrency(result.youPayMonthly)} after {result.reliefRate}% relief</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Employer Monthly</p><p className="text-lg font-bold">{formatCurrency(result.monthlyEmployer)}</p></div>
            <div className={`rounded-xl p-4 text-center ${result.totalGrowth < 0 ? 'bg-destructive/10' : 'bg-green-100 dark:bg-green-950'}`}><p className="text-xs text-muted-foreground">Growth After Charges</p><p className={`text-lg font-bold ${result.totalGrowth < 0 ? 'text-destructive' : 'text-green-700 dark:text-green-400'}`}>{formatCurrency(result.totalGrowth)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Tax Relief ({result.reliefRate}%)</p><p className="text-lg font-bold">{formatCurrency(result.taxRelief)}/yr</p></div>
          </div>

          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-2">
            {taxRate > 20 && <p>Relief at source: your pension provider adds 20% ({formatCurrency(result.basicRelief)} a year) and you claim the other {taxRate - 20}% ({formatCurrency(result.extraRelief)} a year) through Self Assessment or a tax-code change from HMRC. Net pay: the full {taxRate}% comes through payroll, because the contribution is taken before tax. Either way the pot gets the same gross amount. If the contribution takes your income below a band threshold, that part gets the lower rate.</p>}
            {taxRate === 20 && <p>Relief at source: your pension provider adds £20 for every £80 you pay. Net pay: the same relief comes through payroll. If you earn less than the £12,570 Personal Allowance in a net pay scheme, payroll gives no relief, and HMRC makes it up with the Low Earner&apos;s Pension Payment from 2024/25.</p>}
            {taxRate < 20 && <p>Relief at source adds 20% even though you pay tax at 19%. In a net pay scheme the relief is 19%, so you would pay {formatCurrency(result.netPayMonthlyAtTaxRate)} a month.</p>}
            {(s > QE_UPPER || (s > SCOTTISH_HIGHER_FROM && taxBand.startsWith('sco'))) && taxRate < 40 && <p>On {formatCurrency(s)} the top slice of your pay is normally taxed at 40% or more, so pick that rate above to see your real cost.</p>}
            {s > 100_000 && s <= 125_140 && <p>Between £100,000 and £125,140 each £2 you pay in also gives back £1 of Personal Allowance, so relief on that part is worth 60% (67.5% in Scotland), more than shown here.</p>}
            {result.annualTotal > ANNUAL_ALLOWANCE && <p>You and your employer would pay in {formatCurrency(result.annualTotal)} a year. Above the £60,000 annual allowance there is a tax charge unless you have unused allowance from the last three years.</p>}
            {s <= QE_LOWER && qualifyingOnly && <p>Nothing counts as qualifying earnings at £6,240 or less. You can still ask to join your employer&apos;s pension, but the employer does not have to pay in.</p>}
            {s < EARNINGS_TRIGGER && s > QE_LOWER && <p>Below the £10,000 earnings trigger you are not enrolled automatically, but you can ask to join, and your employer must then pay its share on earnings above £6,240.</p>}
            <p>Salary sacrifice works differently: you give up salary, so you save National Insurance as well as tax. From April 2029 only the first £2,000 a year you sacrifice is free of National Insurance.</p>
          </div>
        </div>
      )}
    </div>
  )
}
