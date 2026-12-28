import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// Savings income tax rates 2026/27 and the Personal Savings Allowance for each band
const TAX_BANDS: Record<string, { rate: number; psa: number; label: string }> = {
  basic: { rate: 0.20, psa: 1_000, label: 'Basic rate (20%)' },
  higher: { rate: 0.40, psa: 500, label: 'Higher rate (40%)' },
  additional: { rate: 0.45, psa: 0, label: 'Additional rate (45%)' },
}

function payment(principal: number, monthlyRate: number, months: number) {
  if (principal <= 0) return 0
  if (monthlyRate <= 0) return principal / months
  const f = Math.pow(1 + monthlyRate, months)
  return principal * (monthlyRate * f) / (f - 1)
}

// Lower payments with the savings left in the offset account: the loan is repaid on the normal schedule and each month's
// interest is charged only on (balance - savings). Returns the interest saved over the whole term and in the first year, and
// how many payments stay at their lowest: once the balance is below the savings, the saving shrinks and the payment rises.
function savedWithLowerPayments(mortgage: number, savings: number, monthlyRate: number, monthlyPayment: number, payments: number) {
  let balance = mortgage
  let saved = 0
  let firstYear = 0
  let lowestFor = 0
  for (let k = 0; k < payments && balance > 0; k++) {
    const off = Math.min(balance, savings) * monthlyRate
    saved += off
    if (k < 12) firstYear += off
    if (balance >= savings) lowestFor++
    balance += balance * monthlyRate - monthlyPayment
  }
  return { saved, firstYear, lowestFor }
}

// Keep paying the full standard payment with the savings left in the offset account:
// interest is charged only on (balance - savings), so the loan clears early.
function payOffWithOffset(mortgage: number, savings: number, monthlyRate: number, monthlyPayment: number) {
  let balance = mortgage
  let months = 0
  let interest = 0
  while (balance > 0.005 && months < 1200) {
    const charge = Math.max(0, balance - savings) * monthlyRate
    interest += charge
    balance += charge
    // the last month only needs part of a payment
    months += Math.min(1, balance / monthlyPayment)
    balance -= Math.min(balance, monthlyPayment)
  }
  return { months, interest }
}

function calculate(mortgage: number, savings: number, rate: number, term: number, taxBand = 'higher') {
  const offset = Math.min(savings, mortgage)
  const monthlyRate = rate / 100 / 12
  const payments = Math.max(1, Math.round(term * 12))

  const normalMonthly = payment(mortgage, monthlyRate, payments)
  const normalInterest = normalMonthly * payments - mortgage

  // Option 1: lower payments. The lender takes the interest saved each month off the normal payment (Coventry BS:
  // £100,000 at 4.40% over 25 years with £20,000 offset, £550.17 falls to £476.84). The loan is repaid in full over
  // the term and the savings are not used.
  const monthlySaving = offset * monthlyRate
  const offsetMonthly = normalMonthly - monthlySaving
  const lower = savedWithLowerPayments(mortgage, offset, monthlyRate, normalMonthly, payments)
  const interestSaved = lower.saved
  const offsetInterest = normalInterest - interestSaved

  // Option 2: same payments, shorter term (savings kept intact throughout)
  const shorter = payOffWithOffset(mortgage, offset, monthlyRate, normalMonthly)
  const monthsSaved = Math.max(0, Math.floor(payments - shorter.months + 1e-9))
  const interestSavedShorter = normalInterest - shorter.interest

  // Offsetting earns the mortgage rate tax-free. First-year saving is roughly savings x rate.
  const firstYearSaving = offset * rate / 100
  const band = TAX_BANDS[taxBand] ?? TAX_BANDS.higher
  const grossEquivalent = rate / (1 - band.rate)
  // If the Personal Savings Allowance is otherwise unused, interest up to it would be tax-free
  const grossEquivalentWithPSA = offset <= 0 ? rate
    : firstYearSaving <= band.psa ? rate
    : ((firstYearSaving - band.rate * band.psa) / (offset * (1 - band.rate))) * 100

  return {
    normalMonthly, offsetMonthly, monthlySaving, normalInterest, offsetInterest, interestSaved,
    averageYearlySaving: interestSaved / Math.max(1, term), // a term under a year is not scaled up
    monthsSaved, interestSavedShorter, savedInFirstYear: lower.firstYear, grossEquivalent, grossEquivalentWithPSA,
    // Months until the payment starts to rise, or 0 if it never does
    risesAfter: monthlySaving > 0 && lower.lowestFor < payments ? lower.lowestFor : 0, payments,
    effectiveMortgage: mortgage - offset,
  }
}

