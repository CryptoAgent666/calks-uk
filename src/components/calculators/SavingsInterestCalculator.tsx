import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// Savings tax: 2026/27 rates for year 1, then the planned 4 point rise from 6 April 2027 (24/44/49%,
// Budget 2026; Finance Bill 2026-27, not yet law at 1 December 2026).
// Personal Savings Allowance: £1,000 basic, £500 higher, £0 additional. ISA / Premium Bonds: tax-free.
// Guaranteed Growth Bonds and Green Savings Bonds add interest each anniversary, but NS&I says all of it
// counts as taxable income in the tax year the bond matures, so 'maturity' taxes the whole sum once.
const TAX_BANDS: Record<string, { now: number; from2027: number; psa: number; label: string }> = {
  none: { now: 0, from2027: 0, psa: 0, label: 'Tax-free (ISA) or non-taxpayer' },
  // Pay and pensions of £12,570 or less leave the whole £5,000 starting rate for savings on top of the £1,000 allowance
  lowIncome: { now: 0.20, from2027: 0.24, psa: 6_000, label: 'Basic rate, pay and pensions £12,570 or less' },
  basic: { now: 0.20, from2027: 0.24, psa: 1_000, label: 'Basic rate' },
  higher: { now: 0.40, from2027: 0.44, psa: 500, label: 'Higher rate' },
  additional: { now: 0.45, from2027: 0.49, psa: 0, label: 'Additional rate' },
}

// NS&I accounts on sale, nsandi.com/interest-rates, checked 27 December 2026. Rates are GROSS: Income Bonds and
// Guaranteed Income Bonds pay out monthly, so the AER shown for them is higher. `years` = fixed term.
// `aer`: the published AER, only where rounding makes ours differ.
interface Product { label: string; rate?: string; aer?: string; compound?: string; timing?: string; years?: string; taxFree?: boolean }
const PRODUCTS: Record<string, Product> = {
  directSaver: { label: 'Direct Saver, 4.00%', rate: '4.00', compound: 'annual' },
  incomeBonds: { label: 'Income Bonds, 3.93% paid monthly', rate: '3.93', compound: 'payout' },
  directIsa: { label: 'Direct ISA, 4.05% tax-free', rate: '4.05', compound: 'annual', taxFree: true },
  gib1: { label: 'Guaranteed Income Bond, 1 year, 5.09% paid monthly', rate: '5.09', compound: 'payout', years: '1' },
  gib2: { label: 'Guaranteed Income Bond, 2 years, 5.13% paid monthly', rate: '5.13', compound: 'payout', years: '2' },
  gib3: { label: 'Guaranteed Income Bond, 3 years, 5.15% paid monthly', rate: '5.15', compound: 'payout', years: '3' },
  gib5: { label: 'Guaranteed Income Bond, 5 years, 5.23% paid monthly', rate: '5.23', aer: '5.35', compound: 'payout', years: '5' },
  ggb1: { label: 'Guaranteed Growth Bond, 1 year, 5.21%', rate: '5.21', compound: 'annual', timing: 'maturity', years: '1' },
  ggb2: { label: 'Guaranteed Growth Bond, 2 years, 5.25%', rate: '5.25', compound: 'annual', timing: 'maturity', years: '2' },
  ggb3: { label: 'Guaranteed Growth Bond, 3 years, 5.27%', rate: '5.27', compound: 'annual', timing: 'maturity', years: '3' },
  ggb5: { label: 'Guaranteed Growth Bond, 5 years, 5.35%', rate: '5.35', compound: 'annual', timing: 'maturity', years: '5' },
  green3: { label: 'Green Savings Bond, 3 years, 5.15%', rate: '5.15', compound: 'annual', timing: 'maturity', years: '3' },
  ownIsa: { label: 'Another cash ISA: enter the rate below', taxFree: true },
  own: { label: 'Another account: enter the rate below' },
}

