import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// 2026/27 income tax bands as cumulative limits of TAXABLE income (after the Personal Allowance)
const RUK_BANDS = [
  { upTo: 37_700, rate: 0.20 },
  { upTo: 125_140, rate: 0.40 },
  { upTo: Infinity, rate: 0.45 },
]
// Scotland: starter 3,967 / basic 12,989 / intermediate 14,136 / higher 31,338 / advanced 62,710 wide
const SCOT_BANDS = [
  { upTo: 3_967, rate: 0.19 },
  { upTo: 16_956, rate: 0.20 },
  { upTo: 31_092, rate: 0.21 },
  { upTo: 62_430, rate: 0.42 },
  { upTo: 125_140, rate: 0.45 },
  { upTo: Infinity, rate: 0.48 },
]
const ANNUAL_ALLOWANCE = 60_000
const NO_EARNINGS_LIMIT = 3_600 // gross relief available even with little or no earnings
// Tapered annual allowance (FA 2004 s228ZA): applies when threshold income is over £200,000
// AND adjusted income is over £260,000; £1 lost per £2 of adjusted income above £260,000
// (the reduction rounded down to the pound, s228ZA(2)), with a £10,000 floor.
const TAPER_THRESHOLD_INCOME = 200_000
const TAPER_ADJUSTED_INCOME = 260_000
const MIN_TAPERED_ALLOWANCE = 10_000

// Threshold income = net income less gross relief-at-source contributions. Adjusted income
// adds employer contributions to net income (RAS contributions are not deducted), but this
// calculator does not ask for employer contributions, so it uses the salary: any employer
// contribution would only lower the allowance further.
function annualAllowance(salary: number, rasGross: number) {
  const thresholdIncome = salary - rasGross
  const adjustedIncome = salary
  if (thresholdIncome <= TAPER_THRESHOLD_INCOME || adjustedIncome <= TAPER_ADJUSTED_INCOME) return ANNUAL_ALLOWANCE
  return Math.max(MIN_TAPERED_ALLOWANCE, ANNUAL_ALLOWANCE - Math.floor((adjustedIncome - TAPER_ADJUSTED_INCOME) / 2))
}

function personalAllowance(adjustedNetIncome: number) {
  if (adjustedNetIncome <= 100_000) return 12_570
  return Math.max(0, 12_570 - Math.floor((adjustedNetIncome - 100_000) / 2))
}

// Income tax with a relief-at-source contribution `gross`: the gross contribution is taken
// off adjusted net income (restoring any tapered Personal Allowance) and extends every
// band limit above the lowest one (ITA 2007 s192; for Scotland the starter band stays put).
function incomeTax(income: number, scotland: boolean, gross = 0) {
  const bands = scotland ? SCOT_BANDS : RUK_BANDS
  const taxable = Math.max(0, income - personalAllowance(income - gross))
  let tax = 0
  let lower = 0
  bands.forEach((b, i) => {
    const upper = i === 0 && scotland ? b.upTo : b.upTo + gross
    if (taxable > lower) tax += (Math.min(taxable, upper) - lower) * b.rate
    lower = upper
  })
  return tax
}

function calculate(contribution: number, salary: number, scotland = false) {
  // Relief at source: your net contribution is 80% of the gross, so the provider grosses it up
  // by ÷0.8 (i.e. adds 25% of the net = 20% of the gross). HMRC example: pay £80, get £100.
  const requestedGross = contribution / 0.80

  // Relief only on contributions up to 100% of relevant UK earnings (or £3,600 gross)
  const earningsCap = Math.max(salary, NO_EARNINGS_LIMIT)
  const relievableGross = Math.min(requestedGross, earningsCap)
  const basicRelief = relievableGross * 0.20
  const grossContribution = contribution + basicRelief

  // Above the annual allowance (£60,000, or less once tapered) the annual allowance charge
  // takes the relief back
  const allowance = annualAllowance(salary, relievableGross)
  const reliefBase = Math.min(relievableGross, allowance)
  const extraRelief = Math.max(0, incomeTax(salary, scotland) - incomeTax(salary, scotland, reliefBase))
  const totalRelief = reliefBase * 0.20 + extraRelief
  // What the pension costs you after all relief (and after any annual allowance clawback)
  const netCost = grossContribution - totalRelief
  // Relief as a share of everything grossed up within the earnings limit, so an
  // annual allowance charge shows up as a lower effective rate
  const effectiveRate = relievableGross > 0 ? (totalRelief / relievableGross) * 100 : 0

  return {
    contribution, grossContribution, basicRelief, extraRelief, totalRelief, netCost, effectiveRate,
    allowance, tapered: allowance < ANNUAL_ALLOWANCE,
    overEarnings: requestedGross > earningsCap, overAllowance: relievableGross > allowance,
  }
}

