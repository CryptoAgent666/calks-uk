import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import { loanCost, earlySettlement, DEFAULT_APR } from '@/data/personal-loan'

const COMPARE_YEARS = [1, 2, 3, 4, 5, 6, 7]
const inputClass = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'

export default function PersonalLoanCalculator() {
  const [amount, setAmount] = useState('10000')
  const [rate, setRate] = useState(String(DEFAULT_APR))
  const [term, setTerm] = useState('36')
  const [settleAfter, setSettleAfter] = useState('24')

  const a = parseFloat(amount.replace(/[,£\s]/g, '')) || 0
  const r = parseFloat(rate)
  const t = parseInt(term) || 0
  const rateValid = Number.isFinite(r) && r >= 0 && r <= 300
  const result = useMemo(() => (rateValid ? loanCost(a, r, t) : null), [a, r, t, rateValid])
  const comparison = useMemo(() => COMPARE_YEARS.map((y) => ({ years: y, result: rateValid ? loanCost(a, r, y * 12) : null })), [a, r, rateValid])

  const k = parseInt(settleAfter) || 0
  const settle = useMemo(() => (result && k >= 1 && k < t ? earlySettlement(a, r, t, k) : null), [result, a, r, t, k])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-sm font-medium mb-2">Loan Amount</label>
          <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input type="text" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Loan Amount" /></div>
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">APR (%)</label>
          <input type="number" min="0" max="300" step="0.1" value={rate} onChange={(e) => setRate(e.target.value)} className={inputClass} aria-label="APR (%)" />
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Term (months)</label>
          <input type="number" min="1" max="120" value={term} onChange={(e) => setTerm(e.target.value)} className={inputClass} aria-label="Term (months)" />
        </div>
      </div>

      {!rateValid && <div className="rounded-xl bg-destructive/10 p-4 text-sm text-destructive">Enter an APR from 0% to 300%.</div>}

      {result && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Monthly Repayment</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.monthly)}</p>
            <p className="text-sm text-muted-foreground mt-1">{t} {t === 1 ? 'payment' : 'payments'}, monthly rate {(result.monthlyRate * 100).toFixed(4)}% from {r}% APR</p>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Borrowed</p><p className="text-lg font-bold">{formatCurrency(result.amount)}</p></div>
            <div className="rounded-xl bg-destructive/10 p-4 text-center"><p className="text-xs text-muted-foreground">Total Interest</p><p className="text-lg font-bold text-destructive">{formatCurrency(result.totalInterest)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Total Payable</p><p className="text-lg font-bold">{formatCurrency(result.totalRepaid)}</p></div>
          </div>

          <div>
            <h3 className="text-sm font-semibold mb-2">Compare terms at {r}% APR</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-muted-foreground">
                    <th className="py-2 font-medium">Term</th>
                    <th className="py-2 font-medium text-right">Monthly</th>
                    <th className="py-2 font-medium text-right">Total interest</th>
                    <th className="py-2 font-medium text-right">Total payable</th>
                  </tr>
                </thead>
                <tbody>
                  {comparison.map(({ years, result: row }) => row && (
                    <tr key={years} className={`border-b border-border/50 ${years * 12 === t ? 'bg-primary/10 font-semibold' : ''}`}>
                      <td className="py-2.5 pl-1">{years} year{years !== 1 ? 's' : ''}</td>
                      <td className="text-right tabular-nums">{formatCurrency(row.monthly)}</td>
                      <td className="text-right tabular-nums">{formatCurrency(row.totalInterest)}</td>
                      <td className="text-right tabular-nums pr-1">{formatCurrency(row.totalRepaid)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {t > 1 && (
            <div className="rounded-xl border border-border p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                <div className="sm:w-56">
                  <label className="block text-sm font-medium mb-2">Settle early after payment no.</label>
                  <input type="number" min="1" max={t - 1} value={settleAfter} onChange={(e) => setSettleAfter(e.target.value)} className={inputClass} aria-label="Settle early after payment number" />
                </div>
                <p className="text-xs text-muted-foreground sm:pb-3">Clearing the whole loan straight after that payment, with the most a lender can charge under the Consumer Credit Act.</p>
              </div>
              {settle ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Balance Left</p><p className="text-lg font-bold">{formatCurrency(settle.balance)}</p></div>
                  <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Interest if You Carry On</p><p className="text-lg font-bold">{formatCurrency(settle.interestIfContinue)}</p></div>
                  <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Settlement Figure, at Most</p><p className="text-lg font-bold">{formatCurrency(settle.settlementFigure)}</p></div>
                  <div className="rounded-xl bg-green-100 dark:bg-green-950 p-3 text-center"><p className="text-xs text-muted-foreground">You Save, at Least</p><p className="text-lg font-bold text-green-700 dark:text-green-400">{settle.minimumSaving > 0 ? formatCurrency(settle.minimumSaving) : formatCurrency(0)}</p></div>
                </div>
              ) : (
                <p className="text-sm text-destructive">Enter a payment number from 1 to {t - 1}.</p>
              )}
              {settle && (
                <p className="text-xs text-muted-foreground">
                  The settlement figure allows up to {settle.days} days' interest on the balance ({formatCurrency(settle.extraInterest)}): the figure is worked out for 28 days after your notice{settle.days > 28 ? ', and on a loan of more than a year the lender may defer that date by a further month' : ''}.{' '}
                  {settle.compensation > 0
                    ? `Repaying over £8,000 on a fixed rate also lets the lender claim compensation of up to ${settle.compensationPct}% (${formatCurrency(settle.compensation)}).`
                    : 'No compensation can be claimed while you repay £8,000 or less early in any 12 months.'}
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