function calculate(principal: number, rate: number, compounding: string, years: number, taxBand = 'none', taxTiming = 'yearly') {
  // 'payout': interest paid out monthly to your bank (NS&I Income Bonds), so nothing compounds
  const payout = compounding === 'payout'
  const atMaturity = taxTiming === 'maturity' && !payout
  const n = compounding === 'daily' ? 365 : compounding === 'monthly' || payout ? 12 : compounding === 'quarterly' ? 4 : 1
  const band = TAX_BANDS[taxBand] ?? TAX_BANDS.none

  let balance = principal
  let totalInterest = 0
  let totalTax = 0
  for (let y = 1; y - 1 < years; y++) {
    const part = Math.min(1, years - (y - 1)) // 1.5 years: a full year, then half of one
    const yearInterest = payout ? principal * rate / 100 * part : balance * (Math.pow(1 + rate / 100 / n, n * part) - 1)
    if (!payout) balance += yearInterest
    totalInterest += yearInterest
    // Assumes this is your only savings interest; tax is paid separately, not from the balance
    if (atMaturity) continue
    const taxRate = y === 1 ? band.now : band.from2027
    totalTax += Math.max(0, yearInterest - band.psa) * taxRate
  }
  // A bond bought now matures after 6 April 2027 at the earliest, so the whole sum meets the planned rates
  if (atMaturity) totalTax = Math.max(0, totalInterest - band.psa) * band.from2027
  const finalBalance = payout ? principal : balance
  const aer = (Math.pow(1 + rate / 100 / n, n) - 1) * 100

  const monthlyIncome = payout ? principal * rate / 100 / 12 : 0

  return { finalBalance, totalInterest, totalTax, interestAfterTax: totalInterest - totalTax, aer, payout, monthlyIncome }
}

