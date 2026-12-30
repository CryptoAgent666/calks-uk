import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// Tax-Free Childcare: for every £8 you pay, govt adds £2 (max £2,000/child/year)
// i.e. govt pays 20% of the provider's bill (25% on top of the parent's 80%)
const TFC_RATE = 0.20
const TFC_MAX_GOVT = 2_000

// Funded hours in England: 15 hours for every 3-4 year old; 30 hours for working parents from 9 months (since Sept 2025).
// Both are for 38 weeks a year (term time) or stretched over more weeks at fewer hours.
// Scotland: 1,140 hours a year for every 3 and 4-year-old (mygov.scot). Wales: up to 30 hours for up to 48 weeks, working
// parents of 3 and 4-year-olds (gov.wales). Northern Ireland: the Childcare Subsidy Scheme takes 15% off the bill before
// Tax-Free Childcare, up to £203 a month per child or £406 at the disability rate, TFC users only (early-years.org/nicss).
// spread: the yearly total can be used over more weeks at fewer hours. Not in Wales, where hours unused in a week are lost.
const SUPPORT = {
  none: { hours: 0, weeks: 0, spread: false },
  eng15: { hours: 15, weeks: 38, spread: true },
  eng30: { hours: 30, weeks: 38, spread: true },
  scotland: { hours: 30, weeks: 38, spread: true },
  wales: { hours: 30, weeks: 48, spread: false },
  ni: { hours: 0, weeks: 0, spread: false },
}
type Support = keyof typeof SUPPORT
const NI_SUBSIDY_RATE = 0.15
const NI_SUBSIDY_CAP = 203
const NI_SUBSIDY_CAP_DISABLED = 406
const TFC_MAX_DISABLED = 4_000

// Universal Credit childcare element 2026/27: up to 85% of costs, monthly caps
const UC_RATE = 0.85
const UC_CAP_ONE = 1_071.09
const UC_CAP_TWO_PLUS = 1_836.16

function calculate(weeklyCost: number, weeksPerYear: number, children: number, support: Support, useTFC: boolean, hoursPerWeek = 50, disabled = false) {
  const annualCost = weeklyCost * weeksPerYear * children

  // Value funded hours at the setting's own hourly rate, for the weeks the child actually attends
  const scheme = SUPPORT[support]
  const attended = Math.max(0, hoursPerWeek)
  const spreadOut = scheme.spread && weeksPerYear > scheme.weeks && attended < scheme.hours
  const fundedHours = spreadOut
    ? Math.min(scheme.hours * scheme.weeks, attended * weeksPerYear)
    : Math.min(scheme.hours, attended) * Math.min(scheme.weeks, weeksPerYear)
  const freeHoursValue = fundedHours > 0 ? fundedHours * (weeklyCost / hoursPerWeek) * children : 0

  const afterFreeHours = Math.max(0, annualCost - freeHoursValue)

  // Northern Ireland: 15% off the bill first, then Tax-Free Childcare on what is left
  const niCap = (disabled ? NI_SUBSIDY_CAP_DISABLED : NI_SUBSIDY_CAP) * 12 * children
  const niSubsidy = support === 'ni' && useTFC ? Math.min(afterFreeHours * NI_SUBSIDY_RATE, niCap) : 0
  const tfcBill = afterFreeHours - niSubsidy

  let tfcSaving = 0
  if (useTFC) {
    // TFC: govt pays 20% of the bill, capped at £2,000 per child (£4,000 if disabled)
    tfcSaving = Math.min(tfcBill * TFC_RATE, (disabled ? TFC_MAX_DISABLED : TFC_MAX_GOVT) * children)
  }

  const finalCost = tfcBill - tfcSaving
  const monthlyCost = finalCost / 12

  // Comparison only: the most the UC childcare element could repay on the same bill (cannot be claimed alongside TFC)
  const ucMonthlyCap = children >= 2 ? UC_CAP_TWO_PLUS : UC_CAP_ONE
  const ucMax = Math.min((afterFreeHours / 12) * UC_RATE, ucMonthlyCap) * 12

  return { annualCost, fundedHours, spreadOut, freeHoursValue, afterFreeHours, niSubsidy, tfcSaving, finalCost, monthlyCost, totalSaving: annualCost - finalCost, ucMax, ucMonthlyCap }
}

