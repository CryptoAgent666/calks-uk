import { useState, useMemo } from 'react'
import { formatCurrency, formatPercent } from '@/utils'
import { propertyTax, NATION_LABEL, TAX_NAME, type Nation } from '@/data/moving-costs'

// Tax on rent in 2026/27, charged at the owner's main income tax rate, less a credit for mortgage interest
// (Finance (No. 2) Act 2015, s.24). 2027/28 as planned: the Finance Bill before Parliament adds 4 points in
// England, Wales and NI (24/44/49%); the Scottish Budget proposes 6 more (25% to 54%); both give a 24% credit.
const RENT_TAX_RATES: Record<'ruk' | 'scotland', number[]> = { ruk: [20, 40, 45], scotland: [19, 20, 21, 42, 45, 48] }
const INTEREST_CREDIT = { now: 20, next: 24 }
const NEXT_YEAR_ADD = { ruk: 4, scotland: 6 }
// Scottish rates follow where the landlord lives, not where the property is (gov.uk/scottish-income-tax)
type TaxHome = keyof typeof RENT_TAX_RATES
const TAX_HOME_LABEL: Record<TaxHome, string> = { ruk: 'You live in England, Wales or NI', scotland: 'You live in Scotland' }
const ADDITIONAL_LABEL: Record<Nation, string> = {
  england: '5% Stamp Duty surcharge', ni: '5% Stamp Duty surcharge', wales: 'higher LTT rates', scotland: '8% LBTT supplement',
}
const REGISTRATION_HINT: Record<Nation, string> = {
  england: 'Include certificates and the £65 a year registration',
  wales: 'Include certificates and Rent Smart Wales fees',
  scotland: 'Include certificates and landlord registration',
  ni: 'Include certificates and landlord registration',
}

/** Income tax on rental profit at one rate, less the credit on the lower of the interest and the profit. */
function rentTax(profit: number, interest: number, ratePct: number, creditPct: number) {
  const taxable = Math.max(0, profit)
  return Math.max(0, taxable * ratePct / 100 - Math.min(interest, taxable) * creditPct / 100)
}


function calculate(propertyPrice: number, monthlyRent: number, depositPct: number, mortgageRate: number, managementPct: number, insurance: number, maintenance: number, voidWeeks: number, purchaseFees: number, additionalProperty: boolean, nation: Nation, taxHome: TaxHome, taxRate: number) {
  const annualRentFull = monthlyRent * 12
  const annualRent = annualRentFull * (52 - voidWeeks) / 52
  const grossYield = propertyPrice > 0 ? (annualRentFull / propertyPrice) * 100 : 0

  // Net yield: rent after voids less running costs, before mortgage interest
  const managementFee = annualRent * (managementPct / 100)
  const runningCosts = managementFee + insurance + maintenance
  const netOperatingIncome = annualRent - runningCosts
  const netYield = propertyPrice > 0 ? (netOperatingIncome / propertyPrice) * 100 : 0

  // Financing: interest-only mortgage on the balance after the deposit
  const deposit = propertyPrice * Math.min(Math.max(depositPct, 0), 100) / 100
  const mortgage = propertyPrice - deposit
  const annualMortgage = mortgage * (mortgageRate / 100)
  const annualCashflow = netOperatingIncome - annualMortgage
  const monthlyCashflow = annualCashflow / 12

  // Cash invested: deposit + Stamp Duty + purchase fees
  const sdlt = propertyTax(nation, propertyPrice, { ftb: false, additional: additionalProperty, nonResident: false })
  const cashInvested = deposit + sdlt + purchaseFees
  const returnOnCash = cashInvested > 0 ? (annualCashflow / cashInvested) * 100 : 0

  // taxRate 0 means the reader has left tax out
  const nextRate = taxRate + NEXT_YEAR_ADD[taxHome]
  const tax = taxRate > 0 ? rentTax(netOperatingIncome, annualMortgage, taxRate, INTEREST_CREDIT.now) : 0
  const taxNext = taxRate > 0 ? rentTax(netOperatingIncome, annualMortgage, nextRate, INTEREST_CREDIT.next) : 0
  const afterTax = annualCashflow - tax
  const returnAfterTax = cashInvested > 0 ? (afterTax / cashInvested) * 100 : 0

  return { nextRate, tax, taxNext, afterTax, returnAfterTax, annualRentFull, annualRent, grossYield, managementFee, runningCosts, netOperatingIncome, netYield, deposit, mortgage, annualMortgage, annualCashflow, monthlyCashflow, sdlt, cashInvested, returnOnCash }
}

const num = (v: string) => Math.max(0, parseFloat(v.replace(/[£,\s]/g, '')) || 0)

