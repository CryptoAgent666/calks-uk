import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import { SAVINGS_RATES_NOW, SAVINGS_RATES_FROM_2027 } from '@/data/budget-2026'

function calculate(balance: number, rate: number, termYears: number, monthlyOverpayment: number, lumpSum = 0) {
  const monthlyRate = Math.max(0, rate) / 100 / 12
  const totalPayments = Math.round(termYears * 12)
  monthlyOverpayment = Math.max(0, monthlyOverpayment)
  lumpSum = Math.min(Math.max(0, lumpSum), Math.max(0, balance))

  if (balance <= 0 || totalPayments <= 0) return null

  // Without overpayment (a 0% rate simply splits the balance over the term)
  const normalMonthly = monthlyRate > 0
    ? balance * (monthlyRate * Math.pow(1 + monthlyRate, totalPayments)) / (Math.pow(1 + monthlyRate, totalPayments) - 1)
    : balance / totalPayments
  const normalTotalPaid = normalMonthly * totalPayments
  const normalInterest = normalTotalPaid - balance

  // With overpayment
  let bal = balance - lumpSum // one-off overpayment made today
  let monthsPaid = 0
  // Many lenders set the allowance afresh each year on the balance then, so it shrinks
  // as you repay. Find the first year in which overpayments pass 10% of that year's balance.
  let yearStart = balance
  let yearOverpaid = lumpSum
  let firstYearOverpaid = lumpSum
  let breachYear = lumpSum > balance * 0.1 ? 1 : 0
  let totalInterestWithOP = 0

  while (bal > 0.005 && monthsPaid < totalPayments) {
    const interest = bal * monthlyRate
    totalInterestWithOP += interest
    if (monthsPaid > 0 && monthsPaid % 12 === 0) {
      yearStart = bal
      yearOverpaid = 0
    }
    const afterNormal = Math.max(0, bal + interest - normalMonthly)
    const extra = Math.min(monthlyOverpayment, afterNormal)
    yearOverpaid += extra
    if (monthsPaid < 12) firstYearOverpaid += extra
    bal = afterNormal - extra
    monthsPaid++
    if (!breachYear && yearOverpaid > yearStart * 0.1 + 0.005) breachYear = Math.ceil(monthsPaid / 12)
  }

  const totalPaidWithOP = normalMonthly * monthsPaid + monthlyOverpayment * monthsPaid
  const interestSaved = normalInterest - totalInterestWithOP
  const timeSaved = totalPayments - monthsPaid

  // Most fixed and discounted deals let you overpay up to 10% of the balance a
  // year without an early repayment charge. Compare a year of overpayments with
  // 10% of the balance entered.
  const annualOverpayment = firstYearOverpaid
  const annualAllowance = balance * 0.1
  const overAllowance = annualOverpayment > annualAllowance

  return {
    normalMonthly, normalTotalPaid, normalInterest,
    monthsPaid, totalPaidWithOP, totalInterestWithOP,
    interestSaved, timeSaved,
    annualOverpayment, annualAllowance, overAllowance, breachYear,
    yearsSaved: Math.floor(timeSaved / 12),
    monthsSaved: timeSaved % 12,
  }
}

