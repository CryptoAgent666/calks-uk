import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import ShareRow, { useUrlParam } from '@/components/ShareRow'

// Statutory redundancy pay 2026/27 (effective 6 April 2026)
const WEEKLY_PAY_CAP = 751 // GB capped weekly pay (£751 from 6 April 2026, was £719 in 2025/26; SI 2026/310)
const WEEKLY_PAY_CAP_NI = 783 // Northern Ireland week's pay limit from 6 April 2026 (Department for the Economy)
const MAX_YEARS = 20

type Nation = 'gb' | 'ni'

function calculate(age: number, yearsService: number, weeklyPay: number, nation: Nation = 'gb') {
  const cap = nation === 'ni' ? WEEKLY_PAY_CAP_NI : WEEKLY_PAY_CAP
  const cappedPay = Math.min(weeklyPay, cap)
  // Statutory redundancy pay needs at least 2 full years' service
  const years = yearsService >= 2 ? Math.min(yearsService, MAX_YEARS) : 0

  let totalWeeks = 0

  for (let y = 0; y < years; y++) {
    // A year counts at the higher rate only if you were that age throughout it (ERA 1996 s162/s119),
    // so each year is judged by your age at its start
    const ageAtYear = age - (years - y)
    if (ageAtYear < 22) totalWeeks += 0.5
    else if (ageAtYear < 41) totalWeeks += 1
    else totalWeeks += 1.5
  }

  const statutoryPay = totalWeeks * cappedPay

  return {
    totalWeeks, statutoryPay, cappedPay, cap,
    isCapped: weeklyPay > cap,
    taxFreeAmount: Math.min(statutoryPay, 30_000),
  }
}

export default function RedundancyPayCalculator() {
  const [age, setAge] = useUrlParam('age', '35')
  const [years, setYears] = useUrlParam('years', '5')
  const [weeklyPay, setWeeklyPay] = useUrlParam('pay', '600')
  const [nationRaw, setNation] = useUrlParam('nation', 'gb')

  const nation: Nation = nationRaw === 'ni' ? 'ni' : 'gb'
  const a = parseInt(age) || 0
  const y = parseInt(years) || 0
  const w = parseFloat(weeklyPay) || 0
  const result = useMemo(() => calculate(a, y, w, nation), [a, y, w, nation])

  return (
    <div className="space-y-6">
      <div>
        <label htmlFor="red-nation" className="block text-sm font-medium mb-2">Where you work</label>
        <select id="red-nation" value={nation} onChange={(e) => setNation(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring">
          <option value="gb">England, Scotland or Wales (week's pay capped at £{WEEKLY_PAY_CAP})</option>
          <option value="ni">Northern Ireland (week's pay capped at £{WEEKLY_PAY_CAP_NI})</option>
        </select>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label htmlFor="red-age" className="block text-sm font-medium mb-2">Your Age</label>
          <input id="red-age" type="number" min="16" max="75" value={age} onChange={(e) => setAge(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Your Age" />
        </div>
        <div>
          <label htmlFor="red-years" className="block text-sm font-medium mb-2">Years of Service</label>
          <input id="red-years" type="number" min="0" max="50" value={years} onChange={(e) => setYears(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Years of Service" />
        </div>
        <div>
          <label htmlFor="red-pay" className="block text-sm font-medium mb-2">Weekly Pay (gross)</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input id="red-pay" type="number" min="0" value={weeklyPay} onChange={(e) => setWeeklyPay(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Weekly Pay (gross)" />
          </div>
        </div>
      </div>

      {a > 0 && y > 0 && w > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Statutory Redundancy Pay</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.statutoryPay)}</p>
            <p className="text-sm text-muted-foreground mt-1">{result.totalWeeks} weeks' pay</p>
            {y < 2 && <p className="text-sm text-muted-foreground mt-1">You need at least 2 years' continuous service to qualify for statutory redundancy pay.</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl bg-green-100 dark:bg-green-950 p-4 text-center">
              <p className="text-xs text-muted-foreground">Tax-Free (up to £30,000)</p>
              <p className="text-lg font-bold text-green-700 dark:text-green-400">{formatCurrency(result.taxFreeAmount)}</p>
            </div>
            <div className="rounded-xl bg-muted/50 p-4 text-center">
              <p className="text-xs text-muted-foreground">Weekly Pay Used</p>
              <p className="text-lg font-bold">{formatCurrency(result.cappedPay)}{result.isCapped ? ' (capped)' : ''}</p>
            </div>
          </div>

          <div className="rounded-xl border border-border p-4 text-sm space-y-1 text-muted-foreground">
            <p className="font-medium text-foreground">How it's calculated:</p>
            <p>Under 22: <span className="font-medium text-foreground">0.5 week</span> per year of service</p>
            <p>22 to 40: <span className="font-medium text-foreground">1 week</span> per year of service</p>
            <p>41 and over: <span className="font-medium text-foreground">1.5 weeks</span> per year of service</p>
            <p>Weekly pay capped at <span className="font-medium text-foreground">£{result.cap}</span>{nation === 'ni' ? ' in Northern Ireland' : ' in England, Scotland and Wales'}. Maximum <span className="font-medium text-foreground">{MAX_YEARS} years</span> counted, so the most you can get is <span className="font-medium text-foreground">{formatCurrency(result.cap * 30)}</span>.</p>
            <p>{nation === 'ni' ? 'Northern Ireland limits from 6 April 2026. In England, Scotland and Wales the cap is £751 (maximum £22,530).' : 'England, Scotland and Wales limits from 6 April 2026. In Northern Ireland the cap is £783 (maximum £23,490).'}</p>
          </div>

          <ShareRow params={{ age, years, pay: weeklyPay, nation }} />
        </div>
      )}
    </div>
  )
}
