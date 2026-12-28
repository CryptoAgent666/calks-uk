import { useState, useMemo } from 'react'
import { formatCurrency, yearsInput } from '@/utils'
import { MORTGAGE_AVG } from '@/data/mortgage-rates'

// First-year rent most landlords charge on the share they own (gov.uk, the limit on new homes is 3%)
const TYPICAL_RENT_RATE = 0.0275
// No further tax is due on a staged purchase until the owner holds more than this share
const STAGED_TAX_SHARE = 80

type Nation = 'eni' | 'wales' | 'scotland'
type Band = [upTo: number, rate: number]
// SDLT residential rates from 1 April 2025; first-time buyer relief does not apply to staircasing (SDLTM29890)
const SDLT: Band[] = [[125_000, 0], [250_000, 0.02], [925_000, 0.05], [1_500_000, 0.1], [Infinity, 0.12]]
// LTT main residential rates from 10 October 2022
const LTT: Band[] = [[225_000, 0], [400_000, 0.06], [750_000, 0.075], [1_500_000, 0.1], [Infinity, 0.12]]

function bandTax(price: number, bands: Band[]) {
  let tax = 0
  let from = 0
  for (const [upTo, rate] of bands) {
    tax += Math.max(0, Math.min(price, upTo) - from) * rate
    from = upTo
  }
  return tax
}

function calculate(currentShare: number, propertyValue: number, targetShare: number, mortgageRate: number, term: number, rentNow: number | null, nation: Nation, staged: boolean, paidSoFar: number, paidPast80: number, fees: number) {
  const additionalSharePct = targetShare - currentShare
  const additionalCost = propertyValue * (additionalSharePct / 100)

  // Rent falls in proportion to the landlord's share
  const rentEstimated = rentNow === null // blank, not 0
  const oldRent = rentEstimated ? (propertyValue * ((100 - currentShare) / 100) * TYPICAL_RENT_RATE) / 12 : rentNow
  const newRent = currentShare < 100 ? oldRent * ((100 - targetShare) / (100 - currentShare)) : 0
  const rentSaving = oldRent - newRent

  // Mortgage on additional share
  const monthlyRate = mortgageRate / 100 / 12
  const payments = term * 12
  const additionalMonthly = monthlyRate > 0 ? additionalCost * (monthlyRate * Math.pow(1 + monthlyRate, payments)) / (Math.pow(1 + monthlyRate, payments) - 1) : additionalCost / payments

  // Linked transactions: tax on everything paid so far, times this payment's share of the total
  const taxed = staged && targetShare > STAGED_TAX_SHARE && nation !== 'scotland'
  const alreadyPaid = paidSoFar > 0 ? paidSoFar : propertyValue * (currentShare / 100)
  const total = alreadyPaid + additionalCost
  const bands = nation === 'wales' ? LTT : SDLT
  // Each later step raises the average rate, so earlier steps past 80% owe the difference (HMRC shared ownership guidance, example 2)
  const topUp = taxed && currentShare > STAGED_TAX_SHARE && alreadyPaid > 0
    ? Math.min(paidPast80, alreadyPaid) * (bandTax(total, bands) / total - bandTax(alreadyPaid, bands) / alreadyPaid)
    : 0
  const landTax = taxed && total > 0 ? (bandTax(total, bands) * additionalCost) / total + topUp : 0

  return { additionalSharePct, additionalCost, rentEstimated, oldRent, newRent, rentSaving, additionalMonthly, netMonthlyCost: additionalMonthly - rentSaving, taxed, landTax, topUp, cashNeeded: additionalCost + landTax + fees }
}

