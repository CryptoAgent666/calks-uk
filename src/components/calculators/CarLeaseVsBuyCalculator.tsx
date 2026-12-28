import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// Vehicle tax (VED). A lease rental normally includes road tax for the whole contract; a buyer pays it from the
// second year (the first year is in the on-the-road price). The second year of a car bought now starts after
// 1 April 2027, so these are the 2027/28 rates in Budget 2026 (OOTLAR Annex A). 2026/27: £200 and £440.
const VED_STANDARD = 210
const VED_SUPPLEMENT = 460 // years 2 to 6, list price over £40,000 (petrol, diesel, hybrid) or £50,000 (electric)

function calculate(carPrice: number, leaseMonthly: number, leaseTerm: number, leaseDeposit: number, buyDeposit: number, financeRate: number, finTerm: number, depreciationPct: number, electric = false, balloon = 0) {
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
  // PCP: the final payment falls due with the last instalment, so only the rest is repaid monthly. £0 is hire purchase.
  const finalPayment = Math.min(Math.max(balloon, 0), financeAmount)
  const repaidMonthly = financeAmount - finalPayment / growth
  const buyMonthly = financeAmount <= 0 ? 0 : monthlyRate > 0 ? repaidMonthly * monthlyRate * growth / (growth - 1) : (financeAmount - finalPayment) / financeTerm
  const paymentsInPeriod = Math.min(period, financeTerm)
  const paidInPeriod = buyMonthly * paymentsInPeriod
  // Balance still owed at the end of the comparison period (settled from the sale), or the PCP final payment
  const g = Math.pow(1 + monthlyRate, paymentsInPeriod)
  const outstanding = financeAmount <= 0 ? 0
    : paymentsInPeriod >= financeTerm ? finalPayment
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

  // At the end of a PCP you can hand the car back instead of paying a final payment that is more than it is worth
  const handBack = finalPayment > 0 && period === financeTerm && residualValue < finalPayment
  const buyNetCost = handBack ? deposit + paidInPeriod + roadTax : buyTotalPaid + roadTax - residualValue
  const buyMonthlyEff = buyNetCost / period

  const leaseBetter = leaseTotal < buyNetCost

  return { period, financeTerm, finalPayment, handBack, leaseTotal, leaseMonthlyEff, buyMonthly, paymentsInPeriod, paidInPeriod, outstanding, buyTotalPaid, buyInterest, residualValue, roadTax, expensive, buyNetCost, buyMonthlyEff, leaseBetter, difference: Math.abs(leaseTotal - buyNetCost) }
}