export default function MortgageOverpaymentCalculator() {
  const [balance, setBalance] = useState('200000')
  const [rate, setRate] = useState('4.5')
  const [term, setTerm] = useState('25')
  const [overpayment, setOverpayment] = useState('200')
  const [lump, setLump] = useState('0')

  const b = parseFloat(balance.replace(/[£,\s]/g, '')) || 0
  const r = Math.min(100, parseFloat(rate) || 0)
  const t = Math.min(60, parseFloat(term) || 0)
  const o = Math.max(0, parseFloat(overpayment.replace(/[£,\s]/g, '')) || 0)
  const l = Math.max(0, parseFloat(lump.replace(/[£,\s]/g, '')) || 0)
  // A blank rate is not a 0% mortgage: ask for it
  const missing = rate.trim() === '' || term.trim() === ''
  const result = useMemo(() => (missing ? null : calculate(b, r, t, o, l)), [missing, b, r, t, o, l])
  // What a savings account would have to pay to match the overpayment: the mortgage rate over a year
  const matchRate = (Math.pow(1 + Math.max(0, r) / 1200, 12) - 1) * 100
  const needed = (tax: number) => `${(matchRate / (1 - tax)).toFixed(2)}%`

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-2">Outstanding Balance</label>
          <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input type="text" inputMode="numeric" value={balance} onChange={(e) => setBalance(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Outstanding Balance" /></div>
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Interest Rate (%)</label>
          <input type="number" min="0" max="15" step="0.1" value={rate} onChange={(e) => setRate(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Interest Rate (%)" />
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Remaining Term (years)</label>
          <input type="number" min="1" max="40" value={term} onChange={(e) => setTerm(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Remaining Term (years)" />
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Monthly Overpayment</label>
          <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input type="text" inputMode="numeric" value={overpayment} onChange={(e) => setOverpayment(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Monthly Overpayment" /></div>
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">One-off Overpayment Now</label>
          <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input type="text" inputMode="numeric" value={lump} onChange={(e) => setLump(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="One-off Overpayment Now" /></div>
        </div>
      </div>

      {missing && <p className="rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">Enter your interest rate and remaining term to see what overpaying saves.</p>}

      {result && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-green-100 dark:bg-green-950 p-4 text-center">
              <p className="text-xs text-muted-foreground">Interest Saved</p>
              <p className="text-xl font-bold text-green-700 dark:text-green-400">{formatCurrency(result.interestSaved)}</p>
            </div>
            <div className="rounded-xl bg-primary/10 p-4 text-center">
              <p className="text-xs text-muted-foreground">Time Saved</p>
              <p className="text-xl font-bold text-primary">{result.yearsSaved}y {result.monthsSaved}m</p>
            </div>
          </div>
          <table className="w-full text-sm">
            <thead><tr className="border-b border-border"><td className="py-2"></td><th className="text-right py-2 font-medium text-muted-foreground">Without Overpay</th><th className="text-right py-2 font-medium text-muted-foreground">With Overpay</th></tr></thead>
            <tbody>
              <tr className="border-b border-border/50"><td className="py-2.5">Monthly Payment</td><td className="text-right tabular-nums">{formatCurrency(result.normalMonthly)}</td><td className="text-right tabular-nums">{formatCurrency(result.normalMonthly + o)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2.5">Total Interest</td><td className="text-right tabular-nums">{formatCurrency(result.normalInterest)}</td><td className="text-right tabular-nums text-green-600">{formatCurrency(result.totalInterestWithOP)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2.5">Mortgage Term</td><td className="text-right">{t} years</td><td className="text-right text-primary">{Math.floor(result.monthsPaid / 12)}y {result.monthsPaid % 12}m</td></tr>
            </tbody>
          </table>
          {result.annualOverpayment > 0 && (
            <div className={`rounded-xl p-4 text-sm ${result.overAllowance ? 'bg-destructive/10 text-destructive' : 'bg-muted/50 text-muted-foreground'}`}>
              {result.overAllowance
                ? <p>{formatCurrency(result.annualOverpayment)} in the first year is more than 10% of your balance ({formatCurrency(result.annualAllowance)}). During a fixed or discounted deal, overpaying beyond your lender's annual allowance usually triggers an early repayment charge. Check your mortgage offer.</p>
                : <p>{formatCurrency(result.annualOverpayment)} in the first year is within 10% of today&apos;s balance ({formatCurrency(result.annualAllowance)}).{result.breachYear > 1 && result.breachYear <= 5 ? ` The balance falls as you repay, so if your lender resets the limit each year on the balance then, you would go over it in year ${result.breachYear}.` : ''} Lenders measure the limit differently, so check your mortgage offer.</p>}
            </div>
          )}
          {matchRate > 0 && (
            <p className="rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">Overpay or save? At {r}%, and with no early repayment charge, an overpayment does as well as savings paying {matchRate.toFixed(2)}% AER with no tax to pay (an ISA, or interest within your £1,000 or £500 Personal Savings Allowance). Where the interest is taxed, the account would have to pay {needed(SAVINGS_RATES_NOW.basic)} at 20% tax or {needed(SAVINGS_RATES_NOW.higher)} at 40%. For interest paid from 6 April 2027 that is due to become {needed(SAVINGS_RATES_FROM_2027.basic)} and {needed(SAVINGS_RATES_FROM_2027.higher)}, as the tax rates are planned to rise to 24% and 44%.</p>
          )}
          <p className="text-xs text-muted-foreground">Results assume a repayment mortgage, a rate of {r}% for the whole remaining term, and that each overpayment shortens the term with your monthly payment unchanged. Some lenders lower your payment instead unless you tell them, which saves much less. Most of the saving comes in later years, so when your deal ends, enter the new rate and balance again. On an interest-only mortgage an overpayment cuts the balance and the monthly interest, not the term.</p>
        </div>
      )}
    </div>
  )
}
