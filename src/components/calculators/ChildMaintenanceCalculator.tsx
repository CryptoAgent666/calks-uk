import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// CMS rates: Child Support Act 1991 Sch 1 Pt I (gov.uk "How child maintenance is worked out"). Fixed in
// the Act, not uprated yearly; unchanged for 2026/27 (checked 26 Sep 2026).

// Reduced rate T% by qualifying children (1, 2, 3+) and relevant other children (0, 1, 2, 3+),
// reg 43 Child Support Maintenance Calculation Regulations 2012 (SI 2012/2677)
const REDUCED_T: Record<number, number[]> = {
  1: [17.0, 14.1, 13.2, 12.4],
  2: [25.0, 21.2, 19.9, 18.9],
  3: [31.0, 26.4, 24.9, 23.8],
}

// Shared care (Sch 1 para 7), reduced and basic rates only. Option 1 = 52–103 nights a year (1/7 off),
// 2 = 104–155 (2/7), 3 = 156–174 (3/7), 4 = 175 or more: halved, then a further £7 a week off for each
// child. After the reduction the amount cannot fall below £7 a week (Sch 1 para 7(7); gov.uk).
const SHARED_CARE_FRACTION: Record<number, number> = { 1: 1 / 7, 2: 2 / 7, 3: 3 / 7 }
const EQUAL_CARE_OPTION = 4
const EQUAL_CARE_PER_CHILD = 7
const MINIMUM_WEEKLY = 7

type Band = 'nil' | 'flat' | 'reduced' | 'basic' | 'basic plus'

function calculate(grossWeeklyIncome: number, children: number, nightsOption: number, otherChildren: number, onBenefit = false, childrenStaying = Infinity) {
  // Gross weekly income over £3,000 is ignored (Sch 1 para 10(3)); above that the court can top up
  const gross = Math.min(grossWeeklyIncome, 3000)
  const allKids = Math.max(Math.floor(children) || 1, 1)
  const kids = Math.min(allKids, 3)
  // Sch 1 para 7: the fractions are added up child by child and divided by the number of children
  const staying = Math.min(allKids, Math.max(1, childrenStaying))
  const share = staying / allKids

  // Deduction for other children living with the paying parent (basic and basic-plus rates)
  const otherChildReduction = otherChildren === 1 ? 0.11 : otherChildren === 2 ? 0.14 : otherChildren >= 3 ? 0.16 : 0
  const income = gross * (1 - otherChildReduction)

  // Basic rate by number of children, on reduced income up to £800
  const rate = kids === 1 ? 0.12 : kids === 2 ? 0.16 : 0.19
  // Basic-plus rate applied to the slice of income above £800 (£800.01–£3,000)
  const basicPlusRate = kids === 1 ? 0.09 : kids === 2 ? 0.12 : 0.15
  const reducedT = REDUCED_T[kids][Math.min(otherChildren, 3)]

  let weeklyAmount: number
  let band: Band
  if (onBenefit) {
    // Flat rate where the paying parent (or their partner) gets a qualifying benefit (Sch 1 para 4);
    // nil where they also have shared care of 52 nights a year or more (Sch 1 para 8)
    weeklyAmount = nightsOption >= 1 ? 0 : 7
    band = nightsOption >= 1 ? 'nil' : 'flat'
  } else if (gross < 7) {
    weeklyAmount = 0
    band = 'nil'
  } else if (gross <= 100) {
    weeklyAmount = 7
    band = 'flat'
  } else if (gross < 200) {
    // Reduced rate: flat £7 plus T% of the income between £100 and £200
    weeklyAmount = 7 + (gross - 100) * reducedT / 100
    band = 'reduced'
  } else if (income > 800) {
    // Basic rate plus: basic rate on the first £800, then the lower basic-plus rate on the excess
    weeklyAmount = 800 * rate + (income - 800) * basicPlusRate
    band = 'basic plus'
  } else {
    weeklyAmount = income * rate
    band = 'basic'
  }

  // Shared care reduction (reduced and basic rates only), then the £7 a week floor
  let sharedCareNote = ''
  const equalCare = staying < allKids
    ? 'If a child’s care by day as well as by night is truly equal, nothing is due for that child. To see what is due for the others, leave that child out and choose only the nights the others stay.'
    : 'If care by day as well as by night is truly equal, nothing is due.'
  // SI 2012/2677 reg 6: a part penny is rounded to the nearest penny at this step too, as in the DWP examples
  if (nightsOption >= 1) weeklyAmount = Math.round(Number((weeklyAmount * 100).toFixed(4))) / 100
  let floored = false
  if (nightsOption >= 1 && (band === 'reduced' || band === 'basic' || band === 'basic plus')) {
    if (nightsOption >= EQUAL_CARE_OPTION) {
      const perChild = EQUAL_CARE_PER_CHILD * staying
      weeklyAmount = weeklyAmount * (1 - 0.5 * share) - perChild
      sharedCareNote = `175 or more nights a year: ${staying < allKids ? `half off the share for ${staying} of ${allKids} children` : 'halved'}, then a further £${perChild} a week off for ${staying} child${staying > 1 ? 'ren' : ''}. ${equalCare}`
    } else {
      weeklyAmount *= 1 - SHARED_CARE_FRACTION[nightsOption] * share
      sharedCareNote = staying < allKids ? `Shared care: ${nightsOption}/7 off the share for ${staying} of ${allKids} children.` : `Shared care: reduced by ${nightsOption}/7.`
    }
    if (weeklyAmount < MINIMUM_WEEKLY) {
      weeklyAmount = MINIMUM_WEEKLY
      floored = true
    }
  } else if (band === 'flat' && nightsOption >= EQUAL_CARE_OPTION) {
    sharedCareNote = `Nights do not reduce the £7 flat rate. ${equalCare}`
  }

  return {
    weeklyAmount, monthlyAmount: weeklyAmount * 52 / 12, annualAmount: weeklyAmount * 52,
    band, rate: rate * 100, basicPlusRate: basicPlusRate * 100, reducedT, capped: grossWeeklyIncome > 3000,
    onBenefit, sharedCareNote, floored,
  }
}