export default function PensionTaxReliefCalculator() {
  // Defaults match the worked example on the page: £500 a month net on a £60,000 salary
  const [contribution, setContribution] = useState('6000')
  const [salary, setSalary] = useState('60000')
  const [scotland, setScotland] = useState(false)

  const c = parseFloat(contribution.replace(/[£,\s]/g, '')) || 0
  const s = parseFloat(salary.replace(/[£,\s]/g, '')) || 0
  const result = useMemo(() => calculate(c, s, scotland), [c, s, scotland])
  // A blank box is not a 0: the salary sets both the limit on relief and the rate
  const needsSalary = salary.trim() === ''

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-2">Your Personal Contribution a Year (net)</label>
          <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input type="text" inputMode="numeric" value={contribution} onChange={(e) => setContribution(e.target.value)} placeholder="5,000" className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Your Personal Contribution a Year (net)" /></div>
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Annual Salary</label>
          <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input type="text" inputMode="numeric" value={salary} onChange={(e) => setSalary(e.target.value)} placeholder="50,000" className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Annual Salary" /></div>
        </div>
      </div>
      <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={scotland} onChange={(e) => setScotland(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Scottish taxpayer (Scottish income tax bands)</span></label>

      {c > 0 && needsSalary && (
        <p className="text-sm text-muted-foreground" role="status">Enter your annual salary to see the relief. Type 0 if you have no earnings.</p>
      )}
      {c > 0 && !needsSalary && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-green-100 dark:bg-green-950 p-6 text-center">
            <p className="text-sm text-muted-foreground">Total Tax Relief</p>
            <p className="text-3xl font-bold text-green-700 dark:text-green-400 mt-1">{formatCurrency(result.totalRelief)}</p>
            <p className="text-sm text-muted-foreground mt-1">Your {formatCurrency(c)} becomes {formatCurrency(result.grossContribution)} in your pension</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Basic Rate Relief (20%)</p><p className="text-lg font-bold text-green-600">{formatCurrency(result.basicRelief)}</p><p className="text-xs text-muted-foreground">Auto-added by provider</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Extra Relief</p><p className="text-lg font-bold text-green-600">{formatCurrency(result.extraRelief)}</p><p className="text-xs text-muted-foreground">{result.extraRelief > 0 ? 'Claim on your tax return or online, within 4 years' : 'Nothing extra to claim'}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Net Cost to You</p><p className="text-lg font-bold">{formatCurrency(result.netCost)}</p><p className="text-xs text-muted-foreground">{result.effectiveRate.toFixed(1)}% effective relief</p></div>
          </div>

          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-1">
            <p>This works on relief at source (personal pensions, SIPPs and some workplace schemes). If your workplace scheme uses a net pay arrangement, the relief is already in your payslip and there is nothing to claim. If you earn below the Personal Allowance in such a scheme, look out for HMRC's letter about the low earner's pension payment, which you have to accept online.</p>
            <p>Extra relief covers higher, advanced and additional rate tax, plus any Personal Allowance restored when the gross contribution brings adjusted net income back towards £100,000.</p>
            {result.overEarnings && <p>Relief is limited to contributions of up to 100% of your UK earnings (or £3,600 gross if higher). The part above that gets no tax relief.</p>}
            {result.tapered && <p>Your threshold income (salary less your gross contribution) is over £200,000 and your adjusted income is over £260,000, so your annual allowance is tapered to {formatCurrency(result.allowance)}. Employer contributions count towards adjusted income and towards the allowance, so any your employer pays reduce it further.</p>}
            {result.overAllowance && <p>Gross contributions above the {formatCurrency(result.allowance)} annual allowance are taxed back through the annual allowance charge, so relief is shown on the first {formatCurrency(result.allowance)} only. Employer contributions also count, and unused allowance from the last three years can be carried forward.{result.tapered ? '' : ' Adjusted income over £260,000 (with threshold income over £200,000) tapers the allowance to as little as £10,000.'}</p>}
          </div>
        </div>
      )}
    </div>
  )
}