export default function BuyToLetYieldCalculator() {
  const [price, setPrice] = useState('250000')
  const [rent, setRent] = useState('1100')
  const [depositPct, setDepositPct] = useState('25')
  const [rate, setRate] = useState('5.5')
  const [mgmt, setMgmt] = useState('10')
  const [ins, setIns] = useState('300')
  const [maint, setMaint] = useState('1200')
  const [voids, setVoids] = useState('2')
  const [fees, setFees] = useState('2000')
  const [additional, setAdditional] = useState(true)
  const [nation, setNation] = useState<Nation>('england')
  // Until the reader picks a rate, start from the higher rate where the property is
  const [taxPick, setTaxPick] = useState<string | null>(null)
  const taxKey = taxPick ?? (nation === 'scotland' ? 'scotland-42' : 'ruk-40')
  const taxHome: TaxHome = taxKey.startsWith('scotland') ? 'scotland' : 'ruk'
  const taxRate = Number(taxKey.split('-')[1]) || 0

  const p = num(price)
  const r = num(rent)
  const dp = num(depositPct)
  const rt = num(rate)
  const mg = num(mgmt)
  const insurance = num(ins)
  const maintenance = num(maint)
  const v = Math.min(Math.max(num(voids), 0), 52)
  const f = num(fees)
  const result = useMemo(() => calculate(p, r, dp, rt, mg, insurance, maintenance, v, f, additional, nation, taxHome, taxRate), [p, r, dp, rt, mg, insurance, maintenance, v, f, additional, nation, taxHome, taxRate])
  // The yields need neither box; the cash flow needs both. A typed 0 still counts
  const ask = depositPct.trim() === '' || (dp < 100 && rate.trim() === '')

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">Where is the property?</label><select value={nation} onChange={(e) => setNation(e.target.value as Nation)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Where is the property?">{(Object.keys(NATION_LABEL) as Nation[]).map((k) => <option key={k} value={k}>{NATION_LABEL[k]}</option>)}</select></div>
        <div><label className="block text-sm font-medium mb-2">Tax rate on the rent</label><select value={taxKey} onChange={(e) => setTaxPick(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Your income tax rate on the rent"><option value="none">Leave tax out</option>{(Object.keys(RENT_TAX_RATES) as TaxHome[]).map((home) => <optgroup key={home} label={TAX_HOME_LABEL[home]}>{RENT_TAX_RATES[home].map((x) => <option key={x} value={`${home}-${x}`}>{x}%{home === 'scotland' ? ' (Scottish)' : ''}</option>)}</optgroup>)}</select><p className="text-xs text-muted-foreground mt-1">Goes by where you live, not where the property is</p></div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div><label className="block text-sm font-medium mb-2">Property Price</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Property Price" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Monthly Rent</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={rent} onChange={(e) => setRent(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Monthly Rent" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Deposit (%)</label><input type="number" min="0" max="100" value={depositPct} onChange={(e) => setDepositPct(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Deposit (%)" /><p className="text-xs text-muted-foreground mt-1">{formatCurrency(result.deposit)}</p></div>
        <div><label className="block text-sm font-medium mb-2">Mortgage Rate (%)</label><input type="number" min="0" max="10" step="0.1" value={rate} onChange={(e) => setRate(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Mortgage Rate (%)" /><p className="text-xs text-muted-foreground mt-1">Interest-only. Average in December 2026: 5.63% for 2 years, 6.03% for 5 (Moneyfacts)</p></div>
        <div><label className="block text-sm font-medium mb-2">Management (%)</label><input type="number" min="0" max="20" value={mgmt} onChange={(e) => setMgmt(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Management (%)" /><p className="text-xs text-muted-foreground mt-1">With VAT: 10% plus VAT is 12%</p></div>
        <div><label className="block text-sm font-medium mb-2">Insurance (£/yr)</label><input type="number" min="0" value={ins} onChange={(e) => setIns(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Insurance (£/yr)" /></div>
        <div><label className="block text-sm font-medium mb-2">Maintenance (£/yr)</label><input type="number" min="0" value={maint} onChange={(e) => setMaint(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Maintenance (£/yr)" /><p className="text-xs text-muted-foreground mt-1">{REGISTRATION_HINT[nation]}</p></div>
        <div><label className="block text-sm font-medium mb-2">Void Weeks/Year</label><input type="number" min="0" max="12" value={voids} onChange={(e) => setVoids(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Void Weeks/Year" /></div>
        <div><label className="block text-sm font-medium mb-2">Purchase Fees (£)</label><input type="number" min="0" value={fees} onChange={(e) => setFees(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Purchase fees: legal, survey and broker (£)" /><p className="text-xs text-muted-foreground mt-1">Legal, survey, broker</p></div>
        <div className="col-span-2 sm:col-span-3 flex items-center"><label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={additional} onChange={(e) => setAdditional(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Additional property ({ADDITIONAL_LABEL[nation]})</span></label></div>
      </div>

      {p > 0 && r > 0 && ask && <p className="text-sm text-muted-foreground" role="status">Gross yield {formatPercent(result.grossYield)}, net yield {formatPercent(result.netYield)} before the mortgage. Enter the deposit and the mortgage rate to see the cash flow. Use a 100% deposit if you buy without a mortgage.</p>}
      {p > 0 && r > 0 && !ask && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Gross Yield</p><p className="text-xl font-bold text-primary">{formatPercent(result.grossYield)}</p></div>
            <div className={`rounded-xl p-4 text-center ${result.netOperatingIncome > 0 ? 'bg-green-100 dark:bg-green-950' : 'bg-destructive/10'}`}><p className="text-xs text-muted-foreground">Net Yield (before mortgage)</p><p className={`text-xl font-bold ${result.netOperatingIncome > 0 ? 'text-green-700 dark:text-green-400' : 'text-destructive'}`}>{formatPercent(result.netYield)}</p></div>
            <div className={`rounded-xl p-4 text-center ${result.monthlyCashflow > 0 ? 'bg-green-100 dark:bg-green-950' : 'bg-destructive/10'}`}><p className="text-xs text-muted-foreground">Monthly Cash Flow (after interest)</p><p className={`text-lg font-bold ${result.monthlyCashflow > 0 ? 'text-green-700 dark:text-green-400' : 'text-destructive'}`}>{formatCurrency(result.monthlyCashflow)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Return on Cash Invested</p><p className="text-lg font-bold">{formatPercent(result.returnOnCash)}</p></div>
          </div>
          <table className="w-full text-sm">
            <tbody>
              <tr className="border-b border-border/50"><td className="py-2">Annual Rent (after {v} void weeks)</td><td className="text-right tabular-nums font-medium">{formatCurrency(result.annualRent)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2 text-destructive">Management ({mg}%)</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.managementFee)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2 text-destructive">Insurance + Maintenance</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(insurance + maintenance)}</td></tr>
              <tr className="border-b border-border/50 font-semibold"><td className="py-2">Net Operating Income (net yield)</td><td className="text-right tabular-nums">{formatCurrency(result.netOperatingIncome)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2 text-destructive">Mortgage Interest ({formatCurrency(result.mortgage)} at {rt}%)</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.annualMortgage)}</td></tr>
              <tr className={`font-semibold ${result.annualCashflow > 0 ? '' : 'text-destructive'}`}><td className="py-2">Annual Cash Flow Before Tax</td><td className="text-right tabular-nums">{formatCurrency(result.annualCashflow)}</td></tr>
              {taxRate > 0 && (
                <>
                  <tr className="border-y border-border/50"><td className="py-2 text-destructive">Income tax at {taxRate}%, less the 20% interest credit</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.tax)}</td></tr>
                  <tr className={`font-semibold ${result.afterTax > 0 ? '' : 'text-destructive'}`}><td className="py-2">Cash Flow After Tax ({formatPercent(result.returnAfterTax)} on cash)</td><td className="text-right tabular-nums">{formatCurrency(result.afterTax)}</td></tr>
                </>
              )}
            </tbody>
          </table>
          <table className="w-full text-sm">
            <tbody>
              <tr className="border-b border-border/50"><td className="py-2">Deposit ({dp}%)</td><td className="text-right tabular-nums">{formatCurrency(result.deposit)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2">{TAX_NAME[nation]}, {additional ? 'additional-property rates' : 'standard rates'}</td><td className="text-right tabular-nums">{formatCurrency(result.sdlt)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2">Purchase Fees</td><td className="text-right tabular-nums">{formatCurrency(f)}</td></tr>
              <tr className="font-semibold"><td className="py-2">Cash Invested</td><td className="text-right tabular-nums">{formatCurrency(result.cashInvested)}</td></tr>
            </tbody>
          </table>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-2">
            <p>The yields, monthly cash flow and return on cash are before tax, and nothing here includes capital growth. The tax line charges all the rental profit at the one rate you pick, so it is a guide if the rent takes you across a band.</p>
            {taxRate > 0 && <p>On the planned 2027/28 rates this profit would be taxed at {result.nextRate}% with a 24% credit, a bill of {Math.abs(result.taxNext - result.tax) < 0.005 ? `the same ${formatCurrency(result.tax)}` : `${formatCurrency(result.taxNext)} instead of ${formatCurrency(result.tax)}`}.</p>}
            <p>For 2026/27, rental profit is taxed at 20%, 40% or 45% (19% to 48% if you live in Scotland) with a 20% credit for mortgage interest. For 2027/28, Finance Act 2026 already sets property rates of 22%, 42% and 47% in England, Wales and Northern Ireland; Budget 2026 plans 24%, 44% and 49% instead, with the credit at 24%, through a Finance Bill that is not yet law. Landlords who live in Scotland face a proposed 25% to 54% for the same year.</p>
          </div>
        </div>
      )}
    </div>
  )
}
