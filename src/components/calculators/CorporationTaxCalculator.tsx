import { useState, useMemo } from 'react'
import { formatCurrency, formatPercent } from '@/utils'

// Corporation Tax 2026/27
const SMALL_PROFITS_RATE = 0.19
const SMALL_PROFITS_LIMIT = 50_000
const MAIN_RATE = 0.25
const UPPER_LIMIT = 250_000
const MARGINAL_FRACTION = 3 / 200 // 3/200ths

// Both limits are divided by (1 + associated companies) and reduced in
// proportion for an accounting period shorter than 12 months (days / 365).
// Marginal relief uses the standard fraction. Dividends from companies outside the
// group are exempt but count towards both limits: the relief is worked out on profit
// plus dividends and then scaled by profit / (profit + dividends) (CTM03925).
function limitsFor(associates: number, days: number) {
  const companies = 1 + Math.max(0, Math.floor(associates))
  const period = Math.min(Math.max(days, 1), 365) / 365
  return {
    lowerLimit: (SMALL_PROFITS_LIMIT / companies) * period,
    upperLimit: (UPPER_LIMIT / companies) * period,
  }
}

// Payment: the day after nine months from the end of the period (TMA 1970 s59D). Return: twelve months from its end.
// Counted from the day after the period, so month ends come out right (31 May: 1 March, 30 June: 1 April).
// Accounts of more than 12 months are two periods. The first is their first 12 months and has its own payment date;
// both returns are due 12 months after the end of the accounts (FA 1998 Sch 18 para 14, accounts of up to 18 months).
function deadlines(end: string, days: number) {
  const [y, m, d] = end.split('-').map(Number)
  if (!d || y < 2000) return null
  const next = new Date(Date.UTC(y, m - 1, d + 1))
  const later = (from: Date, months: number) => {
    const date = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + months, from.getUTCDate()))
    if (date.getUTCDate() !== from.getUTCDate()) date.setUTCDate(1) // no such day: the first of the next month
    return date
  }
  const secondPeriod = later(new Date(Date.UTC(y, m - 1, d + 1 - days)), 12)
  const text = (date: Date) => date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
  const file = later(next, 12)
  file.setUTCDate(file.getUTCDate() - 1)
  return { pay: text(later(next, 9)), firstPay: text(later(secondPeriod, 9)), file: text(file) }
}

function calculate(profit: number, associates = 0, days = 365, received = 0) {
  const { lowerLimit, upperLimit } = limitsFor(associates, days)
  const augmented = profit + received
  let tax: number
  let effectiveRate: number
  let marginalRelief = 0

  if (augmented <= lowerLimit) {
    tax = profit * SMALL_PROFITS_RATE
    effectiveRate = 19
  } else if (augmented >= upperLimit) {
    tax = profit * MAIN_RATE
    effectiveRate = 25
  } else {
    // Marginal relief
    const mainTax = profit * MAIN_RATE
    marginalRelief = (upperLimit - augmented) * MARGINAL_FRACTION * (augmented > 0 ? profit / augmented : 1)
    tax = mainTax - marginalRelief
    effectiveRate = profit > 0 ? (tax / profit) * 100 : 0
  }

  return { profit, tax, afterTax: profit - tax, effectiveRate, lowerLimit, upperLimit, marginalRelief }
}