export default function SharedOwnershipStaircasingCalculator() {
  const [share, setShare] = useState('25')
  const [value, setValue] = useState('300000')
  const [target, setTarget] = useState('50')
  const [rent, setRent] = useState('')
  const [rate, setRate] = useState(String(MORTGAGE_AVG.two))
  const [term, setTerm] = useState('25')
  const [fees, setFees] = useState('1500')
  const [nation, setNation] = useState<Nation>('eni')
  const [election, setElection] = useState('full')
  const [paid, setPaid] = useState('')
  const [paidPast80, setPaidPast80] = useState('')

  const money = (s: string) => Math.max(0, parseFloat(s.replace(/[£,\s]/g, '')) || 0)
  const cs = Math.min(100, Math.max(0, parseFloat(share) || 0))
  const v = money(value)
  const ts = Math.min(100, Math.max(0, parseFloat(target) || 0))
  const r = Math.min(100, Math.max(0, parseFloat(rate) || 0))
  const t = Math.min(60, Math.max(1, yearsInput(term) || 25))
  const staged = election === 'staged'
  const result = useMemo(() => calculate(cs, v, ts, r, t, rent.trim() ? money(rent) : null, nation, staged, money(paid), money(paidPast80), money(fees)), [cs, v, ts, r, t, rent, nation, staged, paid, paidPast80, fees])
  const taxName = nation === 'wales' ? 'Land Transaction Tax' : 'Stamp Duty'
  const step = ts - cs
  const noShare = share.trim() === ''
  const noLoanTerms = rate.trim() === '' || !(yearsInput(term) > 0)

  const box = 'w-full rounded-xl border border-input bg-background py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'
  const moneyField = (label: string, val: string, set: (s: string) => void, placeholder?: string) => (
    <div><label className="block text-sm font-medium mb-2">{label}</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={val} onChange={(e) => set(e.target.value)} placeholder={placeholder} className={`${box} px-8`} aria-label={label} /></div></div>
  )
  const numField = (label: string, val: string, set: (s: string) => void, min: number, max: number, stepBy: number) => (
    <div><label className="block text-sm font-medium mb-2">{label}</label><input type="number" min={min} max={max} step={stepBy} value={val} onChange={(e) => set(e.target.value)} className={`${box} px-4`} aria-label={label} /></div>
  )

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {numField('Current Share (%)', share, setShare, 1, 99, 1)}
        {numField('Target Share (%)', target, setTarget, 2, 100, 1)}
        {moneyField('Current Property Value', value, setValue)}
        {moneyField('Current Monthly Rent (optional)', rent, setRent, 'estimated at 2.75%')}
        {numField('Mortgage Rate (%)', rate, setRate, 0, 15, 0.01)}
        {numField('Mortgage Term (years)', term, setTerm, 1, 40, 1)}
        {moneyField('Valuation, Legal, Landlord and Lender Fees', fees, setFees)}
        <div className="sm:col-span-2"><label className="block text-sm font-medium mb-2">Home Is In</label><select value={nation} onChange={(e) => setNation(e.target.value as Nation)} className={`${box} px-4`} aria-label="Home Is In"><option value="eni">England or Northern Ireland</option><option value="wales">Wales</option><option value="scotland">Scotland</option></select></div>
        {nation !== 'scotland' && <div className="sm:col-span-2"><label className="block text-sm font-medium mb-2">Tax When You First Bought</label><select value={election} onChange={(e) => setElection(e.target.value)} className={`${box} px-4`} aria-label="Tax When You First Bought"><option value="full">Worked out on the full value</option><option value="staged">In stages, on my share only</option></select></div>}
        {result.taxed && moneyField('Paid for Shares So Far (optional)', paid, setPaid, 'estimated from today\'s value')}
        {result.taxed && cs > STAGED_TAX_SHARE && moneyField('Of That, Paid for the Step Past 80% and Any Since (optional)', paidPast80, setPaidPast80, 'for the tax top-up')}
      </div>

      {v > 0 && noShare && <p className="text-sm text-muted-foreground" role="status">Enter your current share to see the cost.</p>}

      {v > 0 && !noShare && ts <= cs && (
        <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">Enter a target share above your current {cs}%.</p>
      )}

      {v > 0 && !noShare && ts > cs && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Cost to Buy Extra {result.additionalSharePct}%</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.additionalCost)}</p>
            <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.cashNeeded)} with fees{result.taxed ? ` and ${formatCurrency(result.landTax)} of ${taxName}` : ''}</p>
          </div>
          {noLoanTerms && <p className="text-sm text-muted-foreground" role="status">Enter the mortgage rate and the term to see the extra mortgage and the net cost.</p>}
          <div className={`grid grid-cols-2 gap-3 ${noLoanTerms ? '' : 'sm:grid-cols-4'}`}>
            {!noLoanTerms && <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Extra Mortgage</p><p className="text-lg font-bold">{formatCurrency(result.additionalMonthly)}<wbr />/mo</p></div>}
            <div className="rounded-xl bg-green-100 dark:bg-green-950 p-3 text-center"><p className="text-xs text-muted-foreground">Rent Saving</p><p className="text-lg font-bold text-green-700 dark:text-green-400">{formatCurrency(result.rentSaving)}<wbr />/mo</p></div>
            {!noLoanTerms && <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">{result.netMonthlyCost >= 0 ? 'Net Monthly Cost' : 'Net Monthly Saving'}</p><p className="text-lg font-bold">{formatCurrency(Math.abs(result.netMonthlyCost))}</p></div>}
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">New Rent</p><p className="text-lg font-bold">{formatCurrency(result.newRent)}<wbr />/mo</p></div>
          </div>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-2">
            {result.rentEstimated && <p>Rent is estimated at 2.75% a year of the landlord's share at today's value ({formatCurrency(result.oldRent)}/mo now). Enter the rent on your statement for a better figure.</p>}
            {fees.trim() === '1500' && <p>The £1,500 of fees is only our starting figure, so replace it with your quotes. In England the landlord's part is about £150 to £500.</p>}
            {nation === 'eni' && step < 10 && <p>Check your lease allows a step this small. In England many leases set a 10% minimum and newer ones 5%, or 1% a year for the first 15 years. Steps of 2%, 3% and 4% are not allowed. Northern Ireland's Co-Ownership scheme uses 5% steps.</p>}
            {nation === 'eni' && step === 1 && <p>If this is the yearly 1% step on a home bought since 1 April 2021, the price is the original price moved in line with the House Price Index, not today's valuation. The landlord charges no fee and you need no new valuation unless you or the landlord ask for one, so lower the fees above.</p>}
            {nation === 'scotland' && <p>In Scotland shares are 25%, 50% or 75%, you can buy more after a year in the home, and you pay an Occupancy Charge set by the housing association. Enter that charge as your rent. LBTT is not worked out here.</p>}
            {nation !== 'scotland' && staged && ts <= STAGED_TAX_SHARE && <p>No {taxName} is due on this step, because your share stays at 80% or less.</p>}
            {result.taxed && <p>{taxName} is worked out on the total you have paid for shares, then on this payment's part of it. {cs > STAGED_TAX_SHARE ? (money(paidPast80) > 0 ? `It includes a top-up of ${formatCurrency(result.topUp)} on your earlier steps past 80%, at today's rates. ` : 'The step that took you past 80%, and any since, can need a top-up, which is not included until you enter what you paid for them. ') : ''}{nation === 'eni' ? 'If the lease was first granted before 12 March 2008, more tax can be due on the first share too. ' : ''}Ask your conveyancer for the exact figure.</p>}
            {nation === 'eni' && ts === 75 && result.oldRent > 0 && <p>In England, Older Persons Shared Ownership stops at 75% and you then pay no rent on the rest. On that scheme your new rent is £0 and you save the full {formatCurrency(result.oldRent)}/mo.</p>}
            <p>At 100% you stop paying rent. A flat normally stays leasehold, so service charges carry on.</p>
          </div>
        </div>
      )}
    </div>
  )
}