// First year against the usual alternative: an ordinary mortgage at its own (lower) rate, with the same savings in a
// taxed account. Interest is on the opening balances, before any capital is repaid; fees are left out.
function compareFirstYear(mortgage: number, savings: number, offsetRate: number, ordinaryRate: number, savingsRate: number, taxBand: string) {
  const band = TAX_BANDS[taxBand] ?? TAX_BANDS.higher
  const offset = Math.min(savings, mortgage)
  const afterTax = (sum: number) => {
    const interest = sum * savingsRate / 100
    return interest - Math.max(0, interest - band.psa) * band.rate
  }
  const offsetInterest = (mortgage - offset) * offsetRate / 100
  const ordinaryInterest = mortgage * ordinaryRate / 100
  // Savings above the mortgage earn interest on either route
  const savingsKept = afterTax(savings) - afterTax(savings - offset)
  const advantage = ordinaryInterest - savingsKept - offsetInterest

  // Savings at which the two routes cost the same: inside the savings allowance first, then above it
  const premium = mortgage * (offsetRate - ordinaryRate) / 100
  let breakEven: number | null = null
  if (premium > 0) {
    const inside = offsetRate > savingsRate ? premium / ((offsetRate - savingsRate) / 100) : Infinity
    const netRate = savingsRate * (1 - band.rate)
    const above = offsetRate > netRate ? (premium + band.rate * band.psa) / ((offsetRate - netRate) / 100) : Infinity
    breakEven = inside * savingsRate / 100 <= band.psa ? inside : above
    if (breakEven > mortgage) breakEven = Infinity
  }
  return { offsetInterest, ordinaryInterest, savingsKept, ordinaryNet: ordinaryInterest - savingsKept, advantage, breakEven }
}

function yearsMonths(months: number) {
  const y = Math.floor(months / 12)
  const m = months % 12
  const years = `${y} year${y === 1 ? '' : 's'}`
  const rest = `${m} month${m === 1 ? '' : 's'}`
  return y === 0 ? rest : m === 0 ? years : `${years} ${rest}`
}

