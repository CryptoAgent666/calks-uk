import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import { PRIZE_RATE, ODDS, MIN_HOLDING, MAX_HOLDING, AS_OF, prizeShare, premiumBondOdds } from '@/data/premium-bonds'

// Rate, odds and prize list live in one shared module, which also builds the
// odds table on the page, so the calculator and the table always agree.
// Tax-free prize rate expressed as the gross rate a taxable account would
// need to match it, once interest is already above the Personal Savings Allowance
const GROSS_EQUIVALENT = {
  basic: (PRIZE_RATE * 100) / 0.80,
  higher: (PRIZE_RATE * 100) / 0.60,
  additional: (PRIZE_RATE * 100) / 0.55,
}
// Planned savings income tax rates of 24%, 44% and 49% from 6 April 2027 (Budget 2026, OOTLAR 1.1;
// Finance Bill 2026-27, not yet law)
const GROSS_EQUIVALENT_2027 = {
  basic: (PRIZE_RATE * 100) / 0.76,
  higher: (PRIZE_RATE * 100) / 0.56,
  additional: (PRIZE_RATE * 100) / 0.51,
}

function calculate(holding: number) {
  const o = premiumBondOdds(holding)
  return {
    expectedAnnual: o.expectedAnnual,
    expectedMonthly: o.expectedAnnual / 12,
    expectedPrizesPerYear: o.expectedPrizesPerYear,
    chanceOfWinning: o.chanceMonth * 100,
    chanceYear: o.chanceYear * 100,
    medianAnnual: o.medianAnnual,
    medianRate: o.medianRate * 100,
    jackpotYearOneIn: o.jackpotYearOneIn,
  }
}

export default function PremiumBondsCalculator() {
  const [holding, setHolding] = useState('10000')

  const h = parseFloat(holding.replace(/[£,\s]/g, '')) || 0
  const clamped = Math.min(Math.max(h, 0), MAX_HOLDING)
  const belowMin = clamped > 0 && clamped < MIN_HOLDING
  const overMax = h > MAX_HOLDING
  const result = useMemo(() => calculate(clamped), [clamped])

  return (
    <div className="space-y-6">
      <div>
        <label className="block text-sm font-medium mb-2">How Much Do You Hold?</label>
        <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
          <input type="text" inputMode="numeric" value={holding} onChange={(e) => setHolding(e.target.value)} placeholder="10,000" className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="How Much Do You Hold?" /></div>
        <div className="flex flex-wrap gap-2 mt-3">
          {[1_000, 5_000, 10_000, 20_000, 25_000, 30_000, 40_000, 50_000].map(a => (
            <button key={a} onClick={() => setHolding(a.toLocaleString('en-GB'))} className="px-3 py-1.5 rounded-lg bg-muted text-sm font-medium hover:bg-accent transition-colors">£{a >= 1000 ? `${a/1000}K` : a}</button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground mt-1">Min £{MIN_HOLDING}, Max £{MAX_HOLDING.toLocaleString('en-GB')}</p>
      </div>

      {belowMin && (
        <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">The minimum Premium Bonds purchase is £{MIN_HOLDING}. Enter £{MIN_HOLDING} or more to see your odds.</p>
      )}

      {overMax && (
        <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">£{MAX_HOLDING.toLocaleString('en-GB')} is the most one person can hold. Bonds above the limit cannot win, so these figures are for £{MAX_HOLDING.toLocaleString('en-GB')}.</p>
      )}

      {clamped >= MIN_HOLDING && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Expected Annual Return</p><p className="text-xl font-bold text-primary">{formatCurrency(result.expectedAnnual)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Expected Monthly</p><p className="text-lg font-bold">{formatCurrency(result.expectedMonthly)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Expected Prizes/Year</p><p className="text-lg font-bold">{result.expectedPrizesPerYear.toFixed(1)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Monthly Win Chance</p><p className="text-lg font-bold">{result.chanceOfWinning.toFixed(1)}%</p></div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Typical (Median) Winnings a Year</p><p className="text-lg font-bold">{formatCurrency(result.medianAnnual)}</p><p className="text-xs text-muted-foreground">{result.medianRate.toFixed(2)}% of your holding</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Chance of a Prize in a Year</p><p className="text-lg font-bold">{result.chanceYear >= 99.95 ? '99.9%+' : `${result.chanceYear.toFixed(1)}%`}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">£1m Jackpot in a Year</p><p className="text-lg font-bold">1 in {(Math.round(result.jackpotYearOneIn / 1000) * 1000).toLocaleString('en-GB')}</p></div>
          </div>
          <p className="text-xs text-muted-foreground">{result.medianAnnual > 0 ? `About half of holders with £${clamped.toLocaleString('en-GB')} win more than the typical figure in a year and about half win less.` : `${(100 - result.chanceYear).toFixed(0)}% of holders with £${clamped.toLocaleString('en-GB')} win nothing in a year, so the typical figure is £0.`} The average is higher because it includes rare large prizes. Figures use the {AS_OF} rate and odds, and a year here is 12 draws. New bonds miss the next draw, so their first 12 months include 11 at most: about {formatCurrency(result.expectedAnnual * 11 / 12)} on average.</p>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            <p>Prize fund rate: {(PRIZE_RATE * 100)}% (tax-free). Odds of winning per £1 bond per month: 1 in {ODDS.toLocaleString('en-GB')}. The most common prizes are £50 and £100 (about {prizeShare(50).toFixed(0)}% of prizes each), then £25 (about {prizeShare(25).toFixed(0)}%).</p>
            <p className="mt-1">Prizes are tax-free and do not use your Personal Savings Allowance. If your savings interest already uses up that allowance, {(PRIZE_RATE * 100)}% tax-free matches {GROSS_EQUIVALENT.basic.toFixed(2)}% in a taxable account for a basic-rate taxpayer, {GROSS_EQUIVALENT.higher.toFixed(2)}% for a higher-rate taxpayer and {GROSS_EQUIVALENT.additional.toFixed(2)}% for an additional-rate taxpayer. Interest that still fits inside the allowance is tax-free anyway, so compare headline rates.</p>
            <p className="mt-1">At the planned savings income tax rates of 24%, 44% and 49% from 6 April 2027 (not yet law), the same prize fund rate would match {GROSS_EQUIVALENT_2027.basic.toFixed(2)}%, {GROSS_EQUIVALENT_2027.higher.toFixed(2)}% and {GROSS_EQUIVALENT_2027.additional.toFixed(2)}%.</p>
          </div>
        </div>
      )}
    </div>
  )
}
