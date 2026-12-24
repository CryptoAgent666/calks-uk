import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// Vehicle tax (VED) at 2026/27 rates, gov.uk/vehicle-tax-rate-tables. A lease rental normally includes road
// tax for the whole contract; a buyer pays it from the second year (the first year is in the on-the-road price).
// Planned from 1 April 2027: standard £210, supplement £460.
const VED_STANDARD = 200
const VED_SUPPLEMENT = 440 // years 2 to 6, list price over £40,000 (petrol, diesel, hybrid) or £50,000 (electric)

function calculate(carPrice: number, leaseMonthly: number, leaseTerm: number, leaseDeposit: number, buyDeposit: number, financeRate: number, finTerm: number, depreciationPct: number, electric = false) {
  // Comparison period = the lease term
  const period = Math.max(1, Math.round(leaseTerm))
  const financeTerm = Math.max(1, Math.round(finTerm))

  // LEASE total cost
  const leaseTotal = leaseDeposit + leaseMonthly * period
  const leaseMonthlyEff = leaseTotal / period

  // BUY on finance: APR converted to the equivalent monthly rate
  const deposit = Math.min(Math.max(buyDeposit, 0), carPrice)
  const financeAmount = carPrice - deposit
  const monthlyRate = financeRate > 0 ? Math.pow(1 + financeRate / 100, 1 / 12) - 1 : 0
  const growth = Math.pow(1 + monthlyRate, financeTerm)
  const buyMonthly = financeAmount <= 0 ? 0 : monthlyRate > 0 ? financeAmount * monthlyRate * growth / (growth - 1) : financeAmount / financeTerm
  const paymentsInPeriod = Math.min(period, financeTerm)
  const paidInPeriod = buyMonthly * paymentsInPeriod
  // Balance still owed at the end of the comparison period (settled from the sale)
  const g = Math.pow(1 + monthlyRate, paymentsInPeriod)
  const outstanding = financeAmount <= 0 || paymentsInPeriod >= financeTerm ? 0
    : monthlyRate > 0 ? Math.max(0, financeAmount * g - buyMonthly * (g - 1) / monthlyRate)
    : Math.max(0, financeAmount - buyMonthly * paymentsInPeriod)
  const buyTotalPaid = deposit + paidInPeriod + outstanding
  const buyInterest = buyTotalPaid - carPrice

  // Resale value at the end of the comparison period
  const residualValue = carPrice * Math.pow(1 - depreciationPct / 100, period / 12)

  // Road tax the buyer pays from month 13 to the end of the comparison (unused months are refunded on sale)
  const taxedYears = Math.max(0, period - 12) / 12
  const supplementYears = Math.max(0, Math.min(period, 72) - 12) / 12
  const expensive = carPrice > (electric ? 50000 : 40000)
  const roadTax = VED_STANDARD * taxedYears + (expensive ? VED_SUPPLEMENT * supplementYears : 0)

  const buyNetCost = buyTotalPaid + roadTax - residualValue
  const buyMonthlyEff = buyNetCost / period

  const leaseBetter = leaseTotal < buyNetCost

  return { leaseTotal, leaseMonthlyEff, buyMonthly, paymentsInPeriod, paidInPeriod, outstanding, buyTotalPaid, buyInterest, residualValue, roadTax, expensive, buyNetCost, buyMonthlyEff, leaseBetter, difference: Math.abs(leaseTotal - buyNetCost) }
}