export default function ChildcareCostCalculator() {
  const [weekly, setWeekly] = useState('250')
  const [hours, setHours] = useState('50')
  const [weeks, setWeeks] = useState('50')
  const [children, setChildren] = useState('1')
  const [support, setSupport] = useState<Support>('none')
  const [tfc, setTfc] = useState(true)
  const [disabled, setDisabled] = useState(false)

  const w = parseFloat(weekly.replace(/[£,\s]/g, '')) || 0
  const h = parseFloat(hours) || 50
  const wk = parseFloat(weeks) || 50
  const c = parseInt(children) || 1
  const result = useMemo(() => calculate(w, wk, c, support, tfc, h, disabled), [w, wk, c, support, tfc, h, disabled])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div><label className="block text-sm font-medium mb-2">Weekly Cost per Child</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={weekly} onChange={(e) => setWeekly(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Weekly childcare cost per child" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Hours/Week</label><input type="number" min="1" max="60" value={hours} onChange={(e) => setHours(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Hours of childcare per week" /><p className="text-xs text-muted-foreground mt-1">The hours your weekly fee covers. They change the result only when you pick funded hours below.</p></div>
        <div><label className="block text-sm font-medium mb-2">Weeks/Year</label><input type="number" min="1" max="52" value={weeks} onChange={(e) => setWeeks(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Weeks/Year" /></div>
        <div><label className="block text-sm font-medium mb-2">Number of Children</label><input type="number" min="1" max="5" value={children} onChange={(e) => setChildren(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Number of Children" /></div>
      </div>
      <div className="space-y-2">
        <div>
          <label htmlFor="cc-free" className="block text-sm font-medium mb-2">Funded hours or subsidy</label>
          <select id="cc-free" value={support} onChange={(e) => setSupport(e.target.value as Support)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Funded hours or subsidy">
            <option value="none">None</option>
            <option value="eng15">England: 15 hours, 38 weeks (every 3 and 4-year-old, some 2-year-olds)</option>
            <option value="eng30">England: 30 hours, 38 weeks (working parents, from 9 months)</option>
            <option value="scotland">Scotland: 30 hours, 38 weeks (every 3 and 4-year-old, some 2-year-olds)</option>
            <option value="wales">Wales: up to 30 hours, 48 weeks (working parents, ages 3 and 4)</option>
            <option value="ni">Northern Ireland: 15% Childcare Subsidy (with Tax-Free Childcare)</option>
          </select>
          {support === 'ni' && !tfc && <p className="mt-2 text-xs text-muted-foreground">The subsidy is only for families who use Tax-Free Childcare. Tick the box below to include both.</p>}
          {result.spreadOut && <p className="text-xs text-muted-foreground mt-1">This spreads the yearly funded hours over all the weeks you use. Not every setting offers that, so ask yours.</p>}
        </div>
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={tfc} onChange={(e) => setTfc(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Tax-Free Childcare (up to £2,000/child/year from govt)</span></label>
        {tfc && <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={disabled} onChange={(e) => setDisabled(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">{c >= 2 ? 'Each child is disabled' : 'My child is disabled'} (Tax-Free Childcare up to £4,000/child/year)</span></label>}
        {weekly === '250' && <p className="text-xs text-muted-foreground">£250 is only an example. The Coram survey for 2026 found an average of £189 for 25 hours of nursery in England for a child under two with no funded hours. Type in your own fee.</p>}
        {c >= 2 && <p className="text-xs text-muted-foreground">This treats every child the same. If their fees, hours or support differ, work out each child separately and add the results.</p>}
      </div>

      {w > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Your Annual Childcare Cost</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.finalCost)}</p>
            <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.monthlyCost)}/month</p>
          </div>
          {!(parseFloat(hours) && parseFloat(weeks) && parseInt(children)) && <p className="text-xs text-muted-foreground">Boxes left empty or at 0 are counted as {[!parseFloat(hours) && '50 hours a week', !parseFloat(weeks) && '50 weeks a year', !parseInt(children) && '1 child'].filter(Boolean).join(', ')}.</p>}
          {result.totalSaving > 0 && (
            <div className="rounded-xl bg-green-100 dark:bg-green-950 p-4 text-center">
              <p className="text-xs text-muted-foreground">Total Saving from Govt Support</p>
              <p className="text-xl font-bold text-green-700 dark:text-green-400">{formatCurrency(result.totalSaving)}<wbr />/year</p>
            </div>
          )}
          <table className="w-full text-sm">
            <tbody>
              <tr className="border-b border-border/50"><td className="py-2">Gross Annual Cost</td><td className="text-right tabular-nums">{formatCurrency(result.annualCost)}</td></tr>
              {result.freeHoursValue > 0 && <tr className="border-b border-border/50"><td className="py-2 text-green-600">{result.fundedHours.toLocaleString('en-GB')} funded hours a year ({formatCurrency(w / h)}/hour)</td><td className="text-right tabular-nums text-green-600">-{formatCurrency(result.freeHoursValue)}</td></tr>}
              {result.niSubsidy > 0 && <tr className="border-b border-border/50"><td className="py-2 text-green-600">Northern Ireland Childcare Subsidy</td><td className="text-right tabular-nums text-green-600">-{formatCurrency(result.niSubsidy)}</td></tr>}
              {result.tfcSaving > 0 && <tr className="border-b border-border/50"><td className="py-2 text-green-600">Tax-Free Childcare</td><td className="text-right tabular-nums text-green-600">-{formatCurrency(result.tfcSaving)}</td></tr>}
              <tr className="font-semibold"><td className="py-2 text-primary">You Pay</td><td className="text-right tabular-nums text-primary">{formatCurrency(result.finalCost)}</td></tr>
            </tbody>
          </table>
          {result.afterFreeHours > 0 && (
            <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
              <p>For comparison, the Universal Credit childcare element could repay up to <span className="font-medium text-foreground">{formatCurrency(result.ucMax)}/year</span> of the same bill (85% of costs, capped at {formatCurrency(result.ucMonthlyCap)} a month for {c >= 2 ? 'two or more children' : 'one child'}). You cannot get it and Tax-Free Childcare at the same time.</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