export default function CarLeaseVsBuyCalculator() {
  const [price, setPrice] = useState('25000')
  const [leaseM, setLeaseM] = useState('280')
  const [leaseT, setLeaseT] = useState('36')
  const [leaseDep, setLeaseDep] = useState('1500')
  const [buyDep, setBuyDep] = useState('5000')
  const [rate, setRate] = useState('7.9')
  const [finTerm, setFinTerm] = useState('36')
  const [dep, setDep] = useState('20')
  const [balloon, setBalloon] = useState('0')
  const [electric, setElectric] = useState(false)

  const p = parseFloat(price.replace(/[£,\s]/g, '')) || 0
  const needed = [parseFloat(leaseM) > 0 ? '' : 'monthly lease rental', rate.trim() === '' && (parseFloat(buyDep.replace(/[£,\s]/g, '')) || 0) < p ? 'APR (0 for interest-free finance)' : ''].filter(Boolean)
  const result = useMemo(() => calculate(p, parseFloat(leaseM)||0, Math.min(120, parseInt(leaseT)||36), parseFloat(leaseDep.replace(/[£,\s]/g, ''))||0, parseFloat(buyDep.replace(/[£,\s]/g, ''))||0, Math.min(100, parseFloat(rate)||0), Math.min(120, parseInt(finTerm)||36), dep.trim() === '' ? 20 : Math.min(100, Math.max(0, parseFloat(dep) || 0)), electric, parseFloat(balloon.replace(/[£,\s]/g, ''))||0), [p, leaseM, leaseT, leaseDep, buyDep, rate, finTerm, dep, electric, balloon])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="col-span-2 sm:col-span-4"><label className="block text-sm font-medium mb-2">Car Price</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Car Price" /></div></div>
        <div className="col-span-2 sm:col-span-4"><label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={electric} onChange={(e) => setElectric(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Electric car (the road tax supplement starts above £50,000 instead of £40,000)</span></label></div>
        <div className="col-span-2 sm:col-span-4 border-t border-border pt-4"><p className="text-sm font-semibold">Lease Option</p></div>
        <div><label className="block text-sm font-medium mb-2">Monthly</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="number" min="0" value={leaseM} onChange={(e) => setLeaseM(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Monthly" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Term (months)</label><input type="number" min="12" max="48" value={leaseT} onChange={(e) => setLeaseT(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Term (months)" /></div>
        <div><label className="block text-sm font-medium mb-2">Initial Payment</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={leaseDep} onChange={(e) => setLeaseDep(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Initial Payment" /></div></div>
        <div className="col-span-2 sm:col-span-4 border-t border-border pt-4"><p className="text-sm font-semibold">Buy Option (Finance)</p></div>
        <div><label className="block text-sm font-medium mb-2">Deposit</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={buyDep} onChange={(e) => setBuyDep(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Deposit" /></div></div>
        <div><label className="block text-sm font-medium mb-2">APR (%)</label><input type="number" min="0" max="20" step="0.1" value={rate} onChange={(e) => setRate(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="APR (%)" /></div>
        <div><label className="block text-sm font-medium mb-2">Finance Term (months)</label><input type="number" min="12" max="84" value={finTerm} onChange={(e) => setFinTerm(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Finance Term (months)" /></div>
        <div><label className="block text-sm font-medium mb-2">Depreciation (%/yr)</label><input type="number" min="5" max="30" value={dep} onChange={(e) => setDep(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Depreciation (%/yr)" /></div>
        <p className="col-span-2 sm:col-span-4 text-xs text-muted-foreground">20% a year is a 49% loss over three years. Published averages run from 42%, about 17% a year (webuyanycar), to 54%, about 23% a year (Auto Express forecast for new cars, September 2026). Models differ a lot, so look up yours.</p>
        <div className="col-span-2 sm:col-span-4"><label className="block text-sm font-medium mb-2">Final Payment (PCP)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={balloon} onChange={(e) => setBalloon(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Final Payment (PCP)" /></div><p className="text-xs text-muted-foreground mt-1">The optional or balloon payment on a PCP quote. Leave at 0 for hire purchase</p></div>
      </div>

      {p > 0 && needed.length > 0 && <p className="text-sm text-muted-foreground">Enter the {needed.join(' and the ')} to compare the two.</p>}
      {p > 0 && needed.length === 0 && (
        <div className="space-y-4 animate-fade-in-up">
          {[leaseT, finTerm, dep].some((v) => v.trim() === '') && <p className="text-xs text-muted-foreground">An empty term counts as 36 months and empty depreciation as 20% a year.</p>}
          <div className="grid grid-cols-2 gap-4">
            <div className={`rounded-2xl p-5 text-center ${result.leaseBetter ? 'bg-green-100 dark:bg-green-950 border-2 border-green-300 dark:border-green-800' : 'border border-border'}`}>
              <p className="text-sm font-medium">Lease</p>
              <p className="text-xl sm:text-2xl font-bold mt-1">{formatCurrency(result.leaseTotal)}</p>
              <p className="text-xs text-muted-foreground">{formatCurrency(result.leaseMonthlyEff)}/month effective</p>
              {result.leaseBetter && <span className="inline-block mt-2 text-xs bg-green-700 text-white px-2 py-0.5 rounded-full">Cheaper</span>}
            </div>
            <div className={`rounded-2xl p-5 text-center ${!result.leaseBetter ? 'bg-green-100 dark:bg-green-950 border-2 border-green-300 dark:border-green-800' : 'border border-border'}`}>
              <p className="text-sm font-medium">{result.handBack ? 'PCP, then hand back' : 'Buy (net of resale)'}</p>
              <p className="text-xl sm:text-2xl font-bold mt-1">{formatCurrency(result.buyNetCost)}</p>
              <p className="text-xs text-muted-foreground">{formatCurrency(result.buyMonthlyEff)}/month effective</p>
              {!result.leaseBetter && <span className="inline-block mt-2 text-xs bg-green-700 text-white px-2 py-0.5 rounded-full">Cheaper</span>}
            </div>
          </div>
          <div className="rounded-xl border border-border p-4 text-sm space-y-2">
            <div className="flex justify-between"><span className="text-muted-foreground">Finance payment</span><span className="font-medium">{formatCurrency(result.buyMonthly)}/month</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Deposit + {result.paymentsInPeriod} payments</span><span className="font-medium">{formatCurrency(result.buyTotalPaid - result.outstanding)}</span></div>
            {result.outstanding > 0 && !result.handBack && <div className="flex justify-between"><span className="text-muted-foreground">{result.period >= result.financeTerm ? 'Final payment' : `Balance to settle at month ${result.period}`}</span><span className="font-medium">{formatCurrency(result.outstanding)}</span></div>}
            <div className="flex justify-between"><span className="text-muted-foreground">Interest paid</span><span className="font-medium">{formatCurrency(result.buyInterest)}</span></div>
            {result.roadTax > 0 && <div className="flex justify-between"><span className="text-muted-foreground">Road tax from year 2{result.expensive ? ' (with £460 supplement)' : ''}</span><span className="font-medium">{formatCurrency(result.roadTax)}</span></div>}
            {!result.handBack && <div className="flex justify-between"><span className="text-muted-foreground">Estimated resale value at month {result.period}</span><span className="font-medium whitespace-nowrap">−{formatCurrency(result.residualValue)}</span></div>}
            {result.handBack && <p className="text-xs text-muted-foreground pt-1">The car is worth less than the final payment, so the figure above assumes you hand it back and pay nothing more. Excess mileage and damage are charged, as on a lease.</p>}
            {electric && <p className="text-xs text-muted-foreground pt-1">Not included: electric cars are due to pay 3p a mile from 1 April 2028 (1.5p for plug-in hybrids), about £240 a year at 8,000 miles. An owner pays it with the road tax. Ask the lease company whether it will pass the charge on to you.</p>}
            <p className="text-xs text-muted-foreground pt-1">Compared over the lease term. A lease rental normally includes road tax, so the buy side adds vehicle tax from the second year: £210 a year, plus the £460 a year expensive car supplement in years 2 to 6 for a car over £40,000 (£50,000 if electric). These are the rates planned from 1 April 2027 (£200 and £440 now), because the second year of a car bought today starts after that date. Interest you could have earned on the deposit is not counted. Insurance and servicing are left out, as you pay them either way unless your lease includes a maintenance package.</p>
          </div>
          <div className="rounded-xl bg-primary/10 p-4 text-center text-sm">
            {result.leaseBetter ? 'Leasing' : result.handBack ? 'The PCP' : 'Buying'} saves you <span className="font-bold text-primary">{formatCurrency(result.difference)}</span> over {result.period} months
          </div>
        </div>
      )}
    </div>
  )
}