export default function CarLeaseVsBuyCalculator() {
  const [price, setPrice] = useState('25000')
  const [leaseM, setLeaseM] = useState('280')
  const [leaseT, setLeaseT] = useState('36')
  const [leaseDep, setLeaseDep] = useState('1500')
  const [buyDep, setBuyDep] = useState('5000')
  const [rate, setRate] = useState('7.9')
  const [finTerm, setFinTerm] = useState('36')
  const [dep, setDep] = useState('15')
  const [electric, setElectric] = useState(false)

  const p = parseFloat(price.replace(/[£,\s]/g, '')) || 0
  const result = useMemo(() => calculate(p, parseFloat(leaseM)||0, Math.min(120, parseInt(leaseT)||36), parseFloat(leaseDep.replace(/[£,\s]/g, ''))||0, parseFloat(buyDep.replace(/[£,\s]/g, ''))||0, Math.min(100, parseFloat(rate)||0), Math.min(120, parseInt(finTerm)||36), parseFloat(dep)||15, electric), [p, leaseM, leaseT, leaseDep, buyDep, rate, finTerm, dep, electric])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="sm:col-span-4"><label className="block text-sm font-medium mb-2">Car Price</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Car Price" /></div></div>
        <div className="sm:col-span-4"><label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={electric} onChange={(e) => setElectric(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Electric car (the road tax supplement starts above £50,000 instead of £40,000)</span></label></div>
        <div className="sm:col-span-4 border-t border-border pt-4"><p className="text-sm font-semibold">Lease Option</p></div>
        <div><label className="block text-sm font-medium mb-2">Monthly</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="number" min="0" value={leaseM} onChange={(e) => setLeaseM(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Monthly" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Term (months)</label><input type="number" min="12" max="48" value={leaseT} onChange={(e) => setLeaseT(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Term (months)" /></div>
        <div><label className="block text-sm font-medium mb-2">Initial Payment</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={leaseDep} onChange={(e) => setLeaseDep(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Initial Payment" /></div></div>
        <div className="sm:col-span-4 border-t border-border pt-4"><p className="text-sm font-semibold">Buy Option (Finance)</p></div>
        <div><label className="block text-sm font-medium mb-2">Deposit</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={buyDep} onChange={(e) => setBuyDep(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Deposit" /></div></div>
        <div><label className="block text-sm font-medium mb-2">APR (%)</label><input type="number" min="0" max="20" step="0.1" value={rate} onChange={(e) => setRate(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="APR (%)" /></div>
        <div><label className="block text-sm font-medium mb-2">Finance Term (months)</label><input type="number" min="12" max="84" value={finTerm} onChange={(e) => setFinTerm(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Finance Term (months)" /></div>
        <div><label className="block text-sm font-medium mb-2">Depreciation (%/yr)</label><input type="number" min="5" max="30" value={dep} onChange={(e) => setDep(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Depreciation (%/yr)" /></div>
      </div>

      {p > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-2 gap-4">
            <div className={`rounded-2xl p-5 text-center ${result.leaseBetter ? 'bg-green-100 dark:bg-green-950 border-2 border-green-300 dark:border-green-800' : 'border border-border'}`}>
              <p className="text-sm font-medium">Lease</p>
              <p className="text-2xl font-bold mt-1">{formatCurrency(result.leaseTotal)}</p>
              <p className="text-xs text-muted-foreground">{formatCurrency(result.leaseMonthlyEff)}/month effective</p>
              {result.leaseBetter && <span className="inline-block mt-2 text-xs bg-green-600 text-white px-2 py-0.5 rounded-full">Cheaper</span>}
            </div>
            <div className={`rounded-2xl p-5 text-center ${!result.leaseBetter ? 'bg-green-100 dark:bg-green-950 border-2 border-green-300 dark:border-green-800' : 'border border-border'}`}>
              <p className="text-sm font-medium">Buy (net of resale)</p>
              <p className="text-2xl font-bold mt-1">{formatCurrency(result.buyNetCost)}</p>
              <p className="text-xs text-muted-foreground">{formatCurrency(result.buyMonthlyEff)}/month effective</p>
              {!result.leaseBetter && <span className="inline-block mt-2 text-xs bg-green-600 text-white px-2 py-0.5 rounded-full">Cheaper</span>}
            </div>
          </div>
          <div className="rounded-xl border border-border p-4 text-sm space-y-2">
            <div className="flex justify-between"><span className="text-muted-foreground">Finance payment</span><span className="font-medium">{formatCurrency(result.buyMonthly)}/month</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Deposit + {result.paymentsInPeriod} payments</span><span className="font-medium">{formatCurrency(result.buyTotalPaid - result.outstanding)}</span></div>
            {result.outstanding > 0 && <div className="flex justify-between"><span className="text-muted-foreground">Balance to settle at month {leaseT}</span><span className="font-medium">{formatCurrency(result.outstanding)}</span></div>}
            <div className="flex justify-between"><span className="text-muted-foreground">Interest paid</span><span className="font-medium">{formatCurrency(result.buyInterest)}</span></div>
            {result.roadTax > 0 && <div className="flex justify-between"><span className="text-muted-foreground">Road tax from year 2{result.expensive ? ' (with £440 supplement)' : ''}</span><span className="font-medium">{formatCurrency(result.roadTax)}</span></div>}
            <div className="flex justify-between"><span className="text-muted-foreground">Estimated resale value at month {leaseT}</span><span className="font-medium">−{formatCurrency(result.residualValue)}</span></div>
            <p className="text-xs text-muted-foreground pt-1">Compared over the lease term. A lease rental normally includes road tax, so the buy side adds vehicle tax from the second year at the 2026/27 rate of £200 a year, plus the £440 a year expensive car supplement in years 2 to 6 for a car over £40,000 (£50,000 if electric). Both are planned to rise from 1 April 2027, to £210 and £460. Insurance and servicing are left out, as you pay them either way unless your lease includes a maintenance package.</p>
          </div>
          <div className="rounded-xl bg-primary/10 p-4 text-center text-sm">
            {result.leaseBetter ? 'Leasing' : 'Buying'} saves you <span className="font-bold text-primary">{formatCurrency(result.difference)}</span> over {leaseT} months
          </div>
        </div>
      )}
    </div>
  )
}
