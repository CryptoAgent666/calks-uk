import { useState, useMemo } from 'react'
import { formatCurrency, yearsInput } from '@/utils'
import { MORTGAGE_AVG } from '@/data/mortgage-rates'
import { ADDITIONAL_MIN_PRICE, defaultCosts, NATION_LABEL, propertyTax, registrationFee, type Nation } from '@/data/moving-costs'

type Buyer = 'standard' | 'ftb' | 'additional'

function taxLabel(nation: Nation, additional: boolean) {
  if (nation === 'scotland') return additional ? 'LBTT + ADS' : 'LBTT'
  if (nation === 'wales') return additional ? 'LTT (higher rates)' : 'LTT'
  return additional ? 'Stamp Duty (with 5% surcharge)' : 'Stamp Duty'
}

function calculate(price: number, deposit: number, country: Nation, buyer: Buyer, rate: number, term: number, includeSurvey: boolean, includeRemovals: boolean, nonResident: boolean) {
  const depositPaid = Math.min(deposit, price)
  const mortgage = price - depositPaid

  const tax = propertyTax(country, price, { ftb: buyer === 'ftb', additional: buyer === 'additional', nonResident })
  const taxName = taxLabel(country, buyer === 'additional' && price >= ADDITIONAL_MIN_PRICE) + (nonResident && price >= ADDITIONAL_MIN_PRICE ? ' + 2% non-UK resident' : '')

  // The same estimates as the moving cost calculator, VAT included
  const typical = defaultCosts(country, price, mortgage > 0)
  const solicitor = typical.conveyancing
  const survey = includeSurvey ? typical.survey : 0
  const searches = typical.searches
  const landRegistry = registrationFee(country, price, mortgage > 0)
  const mortgageFee = typical.mortgageFee // a cash buyer has no arrangement fee
  const removals = includeRemovals ? typical.removals : 0
  const totalUpfront = depositPaid + tax + solicitor + survey + searches + landRegistry + mortgageFee + removals

  const monthlyRate = rate / 100 / 12
  const payments = term * 12
  const monthlyMortgage = monthlyRate > 0 ? mortgage * (monthlyRate * Math.pow(1 + monthlyRate, payments)) / (Math.pow(1 + monthlyRate, payments) - 1) : mortgage / payments

  return { depositPaid, tax, taxName, solicitor, survey, searches, landRegistry, mortgageFee, removals, totalUpfront, monthlyMortgage, mortgage }
}

const TAX_NOTES: Record<Nation, string> = {
  england: 'Stamp Duty Land Tax, as in Northern Ireland. First-time buyer relief ends above £500,000, and additional properties usually pay 5% on the whole price.',
  ni: 'Stamp Duty Land Tax, as in England. First-time buyer relief ends above £500,000, and additional properties usually pay 5% on the whole price.',
  scotland: 'LBTT for Scotland. First-time buyer relief lifts the nil rate band to £175,000, and additional properties usually pay the 8% Additional Dwelling Supplement on the whole price.',
  wales: 'LTT for Wales. There is no first-time buyer relief, and additional properties usually pay the higher rates, which are charged from the first pound.',
}

