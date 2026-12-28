import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// Present value of n equal monthly payments at monthly rate r
function presentValue(payment: number, rate: number, termMonths: number) {
  if (rate === 0) return payment * termMonths
  return payment * (1 - Math.pow(1 + rate, -termMonths)) / rate
}

// A UK APR is an annual effective rate (FCA CONC App 1.2): the monthly rate r that
// equates the amount actually received with the repayments, compounded as (1 + r)^12 - 1.
// Upfront fees reduce the amount actually received, so they raise the APR.
function calculate(loanAmount: number, totalRepaid: number, termMonths: number, upfrontFee = 0) {
  if (loanAmount <= 0 || totalRepaid <= 0 || termMonths <= 0) return null
  if (upfrontFee < 0 || upfrontFee >= loanAmount) return { error: 'fee' as const }
  // On a 0% plan the payment is rounded to the penny, so the payments can add up to a few pence less than the loan
  if (totalRepaid < loanAmount - 0.005 * termMonths) return { error: 'repaid' as const }
  totalRepaid = Math.max(totalRepaid, loanAmount)

  const monthlyPayment = totalRepaid / termMonths
  const received = loanAmount - upfrontFee

  // Solve presentValue(r) = received by bisection (presentValue falls as r rises)
  let rate = 0
  if (totalRepaid > received) {
    let lo = 0
    let hi = 1
    while (presentValue(monthlyPayment, hi, termMonths) > received && hi < 1e6) hi *= 2
    for (let i = 0; i < 200; i++) {
      const mid = (lo + hi) / 2
      if (presentValue(monthlyPayment, mid, termMonths) > received) lo = mid
      else hi = mid
    }
    rate = (lo + hi) / 2
  }

  const apr = (Math.pow(1 + rate, 12) - 1) * 100
  const totalInterest = totalRepaid - loanAmount
  const totalCost = totalInterest + upfrontFee

  return { error: null, apr, monthlyPayment, totalRepaid, received, totalInterest, totalCost, monthlyRate: rate * 100, nominalAnnual: rate * 12 * 100 }
}

// The spreadsheet version of the same calculation, so the figure can be checked in Excel or Google Sheets
function spreadsheetFormula(termMonths: number, payment: number, received: number) {
  const num = (v: number) => (Math.round(v * 100) / 100).toString()
  return `=(1+RATE(${termMonths},-${num(payment)},${num(received)}))^12-1`
}

type Known = 'total' | 'monthly' | 'flat' | 'rate'

function formatRate(value: number, decimals = 2) {
  if (value > 1_000_000) return 'over 1,000,000%'
  return `${new Intl.NumberFormat('en-GB', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(value)}%`
}

