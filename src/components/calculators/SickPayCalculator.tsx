import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// SSP 2026/27 — reformed from 6 April 2026 (Employment Rights Act 2025):
// the Lower Earnings Limit is removed (all employees qualify) and the 3 waiting
// days are abolished, so SSP is paid from the first qualifying day.
const SSP_RATE = 123.25 // flat weekly rate (2026/27)
const SSP_WAITING_DAYS = 0 // waiting days abolished from 6 April 2026
const SSP_MAX_WEEKS = 28
// Proposed 2027/28 rate (DWP proposed benefit and pension rates 2027 to 2028, 11 Nov 2026), note only
const SSP_RATE_2027 = 127.55

// daysOffSick = qualifying days (days you would normally have worked) missed through
// sickness. SSP is paid per qualifying day at the weekly rate divided by the number of
// qualifying days in the week, for up to 28 weeks' worth of qualifying days.
// Spells of sickness 8 weeks or less apart are linked and share the 28 weeks, so any
// weeks of SSP already paid in a linked spell come off the maximum.
function calculate(weeklyPay: number, daysOffSick: number, daysPerWeek: number, priorWeeks = 0) {
  // A blank box is not nil pay or a five-day week: ask for it
  const reason = !(weeklyPay > 0) ? 'Enter your weekly pay to see your sick pay'
    : daysPerWeek < 1 || daysPerWeek > 7 ? 'Enter the days you work in a week, from 1 to 7'
      : 'Enter at least 1 working day off sick'
  const qualifies = weeklyPay > 0 && daysPerWeek >= 1 && daysPerWeek <= 7 && daysOffSick >= 1
  if (!qualifies) return { qualifies, reason }

  // No Lower Earnings Limit from 6 April 2026. Low earners receive the lower of the
  // flat rate or 80% of average weekly earnings; everyone else gets the flat rate.
  const weeklyRate = Math.min(SSP_RATE, 0.80 * Math.max(0, weeklyPay))
  const dpw = Math.min(Math.max(daysPerWeek, 1), 7)
  const usedWeeks = Math.min(Math.max(priorWeeks, 0), SSP_MAX_WEEKS)
  const maxPaidDays = Math.max(0, Math.floor((SSP_MAX_WEEKS - usedWeeks) * dpw + 1e-9))
  const paidDays = Math.min(Math.max(0, daysOffSick - SSP_WAITING_DAYS), maxPaidDays)
  const dailyRate = weeklyRate / dpw
  const totalSSP = Math.round(paidDays * dailyRate * 100) / 100
  const sickWeeks = Math.floor(paidDays / dpw)
  // Shortfall against normal pay for the same working days
  const normalDailyPay = weeklyPay / dpw
  const normalPay = Math.round(daysOffSick * normalDailyPay * 100) / 100
  const shortfall = Math.max(0, Math.round((normalPay - totalSSP) * 100) / 100)

  return { qualifies, dpw, totalSSP, weeklyRate, dailyRate, paidDays, maxPaidDays, usedWeeks, sickWeeks, waitingDays: SSP_WAITING_DAYS, normalPay, shortfall }
}

export default function SickPayCalculator() {
  const [pay, setPay] = useState('500')
  const [days, setDays] = useState('10')
  const [daysPerWeek, setDaysPerWeek] = useState('5')
  const [priorWeeks, setPriorWeeks] = useState('')

  const result = useMemo(() => calculate(parseFloat(pay)||0, parseInt(days)||0, parseInt(daysPerWeek)||0, parseFloat(priorWeeks)||0), [pay, days, daysPerWeek, priorWeeks])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">Weekly Pay (gross)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="number" min="0" value={pay} onChange={(e) => setPay(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Weekly Pay (gross)" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Working Days Off Sick</label><input type="number" min="0" max="200" value={days} onChange={(e) => setDays(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Working days off sick" /><p className="text-xs text-muted-foreground mt-1">Days you would normally have worked, not calendar days</p></div>
        <div><label className="block text-sm font-medium mb-2">Working Days/Week</label><input type="number" min="1" max="7" value={daysPerWeek} onChange={(e) => setDaysPerWeek(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Working Days/Week" /></div>
        <div><label className="block text-sm font-medium mb-2">SSP weeks already paid in a linked spell (optional)</label><input type="number" min="0" max="28" step="any" value={priorWeeks} onChange={(e) => setPriorWeeks(e.target.value)} placeholder="0" className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="SSP weeks already paid in a linked spell" /><p className="text-xs text-muted-foreground mt-1">Only if an earlier spell of sickness ended 8 weeks or less before this one. If so, your SSP rate stays as it was in the first spell. If you earned less than £154.07 a week then or now, enter your weekly pay from before the first spell. The normal pay and shortfall shown will then use that pay too</p></div>
      </div>

      {result.qualifies && 'totalSSP' in result ? (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Total Statutory Sick Pay</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.totalSSP)}</p>
            <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.weeklyRate)}/week for up to {SSP_MAX_WEEKS} weeks</p>
          </div>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-1">
            <p>SSP is paid from the first qualifying day — the 3 waiting days were abolished on 6 April 2026.</p>
            <p>Rate: <span className="font-medium text-foreground">{formatCurrency(result.weeklyRate)}/week</span> ({formatCurrency(result.dailyRate)}/day for a {result.dpw}-day week)</p>
            <p>Paid for {result.paidDays} qualifying {result.paidDays === 1 ? 'day' : 'days'}. Maximum: {SSP_MAX_WEEKS} weeks ({SSP_MAX_WEEKS * result.dpw} qualifying days on this pattern){result.usedWeeks > 0 ? `, of which ${result.maxPaidDays} ${result.maxPaidDays === 1 ? 'day is' : 'days are'} left after ${result.usedWeeks} ${result.usedWeeks === 1 ? 'week' : 'weeks'} already paid in a linked spell` : ''}.</p>
            <p>Normal pay for these days: <span className="font-medium text-foreground">{formatCurrency(result.normalPay)}</span> &middot; shortfall compared with SSP: <span className="font-medium text-destructive">{formatCurrency(result.shortfall)}</span></p>
            <p>From April 2027 the weekly rate is planned to rise to {formatCurrency(SSP_RATE_2027)} (proposed), so sick days after the change would be paid at that rate. The figures above use the 2026/27 rate.</p>
          </div>
        </div>
      ) : !result.qualifies && 'reason' in result && (
        <div className="rounded-xl bg-orange-100 dark:bg-orange-950 p-4 text-sm text-orange-800 dark:text-orange-300">{result.reason}</div>
      )}
    </div>
  )
}