export default function CorporationTaxCalculator() {
  const [profit, setProfit] = useState('120,000')
  const [associates, setAssociates] = useState('0')
  const [days, setDays] = useState('365')
  const [periodEnd, setPeriodEnd] = useState('')
  const [dividendsIn, setDividendsIn] = useState('')
  const val = parseFloat(profit.replace(/[£,\s]/g, '')) || 0
  const assoc = Math.max(0, parseInt(associates) || 0)
  const received = Math.max(0, parseFloat(dividendsIn.replace(/[£,\s]/g, '')) || 0)
  const typedDays = parseInt(days) || 0
  const periodDays = typedDays < 1 ? 365 : Math.min(typedDays, 365)
  const tooLong = typedDays > 366 // 366: twelve months that include 29 February
  const result = useMemo(() => calculate(val, assoc, periodDays, received), [val, assoc, periodDays, received])
  const due = deadlines(periodEnd, typedDays)
  // Large companies pay in instalments (gov.uk: over £1.5m a year, shared between associated companies, and at least £10,000 of tax a year)
  const largeLimit = (1_500_000 / (1 + assoc)) * (periodDays / 365)
  const large = val + received > largeLimit && result.tax >= 10_000 * (periodDays / 365)
  // In its first year over the limit a company still pays on the normal date, if profit is no more than £10m a year
  const oneGo = !tooLong && val + received <= (10_000_000 / (1 + assoc)) * (periodDays / 365)

  return (
    <div className="space-y-6">
      <div>
        <label htmlFor="ct-profit" className="block text-sm font-medium mb-2">Taxable profit for the period</label>
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">£</span>
          <input id="ct-profit" type="text" inputMode="numeric" value={profit} onChange={(e) => setProfit(e.target.value)} placeholder="100,000" className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Taxable profit for the period" />
        </div>
        <div className="flex flex-wrap gap-2 mt-3">
          {[30_000, 50_000, 100_000, 150_000, 250_000, 500_000].map((a) => (
            <button key={a} onClick={() => setProfit(a.toLocaleString('en-GB'))} className="px-3 py-1.5 rounded-lg bg-muted text-sm font-medium hover:bg-accent transition-colors">£{a / 1000}K</button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="ct-associates" className="block text-sm font-medium mb-2">Associated Companies</label>
          <input id="ct-associates" type="number" min="0" step="1" value={associates} onChange={(e) => setAssociates(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" />
          <p className="text-xs text-muted-foreground mt-1">Other companies under the same control. A spouse&apos;s or relative&apos;s company counts only if the businesses are commercially interdependent; leave out dormant companies. Enter 0 if none.</p>
        </div>
        <div>
          <label htmlFor="ct-days" className="block text-sm font-medium mb-2">Accounting Period (days)</label>
          <input id="ct-days" type="number" min="1" max="365" step="1" value={days} onChange={(e) => setDays(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" />
          <p className="text-xs text-muted-foreground mt-1">365 for a full year. A shorter period reduces both limits in proportion; enter the profit for that period, not an annual figure.</p>
          {typedDays < 1 && <p role="status" className="text-xs font-medium text-destructive mt-1">Enter the number of days in the period. Until you do, this result uses 365.</p>}
          {tooLong && <p role="status" className="text-xs font-medium text-destructive mt-1">An accounting period cannot be longer than 12 months, so this result uses 365 days. If your accounts cover more, you file two returns: work out the first 12 months here, then the remaining days with their own profit.</p>}
        </div>
      </div>

      <div>
        <label htmlFor="ct-dividends" className="block text-sm font-medium mb-2">Dividends your company received (optional)</label>
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
          <input id="ct-dividends" type="text" inputMode="numeric" value={dividendsIn} onChange={(e) => setDividendsIn(e.target.value)} placeholder="0" className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" />
        </div>
        <p className="text-xs text-muted-foreground mt-1">From shares the company owns. They are normally exempt from Corporation Tax, so leave them out of the profit above, but they count towards the £50,000 and £250,000 limits. Leave out dividends from companies in the same group.</p>
      </div>

      <div>
        <label htmlFor="ct-end" className="block text-sm font-medium mb-2">Last day of the accounting period (for your deadlines)</label>
        <input id="ct-end" type="date" value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" />
        {due && typedDays > 550 && (
          <p role="status" className="text-sm mt-2">To see the dates, enter each accounting period of up to 12 months on its own.</p>
        )}
        {due && typedDays <= 550 && (
          <p role="status" className="text-sm mt-2">
            {large
              ? <>Pay in instalments (see below){oneGo && <>, or by <strong>{due.pay}</strong> if this is your first year over the limit</>}</>
              : tooLong
                ? <>You have two payment dates: <strong>{due.firstPay}</strong> for the first 12 months and <strong>{due.pay}</strong> for the rest</>
                : <>Pay by <strong>{due.pay}</strong></>}. File {tooLong ? 'both Company Tax Returns' : 'the Company Tax Return'} by <strong>{due.file}</strong>.
            {(!large || oneGo) && ' If a payment date is a weekend or bank holiday, the money must arrive on the last working day before it, unless you pay by Faster Payments.'}
          </p>
        )}
      </div>

      {val > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-destructive/10 p-4 text-center">
              <p className="text-xs text-muted-foreground">Corporation Tax</p>
              <p className="text-xl font-bold text-destructive">{formatCurrency(result.tax)}</p>
            </div>
            <div className="rounded-xl bg-primary/10 p-4 text-center">
              <p className="text-xs text-muted-foreground">After Tax Profit</p>
              <p className="text-xl font-bold text-primary">{formatCurrency(result.afterTax)}</p>
            </div>
            <div className="rounded-xl bg-muted/50 p-4 text-center">
              <p className="text-xs text-muted-foreground">Effective Rate</p>
              <p className="text-xl font-bold">{formatPercent(result.effectiveRate)}</p>
            </div>
          </div>

          <div className="rounded-xl border border-border p-4 text-sm space-y-2 text-muted-foreground">
            <p className="font-medium text-foreground">How Corporation Tax works{assoc > 0 || periodDays < 365 ? ' for your company' : ''}:</p>
            <p>Profits up to {formatCurrency(result.lowerLimit)} — <span className="font-medium text-foreground">19%</span> (small profits rate)</p>
            <p>Profits between {formatCurrency(result.lowerLimit)} and {formatCurrency(result.upperLimit)} — <span className="font-medium text-foreground">19% to 25%</span> (marginal relief applies)</p>
            <p>Profits of {formatCurrency(result.upperLimit)} or more — <span className="font-medium text-foreground">25%</span> (main rate)</p>
            <p>A family company that mainly holds shares or savings (a close investment-holding company) pays 25% on all its profit.</p>
            {result.marginalRelief > 0 && (
              <p>Your marginal relief: ({formatCurrency(result.upperLimit)} − {formatCurrency(val + received)}) × 3/200{received > 0 ? ` × ${formatCurrency(val)} ÷ ${formatCurrency(val + received)}` : ''} = <span className="font-medium text-foreground">{formatCurrency(result.marginalRelief)}</span>, taken off {formatCurrency(val * MAIN_RATE)} at 25%.</p>
            )}
            {received > 0 && (
              <p>The dividends are not taxed here, but the limits apply to your profit plus the dividends, {formatCurrency(val + received)}.</p>
            )}
            {large && (
              <p>Your profit{received > 0 ? ' plus dividends' : ''} is over {formatCurrency(largeLimit)}, the large company limit for this period, so the tax is normally due in quarterly instalments. The first falls 6 months and 13 days after the period starts, and earlier still if profits are over £20 million a year. A company in its first year over the limit still pays in one go if its profit is no more than £10 million a year. Associated companies share these limits.</p>
            )}
            {(assoc > 0 || periodDays < 365) && (
              <p>The £50,000 and £250,000 limits are divided by {1 + assoc} (your company plus {assoc} associated)
                {periodDays < 365 ? ` and scaled by ${periodDays}/365 for the short accounting period` : ''}.</p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