export default function ChildMaintenanceCalculator() {
  const [income, setIncome] = useState('600')
  const [children, setChildren] = useState('1')
  const [nights, setNights] = useState('0')
  const [otherChildren, setOtherChildren] = useState('0')
  const [onBenefit, setOnBenefit] = useState(false)
  const [staying, setStaying] = useState('all')

  const i = parseFloat(income) || 0
  const c = parseInt(children) || 1
  const n = parseInt(nights) || 0
  const oc = Math.max(0, parseInt(otherChildren) || 0)
  const needIncome = !onBenefit && income.trim() === ''
  const chosen = parseInt(staying)
  const k = chosen < c ? chosen : c // "all" is not a number, and a choice above the number of children means all
  const result = useMemo(() => calculate(i, c, n, oc, onBenefit, k), [i, c, n, oc, onBenefit, k])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">Gross Weekly Income</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="number" min="0" max="3000" value={income} onChange={(e) => setIncome(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Gross Weekly Income" /></div><p className="text-xs text-muted-foreground mt-1">Before tax and National Insurance, after pension contributions. From a yearly figure, divide by 365 and multiply by 7.</p></div>
        <div><label className="block text-sm font-medium mb-2">Children to Pay For</label><input type="number" min="1" max="10" value={children} onChange={(e) => setChildren(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Children to Pay For" /></div>
        <div><label className="block text-sm font-medium mb-2">Shared Care (nights with you)</label><select value={nights} onChange={(e) => setNights(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Shared Care (nights with you)">
          <option value="0">Fewer than 52 nights a year</option>
          <option value="1">52–103 nights a year (1/7 off)</option>
          <option value="2">104–155 nights (2/7 off)</option>
          <option value="3">156–174 nights (3/7 off)</option>
          <option value="4">175 nights or more (half, less £7)</option>
        </select></div>
        {c > 1 && n >= 1 && !onBenefit && <div><label className="block text-sm font-medium mb-2">Children Who Stay Those Nights</label><select value={k < c ? String(k) : 'all'} onChange={(e) => setStaying(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Children Who Stay Those Nights">
          <option value="all">All {c}</option>
          {Array.from({ length: Math.min(c, 20) - 1 }, (_, x) => <option key={x + 1} value={x + 1}>{x + 1} of {c}</option>)}
        </select></div>}
        <div><label className="block text-sm font-medium mb-2">Other Children in Household</label><input type="number" min="0" max="10" value={otherChildren} onChange={(e) => setOtherChildren(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Other Children in Household" /></div>
      </div>

      <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={onBenefit} onChange={(e) => setOnBenefit(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Paying parent gets a qualifying benefit (flat rate £7): State Pension, Carer's Allowance, contribution-based JSA or ESA, Maternity Allowance and some others. Pension Credit, income-related ESA and Universal Credit worked out with no earnings count too.</span></label>

      <div className="space-y-4 animate-fade-in-up">
        <div className="rounded-2xl bg-primary/10 p-6 text-center">
          <p className="text-sm text-muted-foreground">Weekly Child Maintenance</p>
          {needIncome ? <p className="text-sm text-muted-foreground mt-1">Enter the paying parent&apos;s gross weekly income to see an amount. Type 0 if there is none.</p> : <>
          <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.weeklyAmount)}</p>
          <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.monthlyAmount)}/month &middot; {formatCurrency(result.annualAmount)}/year</p></>}
        </div>
        <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
          <p>
            {result.band === 'nil' && !needIncome && (result.onBenefit ? <>Nil rate: a flat-rate payer on a qualifying benefit with shared care of 52 nights a year or more pays nothing.</> : <>Nil rate: gross income under £7 a week.</>)}
            {result.band === 'flat' && (result.onBenefit ? <>Flat rate: £7 a week because the paying parent gets a qualifying benefit, whatever the number of children.</> : <>Flat rate: £7 a week, whatever the number of children.</>)}
            {result.band === 'reduced' && <>Reduced rate: £7 plus {result.reducedT}% of income over £100 for {c} child{c > 1 ? 'ren' : ''}.</>}
            {result.band === 'basic' && <>Basic rate: {result.rate}% for {c} child{c > 1 ? 'ren' : ''}.</>}
            {result.band === 'basic plus' && <>Basic rate plus: {result.rate}% on the first £800, then {result.basicPlusRate}% on the rest.</>}
            {result.sharedCareNote && <> {result.sharedCareNote}</>}
            {result.floored && <> Raised to the £7 a week minimum.</>}
            {result.capped && <> Income over £3,000 a week is ignored; the receiving parent can ask a court for more.</>}
          </p>
          <p className="mt-1">CMS rate bands (gross weekly income): under £7 = nil rate; £7–£100 = flat rate (£7/week); £100.01–£199.99 = reduced rate (£7 plus 17%/25%/31% of income over £100 for 1/2/3+ children, less if other children live with you); £200–£800 = basic rate (12%/16%/19%); £800.01–£3,000 = basic-plus (the basic rate on the first £800, then 9%/12%/15% on the excess).</p>
          <p className="mt-1">Shared care (reduced and basic rates): 52–103 nights a year takes off 1/7, 104–155 nights 2/7, 156–174 nights 3/7, and 175 or more halves the amount and takes a further £7 a week off for each child. The result cannot fall below £7 a week. If only some of the children stay, only their share is reduced. If they stay for different numbers of nights, the CMS adds up the fractions and divides by the number of children.</p>
          <p className="mt-1">Paying privately for another child who lives elsewhere? With income of more than £100 a week and no shared care, enter all the children, divide the result by that number and multiply by the children in the CMS case.</p>
        </div>
      </div>
    </div>
  )
}
