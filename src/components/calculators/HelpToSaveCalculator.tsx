import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

const MAX_MONTHLY = 50
const BONUS_PCT = 0.50
const MONTHS_PER_PERIOD = 24 // two bonus periods: years 1-2 and years 3-4

// gov.uk/get-help-savings-low-income/what-youll-get: first bonus = 50% of the highest balance in years 1-2;
// final bonus = 50% of the rise in the highest balance from years 1-2 to years 3-4 (nothing if it does not
// rise). Both bonuses go to your bank account, not the Help to Save account. Steady deposits, no withdrawals,
// so each period's highest balance is the balance at its end.
function calculate(monthly1: number, monthly2: number) {
  const m1 = Math.min(Math.max(0, monthly1), MAX_MONTHLY)
  const m2 = Math.min(Math.max(0, monthly2), MAX_MONTHLY)
  const highest1 = m1 * MONTHS_PER_PERIOD
  const highest2 = highest1 + m2 * MONTHS_PER_PERIOD
  const firstBonus = highest1 * BONUS_PCT
  const finalBonus = Math.max(0, highest2 - highest1) * BONUS_PCT
  const totalSaved = highest2
  const bonus = firstBonus + finalBonus
  return { m1, m2, totalSaved, firstBonus, finalBonus, bonus, total: totalSaved + bonus }
}

export default function HelpToSaveCalculator() {
  const [monthly, setMonthly] = useState('50')
  const [monthlyLater, setMonthlyLater] = useState('') // blank = same as years 1-2
  const m = Math.max(0, parseFloat(monthly) || 0)
  const mLater = monthlyLater.trim() === '' ? m : Math.max(0, parseFloat(monthlyLater) || 0)
  const result = useMemo(() => calculate(m, mLater), [m, mLater])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">Monthly Deposit, Years 1–2 (max £50)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="number" min="0" max="50" value={monthly} onChange={(e) => setMonthly(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Monthly Deposit, Years 1–2 (max £50)" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Monthly Deposit, Years 3–4 (blank = same)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="number" min="0" max="50" value={monthlyLater} placeholder={String(result.m1)} onChange={(e) => setMonthlyLater(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Monthly Deposit, Years 3–4 (blank = same)" /></div></div>
      </div>
      <div className="rounded-2xl bg-green-100 dark:bg-green-950 p-6 text-center animate-fade-in-up">
        <p className="text-sm text-muted-foreground">After 4 Years</p>
        <p className="text-3xl font-bold text-green-700 dark:text-green-400 mt-1">{formatCurrency(result.total)}</p>
        <p className="text-sm text-muted-foreground mt-1">You save {formatCurrency(result.totalSaved)} + govt bonuses {formatCurrency(result.bonus)}</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">First bonus, end of year 2</p><p className="text-lg font-bold">{formatCurrency(result.firstBonus)}</p></div>
        <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Final bonus, end of year 4</p><p className="text-lg font-bold">{formatCurrency(result.finalBonus)}</p></div>
      </div>
      <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-1">
        <p>The first bonus is 50% of the highest balance in years 1 and 2. The final bonus is 50% of how much the highest balance in years 3 and 4 goes above that, so nothing is added if it does not rise. Both bonuses are paid into your bank account, not the Help to Save account. Withdrawals are not modelled: they do not affect a highest balance you have already reached, but they make it harder to go above it.</p>
        <p>Since 6 April 2025 anyone on Universal Credit with take-home pay of £1 or more in their last monthly assessment period can open an account. The scheme was confirmed as permanent at Autumn Budget 2025. From April 2028 it also opens to all Universal Credit households with children or caring responsibilities, and the reformed scheme is due in spring 2028 with accounts offered by banks, building societies and credit unions. Max bonus: £1,200.</p>
      </div>
    </div>
  )
}