export default function SavingsInterestCalculator() {
  const [product, setProduct] = useState('directSaver')
  const [principal, setPrincipal] = useState('10000')
  const [rate, setRate] = useState('4.00') // NS&I Direct Saver from 19 November 2026
  // The reader's own account, all of it, to come back to after a look at an NS&I one
  const [own, setOwn] = useState<{ rate: string; compound: string; taxTiming: string } | null>(null)
  // The years of the last account without a fixed term, to come back to after a look at a bond
  const [openYears, setOpenYears] = useState('')
  const [compound, setCompound] = useState('annual')
  const [years, setYears] = useState('3')
  const [taxBand, setTaxBand] = useState('basic')
  const [taxTiming, setTaxTiming] = useState('yearly')

  const p = parseFloat(principal.replace(/[£,\s]/g, '')) || 0
  const r = Math.min(100, parseFloat(rate) || 0)
  const y = Math.min(100, parseFloat(years) || 0)
  const chosen = PRODUCTS[product]
  const band = chosen?.taxFree ? 'none' : taxBand
  const result = useMemo(() => calculate(p, r, compound, y, band, taxTiming), [p, r, compound, y, band, taxTiming])
  const atMaturity = taxTiming === 'maturity' && !result.payout

  const chooseProduct = (id: string) => {
    setProduct(id)
    const next = PRODUCTS[id]
    if (!chosen?.years) setOpenYears(years)
    if (!next?.rate) {
      if (own && chosen?.rate) {
        setRate(own.rate); setCompound(own.compound); setTaxTiming(own.taxTiming)
        if (chosen.years) setYears(openYears)
      }
      return
    }
    if (!chosen?.rate) setOwn({ rate, compound, taxTiming })
    setRate(next.rate)
    setCompound(next.compound ?? 'annual')
    setTaxTiming(next.timing ?? 'yearly')
    if (next.years) setYears(next.years)
    else if (chosen?.years) setYears(openYears)
  }
  // A changed rate, or a term other than the bond's own, is no longer the NS&I account that was chosen
  const ownFigures = () => setProduct(chosen?.taxFree ? 'ownIsa' : 'own')

  return (
    <div className="space-y-6">
      <div>
        <label htmlFor="ns-product" className="block text-sm font-medium mb-2">Account</label>
        <select id="ns-product" value={product} onChange={(e) => chooseProduct(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring">
          {Object.entries(PRODUCTS).map(([k, b]) => <option key={k} value={k}>{b.label}</option>)}
        </select>
        <p className="text-xs text-muted-foreground mt-1">NS&amp;I rates on 27 December 2026. Direct Saver, Income Bonds and Direct ISA rates can change at any time.</p>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div><label className="block text-sm font-medium mb-2">Deposit</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={principal} onChange={(e) => setPrincipal(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Deposit" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Interest Rate (%)</label><input type="number" min="0" max="10" step="0.01" value={rate} onChange={(e) => { setRate(e.target.value); ownFigures() }} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Interest Rate (%)" /></div>
        <div><label className="block text-sm font-medium mb-2">Compounding</label><select value={compound} onChange={(e) => { setCompound(e.target.value); ownFigures() }} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Compounding"><option value="daily">Daily</option><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option><option value="annual">Annual</option><option value="payout">None: paid out monthly</option></select></div>
        <div><label className="block text-sm font-medium mb-2">Years</label><input type="number" min="0" max="30" step="any" value={years} onChange={(e) => { setYears(e.target.value); if (chosen?.years) ownFigures() }} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Years" /></div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-2">Your Tax Position</label>
          <select value={band} disabled={chosen?.taxFree} onChange={(e) => setTaxBand(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60" aria-label="Your Tax Position">
            {Object.entries(TAX_BANDS).map(([k, b]) => <option key={k} value={k}>{b.label}{b.now > 0 ? ` (${b.now * 100}%, £${b.psa.toLocaleString('en-GB')} allowance)` : ''}</option>)}
          </select>
          <p className="text-xs text-muted-foreground mt-1">In Scotland too, savings use the UK bands: basic rate up to £50,270 of income, interest included.</p>
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">When the Interest Is Taxed</label>
          <select value={taxTiming} disabled={chosen?.taxFree} onChange={(e) => { setTaxTiming(e.target.value); ownFigures() }} className="disabled:opacity-60 w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="When the Interest Is Taxed">
            <option value="yearly">Yearly (Direct Saver, Income Bonds)</option>
            <option value="maturity">All at maturity (Growth Bonds, Green Savings Bonds)</option>
          </select>
        </div>
      </div>
      {p > 0 && (rate.trim() === '' || years.trim() === '') && <p className="text-sm text-muted-foreground" role="status">Enter an interest rate and the number of years to see the result.</p>}
      {p > 0 && rate.trim() !== '' && years.trim() !== '' && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">{result.payout ? 'Monthly Income' : 'Final Balance'}</p><p className="text-xl font-bold text-primary">{formatCurrency(result.payout ? result.monthlyIncome : result.finalBalance)}</p>{result.payout && <p className="text-xs text-muted-foreground">Before tax. Your deposit stays {formatCurrency(p)}</p>}</div>
            <div className="rounded-xl bg-green-100 dark:bg-green-950 p-4 text-center"><p className="text-xs text-muted-foreground">{result.payout ? 'Interest Paid Out' : 'Interest Earned'}</p><p className="text-xl font-bold text-green-700 dark:text-green-400">{formatCurrency(result.totalInterest)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Interest After Tax</p><p className="text-xl font-bold">{formatCurrency(result.interestAfterTax)}</p><p className="text-xs text-muted-foreground">Tax {formatCurrency(result.totalTax)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">{result.payout ? 'AER if reinvested' : 'AER'}</p><p className="text-xl font-bold">{chosen?.aer ?? result.aer.toFixed(2)}%</p></div>
          </div>
          {chosen?.taxFree ? (
            <p className="text-xs text-muted-foreground">Interest in a cash ISA is tax-free and does not use up your Personal Savings Allowance.</p>
          ) : atMaturity ? (
            <p className="text-xs text-muted-foreground">Guaranteed Growth Bonds and Green Savings Bonds add interest each year, but all of it counts as taxable income in the tax year the bond matures, so your Personal Savings Allowance is used once and the whole sum is taxed at the planned rates from 6 April 2027 (24%, 44% and 49%, in the Finance Bill now before Parliament). A large sum landing in one year can also push you into a higher band, which this does not model. Assumes this is your only savings interest.</p>
          ) : (
            <p className="text-xs text-muted-foreground">Tax assumes this is your only savings interest, uses 2026/27 rates for the first year and the planned rates 4 points higher from 6 April 2027 (24%, 44% and 49%, in the Finance Bill now before Parliament) after that. For Growth Bonds and Green Savings Bonds, choose "All at maturity".</p>
          )}
          {(band === 'basic' || band === 'lowIncome') && <p className="text-xs text-muted-foreground">If your pay and pensions come to £12,570 or less, at least £6,000 of interest is tax-free: the £5,000 starting rate for savings plus the £1,000 allowance. Between £12,570 and £17,570 the £5,000 shrinks by £1 for every £1 above £12,570.</p>}
        </div>
      )}
    </div>
  )
}