export default function APRCalculator() {
  const [known, setKnown] = useState<Known>('total')
  const [amount, setAmount] = useState('5000')
  const [total, setTotal] = useState('5750')
  const [monthly, setMonthly] = useState('159.72')
  const [flat, setFlat] = useState('5')
  const [months, setMonths] = useState('36')
  const [fee, setFee] = useState('0')
  const [rate, setRate] = useState('2')
  const [ratePer, setRatePer] = useState('month')

  const a = parseFloat(amount.replace(/[£,\s]/g, '')) || 0
  const t = parseFloat(total.replace(/[£,\s]/g, '')) || 0
  const p = parseFloat(monthly.replace(/[£,\s]/g, '')) || 0
  const m = parseInt(months) || 0
  const f = parseFloat(fee.replace(/[£,\s]/g, '')) || 0
  const byMonthly = known === 'monthly'
  const byFlat = known === 'flat'
  // A flat rate charges interest on the whole loan for the whole term
  const fl = parseFloat(flat.replace(/[%,\s]/g, ''))
  const repaid = byMonthly ? p * m : byFlat ? (fl >= 0 ? a * (1 + (fl / 100) * (m / 12)) : 0) : t
  const byRate = known === 'rate'
  const result = useMemo(() => (byRate ? null : calculate(a, repaid, m, f)), [byRate, a, repaid, m, f])

  // Converting a rate needs no loan: APR = (1 + monthly rate)^12 - 1, and the twelfth root goes back
  const fromApr = ratePer === 'year'
  const typedRate = parseFloat(rate.replace(/[%,\s]/g, ''))
  const monthlyPct = fromApr ? (Math.pow(1 + typedRate / 100, 1 / 12) - 1) * 100 : typedRate
  const aprPct = fromApr ? typedRate : (Math.pow(1 + typedRate / 100, 12) - 1) * 100

  const knownButton = (k: Known, label: string) => (
    <button
      type="button"
      onClick={() => setKnown(k)}
      aria-pressed={known === k}
      className={`px-3 py-3 rounded-xl text-sm font-medium border ${known === k ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border'}`}
    >
      {label}
    </button>
  )

  return (
    <div className="space-y-6">
      <div>
        <p className="block text-sm font-medium mb-2">What do you know?</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {knownButton('total', 'Total repaid')}
          {knownButton('monthly', 'Monthly payment')}
          {knownButton('flat', 'Flat rate')}
          {knownButton('rate', 'Monthly rate or APR')}
        </div>
      </div>
      {byRate && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div><label className="block text-sm font-medium mb-2">Interest Rate (%)</label><input type="text" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Interest Rate (%)" /></div>
            <div><label className="block text-sm font-medium mb-2">This rate is</label><select value={ratePer} onChange={(e) => setRatePer(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="This rate is"><option value="month">Monthly, find the APR</option><option value="year">An APR, find the monthly rate</option></select></div>
          </div>
          {!(typedRate >= 0) && <p className="text-sm text-muted-foreground" role="status">Enter an interest rate of 0 or more.</p>}
          {typedRate >= 0 && (
            <>
              <div className="rounded-2xl bg-primary/10 p-6 text-center">
                <p className="text-sm text-muted-foreground">{fromApr ? 'Monthly Interest Rate' : 'Annual Percentage Rate (APR)'}</p>
                <p className="text-4xl font-bold text-primary mt-1 break-words">{fromApr ? formatRate(monthlyPct, 3) : formatRate(aprPct)}</p>
              </div>
              <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground break-words">{fromApr ? `(1 + ${typedRate}%)^(1/12) − 1 = ${formatRate(monthlyPct, 3)} a month.` : `(1 + ${typedRate}%)¹² − 1 = ${formatRate(aprPct)} a year.`} On a balance of £1,000 one month's interest is {formatCurrency(monthlyPct * 10)}. This is for borrowing with no fees. A fee makes the APR higher, so for a loan with a fee use one of the other buttons.</p>
            </>
          )}
        </div>
      )}
      {!byRate && <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">Amount Borrowed</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Amount Borrowed" /></div></div>
        {byFlat ? (
          <div><label className="block text-sm font-medium mb-2">Flat Rate (% a year)</label><input type="text" inputMode="decimal" value={flat} onChange={(e) => setFlat(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Flat Rate (% a year)" /></div>
        ) : byMonthly ? (
          <div><label className="block text-sm font-medium mb-2">Monthly Payment</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="decimal" value={monthly} onChange={(e) => setMonthly(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Monthly Payment" /></div></div>
        ) : (
          <div><label className="block text-sm font-medium mb-2">Total of All Repayments</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={total} onChange={(e) => setTotal(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Total of All Repayments" /></div></div>
        )}
        <div><label className="block text-sm font-medium mb-2">Term (months)</label><input type="number" min="1" max="360" value={months} onChange={(e) => setMonths(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Term (months)" /></div>
        <div><label className="block text-sm font-medium mb-2">Upfront Fees (optional)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={fee} onChange={(e) => setFee(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Upfront Fees (optional)" /></div></div>
      </div>
      <p className="text-xs text-muted-foreground">Repayments are assumed to be equal monthly instalments, the first one month after you receive the money. An upfront fee is one you pay at the start or that is deducted from the money you receive, so it reduces the amount you actually get.{byFlat ? ' If the fee is added to the loan instead, enter the loan including the fee as the amount borrowed and enter the fee as well, because the flat rate is charged on both.' : ' If the fee is added to the loan instead, enter the cash you actually received as the amount borrowed and leave the fee at £0, because it is already in your repayments.'}</p>
      </>}

      {result && result.error === 'repaid' && (
        <div className="rounded-xl bg-destructive/10 p-4 text-sm text-destructive">
          {byMonthly
            ? `${m} ${m === 1 ? 'payment' : 'payments'} of ${formatCurrency(p)} ${m === 1 ? 'adds' : 'add'} up to ${formatCurrency(repaid)}, less than the amount borrowed. Check the monthly payment and the term.`
            : 'The total repaid is less than the amount borrowed. Enter the sum of all your repayments, which should be at least the amount borrowed.'}
        </div>
      )}
      {result && result.error === 'fee' && (
        <div className="rounded-xl bg-destructive/10 p-4 text-sm text-destructive">
          Upfront fees must be less than the amount borrowed.
        </div>
      )}
      {result && result.error === null && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Annual Percentage Rate (APR)</p>
            <p className="text-4xl font-bold text-primary mt-1 break-words">{formatRate(result.apr)}</p>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {byMonthly
              ? <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Total Repaid</p><p className="text-lg font-bold">{formatCurrency(result.totalRepaid)}</p></div>
              : <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Monthly Payment</p><p className="text-lg font-bold">{formatCurrency(result.monthlyPayment)}</p></div>}
            <div className="rounded-xl bg-destructive/10 p-4 text-center"><p className="text-xs text-muted-foreground">Interest and Fees</p><p className="text-lg font-bold text-destructive">{formatCurrency(result.totalCost)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Monthly Rate</p><p className="text-lg font-bold">{formatRate(result.monthlyRate, 3)}</p></div>
          </div>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-2">
            {byFlat && fl > 0 && <p>The flat rate charges interest on the full {formatCurrency(a)} for the whole term: {formatCurrency(a)} × {fl}% × {m} ÷ 12 = {formatCurrency(result.totalInterest)}, so {formatCurrency(result.totalRepaid)} is repaid in all. The APR {m === 1 ? 'compounds the monthly rate over a year' : 'counts interest only on what you still owe'}{f > 0 ? ' and includes the fee' : ''}, so it is higher.</p>}
            <p>{formatRate(result.monthlyRate, 3)} a month is the rate at which {m} {m === 1 ? 'payment' : 'payments'} of {formatCurrency(result.monthlyPayment)} exactly {m === 1 ? 'repays' : 'repay'} the {formatCurrency(result.received)} you receive. The APR compounds it over a year: (1 + {formatRate(result.monthlyRate, 3)})¹² − 1 = {formatRate(result.apr)}.{result.apr >= 0.005 && <> Twelve times the monthly rate, the nominal annual rate, would be {formatRate(result.nominalAnnual)}, which understates the true cost.</>}</p>
            <p>To check it in Excel or Google Sheets: <code className="rounded bg-muted px-1.5 py-0.5 text-foreground break-all">{spreadsheetFormula(m, result.monthlyPayment, result.received)}</code>, formatted as a percentage.</p>
          </div>
        </div>
      )}
    </div>
  )
}