export default function OffsetMortgageCalculator() {
  const [mortgage, setMortgage] = useState('250000')
  const [savings, setSavings] = useState('30000')
  // Default near the market averages in src/data/mortgage-rates.ts
  const [rate, setRate] = useState('6')
  const [term, setTerm] = useState('25')
  const [taxBand, setTaxBand] = useState('higher')
  // Offset deals cost more: Coventry BS, 75% loan-to-value, £999 fee, 27 December 2026: 5.38% against 5.00% (two
  // years) and 5.43% against 4.99% (five years), so the default gap is 0.4 points
  const [ordinary, setOrdinary] = useState('5.6')
  const [savingsRate, setSavingsRate] = useState('4.5')

  const m = parseFloat(mortgage.replace(/[£,\s]/g, '')) || 0
  const s = parseFloat(savings.replace(/[£,\s]/g, '')) || 0
  const r = Math.min(100, parseFloat(rate) || 0)
  const t = Math.min(60, parseFloat(term) || 0)
  const o = Math.min(100, parseFloat(ordinary) || 0)
  const sr = Math.min(100, parseFloat(savingsRate) || 0)
  const result = useMemo(() => calculate(m, s, r, t, taxBand), [m, s, r, t, taxBand])
  const versus = useMemo(() => compareFirstYear(m, s, r, o, sr, taxBand), [m, s, r, o, sr, taxBand])
  const band = TAX_BANDS[taxBand]

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div><label className="block text-sm font-medium mb-2">Mortgage</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={mortgage} onChange={(e) => setMortgage(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Mortgage" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Savings to Offset</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={savings} onChange={(e) => setSavings(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Savings to Offset" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Offset Rate (%)</label><input type="number" min="1" max="10" step="0.1" value={rate} onChange={(e) => setRate(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Offset Rate (%)" /></div>
        <div><label className="block text-sm font-medium mb-2">Term (years)</label><input type="number" min="5" max="35" value={term} onChange={(e) => setTerm(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Term (years)" /></div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div><label htmlFor="om-ordinary" className="block text-sm font-medium mb-2">Ordinary Mortgage Rate (%)</label><input id="om-ordinary" type="number" min="0" max="15" step="0.01" value={ordinary} onChange={(e) => setOrdinary(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" /><p className="text-xs text-muted-foreground mt-1">The best rate you can get without an offset</p></div>
        <div><label htmlFor="om-savings" className="block text-sm font-medium mb-2">Savings Account Rate (%)</label><input id="om-savings" type="number" min="0" max="15" step="0.01" value={savingsRate} onChange={(e) => setSavingsRate(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" /><p className="text-xs text-muted-foreground mt-1">What the money could earn instead</p></div>
      </div>
      <div>
        <label className="block text-sm font-medium mb-2">Your Income Tax Band</label>
        <select value={taxBand} onChange={(e) => setTaxBand(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Your Income Tax Band">
          {Object.entries(TAX_BANDS).map(([k, b]) => <option key={k} value={k}>{b.label}</option>)}
        </select>
        <p className="text-xs text-muted-foreground mt-1">In Scotland too, savings interest uses the UK bands: basic rate up to £50,270 of income, interest included.</p>
      </div>
      {m > 0 && s > 0 && t > 0 && rate.trim() === '' && <p className="text-sm text-muted-foreground" role="status">Enter the offset rate to see what linking your savings saves.</p>}
      {m > 0 && s > 0 && t > 0 && rate.trim() !== '' && (
        <div className="space-y-4 animate-fade-in-up">
          {r > 0 && o > 0 && savingsRate.trim() !== '' && (
            <div className={`rounded-2xl p-6 text-center ${versus.advantage >= 0 ? 'bg-green-100 dark:bg-green-950' : 'bg-orange-100 dark:bg-orange-950'}`}>
              <p className="text-sm text-muted-foreground">First year against an ordinary mortgage at {o}%</p>
              <p className={`text-2xl font-bold mt-1 ${versus.advantage >= 0 ? 'text-green-700 dark:text-green-400' : 'text-orange-700 dark:text-orange-400'}`}>The offset costs about {formatCurrency(Math.abs(versus.advantage))} {versus.advantage >= 0 ? 'less' : 'more'}</p>
              <p className="text-sm text-muted-foreground mt-1">Offset: {formatCurrency(versus.offsetInterest)} of interest. Ordinary: {formatCurrency(versus.ordinaryInterest)}, less {formatCurrency(versus.savingsKept)} your savings earn after tax at {sr}%, so {formatCurrency(versus.ordinaryNet)}.{versus.breakEven === null ? '' : versus.breakEven === Infinity ? ' At these rates no amount of savings makes the offset cheaper.' : ` At these rates the offset is cheaper once you keep more than about ${formatCurrency(Math.round(versus.breakEven / 100) * 100)} in it.`}</p>
            </div>
          )}
          <div className="rounded-2xl bg-muted/50 p-6 text-center">
            <p className="text-sm text-muted-foreground">Interest Saved by Linking Your Savings (lower payments)</p>
            <p className="text-3xl font-bold text-green-700 dark:text-green-400 mt-1">{formatCurrency(result.interestSaved)}</p>
            <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.monthlySaving)}/month lower payment{result.risesAfter > 0 && result.risesAfter < result.payments / 2 ? ' at first' : ''} &middot; about {formatCurrency(result.savedInFirstYear)} of interest saved in the first year, {formatCurrency(result.averageYearlySaving)} a year on average, against the same {r}% mortgage with no savings linked</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Normal Monthly</p><p className="text-lg font-bold">{formatCurrency(result.normalMonthly)}</p></div>
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Offset Monthly</p><p className="text-lg font-bold text-primary">{formatCurrency(result.offsetMonthly)}</p></div>
          </div>
          <div className="rounded-xl bg-muted/50 p-4 text-center">
            <p className="text-xs text-muted-foreground">Or keep paying {formatCurrency(result.normalMonthly)} a month</p>
            <p className="text-lg font-bold">Mortgage cleared {yearsMonths(result.monthsSaved)} sooner</p>
            <p className="text-xs text-muted-foreground">{formatCurrency(result.interestSavedShorter)} less interest, with your savings still intact</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Tax-free return on offset savings</p><p className="text-lg font-bold">{r.toFixed(2)}%</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Gross savings rate needed to match ({(band.rate * 100).toFixed(0)}% tax)</p><p className="text-lg font-bold">{result.grossEquivalent.toFixed(2)}%</p></div>
          </div>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            <p>{band.psa > 0
              ? `If your £${band.psa.toLocaleString('en-GB')} Personal Savings Allowance is otherwise unused, a savings account would need ${result.grossEquivalentWithPSA.toFixed(2)}% gross on this balance to match the offset.`
              : 'Additional-rate taxpayers have no Personal Savings Allowance, so all savings interest is taxed.'} Figures assume the savings balance stays the same for the whole term and the rate does not change. With lower payments, the interest your savings save comes off each monthly payment. The loan is still repaid over the full term and you keep the savings.{result.risesAfter > 0 ? ` After ${yearsMonths(result.risesAfter)} the balance is smaller than your savings, and from then on the payment rises back towards the normal one.` : ''}</p>
          </div>
        </div>
      )}
    </div>
  )
}