export default function HomeBuyingTotalCostCalculator() {
  const [price, setPrice] = useState('350000')
  const [deposit, setDeposit] = useState('35000')
  const [country, setCountry] = useState<Nation>('england')
  const [buyer, setBuyer] = useState<Buyer>('standard')
  const [rate, setRate] = useState(String(MORTGAGE_AVG.two))
  const [term, setTerm] = useState('25')
  const [includeSurvey, setIncludeSurvey] = useState(true)
  const [includeRemovals, setIncludeRemovals] = useState(true)
  const [nonResidentTick, setNonResidentTick] = useState(false)
  const isSdlt = country === 'england' || country === 'ni'
  const nonResident = isSdlt && nonResidentTick // Scotland and Wales have no such surcharge

  // Blank is 0; text that is not an amount ("300k") is null, so it gets a message and not a wrong answer
  const money = (text: string) => { const plain = text.replace(/[£,\s]/g, ''); return plain === '' ? 0 : /^\d+(\.\d*)?$/.test(plain) ? Number(plain) : null }
  const p = money(price) ?? 0
  const d = money(deposit) ?? 0
  const termYears = yearsInput(term) || 0
  const problem = money(price) === null || money(deposit) === null ? 'Enter the price and the deposit in figures, such as 350,000.'
    : p <= 0 ? 'Enter the property price.'
    : p > d && (rate.trim() === '' || termYears < 1 || termYears > 60) ? 'Enter the mortgage rate and a term from 1 to 60 years.' : ''
  const r = Math.min(100, Math.max(0, parseFloat(rate) || 0))
  const t = Math.min(60, Math.max(1, yearsInput(term) || 25))
  const result = useMemo(() => calculate(p, d, country, buyer, r, t, includeSurvey, includeRemovals, nonResident), [p, d, country, buyer, r, t, includeSurvey, includeRemovals, nonResident])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Property Price</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Property Price" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Deposit</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={deposit} onChange={(e) => setDeposit(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Deposit" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Rate (%)</label><input type="number" min="0" max="15" step="0.01" value={rate} onChange={(e) => setRate(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Rate (%)" /><p className="text-xs text-muted-foreground mt-1">{MORTGAGE_AVG.two}% = average 2-year fix, Moneyfacts, {MORTGAGE_AVG.month}</p></div>
        <div><label className="block text-sm font-medium mb-2">Term (years)</label><input type="number" min="1" max="40" step="1" value={term} onChange={(e) => setTerm(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Term (years)" /></div>
        <div><label className="block text-sm font-medium mb-2">Where</label><select value={country} onChange={(e) => setCountry(e.target.value as Nation)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Where you are buying">{(Object.keys(NATION_LABEL) as Nation[]).map((n) => <option key={n} value={n}>{NATION_LABEL[n]}</option>)}</select></div>
        <div><label className="block text-sm font-medium mb-2">Buyer</label><select value={buyer} onChange={(e) => setBuyer(e.target.value as Buyer)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Buyer type"><option value="standard">Moving home</option><option value="ftb">First-time buyer</option><option value="additional">Additional property</option></select></div>
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={includeSurvey} onChange={(e) => setIncludeSurvey(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Include a survey</span></label>
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={includeRemovals} onChange={(e) => setIncludeRemovals(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Include removals</span></label>
        {isSdlt && <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={nonResidentTick} onChange={(e) => setNonResidentTick(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Non-UK resident (+2% Stamp Duty)</span></label>}
      </div>
      {d > p && p > 0 && <p className="text-sm text-destructive">Your deposit is more than the price, so the total below counts only the price. Check the two figures.</p>}

      {problem && <p className="text-sm text-destructive" role="alert">{problem}</p>}

      {p > 0 && !problem && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-destructive/10 p-5 text-center"><p className="text-sm text-muted-foreground">Total Cash Needed</p><p className="text-2xl font-bold text-destructive">{formatCurrency(result.totalUpfront)}</p></div>
            <div className="rounded-2xl bg-primary/10 p-5 text-center"><p className="text-sm text-muted-foreground">Monthly Mortgage</p><p className="text-2xl font-bold text-primary">{formatCurrency(result.monthlyMortgage)}</p><p className="text-xs text-muted-foreground mt-1">{result.mortgage > 0 ? `Repayment over ${+t.toFixed(2)} ${t === 1 ? 'year' : 'years'}` : 'Cash purchase, no mortgage'}</p></div>
          </div>
          <table className="w-full text-sm">
            <tbody>
              <tr className="border-b border-border/50"><td className="py-2">Deposit</td><td className="text-right tabular-nums">{formatCurrency(result.depositPaid)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2">{result.taxName}</td><td className="text-right tabular-nums">{formatCurrency(result.tax)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2">Solicitor (with VAT)</td><td className="text-right tabular-nums">{formatCurrency(result.solicitor)}</td></tr>
              {includeSurvey && country !== 'scotland' && <tr className="border-b border-border/50"><td className="py-2">Survey</td><td className="text-right tabular-nums">{formatCurrency(result.survey)}</td></tr>}
              {result.searches > 0 && <tr className="border-b border-border/50"><td className="py-2">Searches</td><td className="text-right tabular-nums">{formatCurrency(result.searches)}</td></tr>}
              <tr className="border-b border-border/50"><td className="py-2">Registration fee</td><td className="text-right tabular-nums">{formatCurrency(result.landRegistry)}</td></tr>
              {result.mortgageFee > 0 && <tr className="border-b border-border/50"><td className="py-2">Mortgage Fee</td><td className="text-right tabular-nums">{formatCurrency(result.mortgageFee)}</td></tr>}
              {includeRemovals && <tr className="border-b border-border/50"><td className="py-2">Removals</td><td className="text-right tabular-nums">{formatCurrency(result.removals)}</td></tr>}
              <tr className="font-semibold"><td className="py-2">Total</td><td className="text-right tabular-nums">{formatCurrency(result.totalUpfront)}</td></tr>
            </tbody>
          </table>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            <p>{TAX_NOTES[country]} The solicitor, survey, searches, mortgage fee and removals lines are rough estimates. The registration fee is HM Land Registry's online fee in England and Wales, and in Scotland and Northern Ireland the fee for registering you as owner plus the lender's mortgage.{country === 'scotland' ? ' No survey or searches are added in Scotland because the seller provides a Home Report and the searches.' : country === 'ni' ? ' No searches are added in Northern Ireland because the seller\'s solicitor orders them.' : ''}</p>
          </div>
        </div>
      )}
    </div>
  )
}
