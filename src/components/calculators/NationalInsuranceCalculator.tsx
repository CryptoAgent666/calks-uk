import { useState, useMemo } from 'react'
import { formatCurrency, formatPercent } from '@/utils'

// Class 1 Employee NI rates 2026/27
const NI_PRIMARY_THRESHOLD = 12_570
const NI_UPPER_EARNINGS_LIMIT = 50_270
const NI_MAIN_RATE = 0.08 // 8%
const NI_ADDITIONAL_RATE = 0.02 // 2%

// Class 4 for the self-employed: the same two limits, 6% then 2%
const CLASS4_MAIN_RATE = 0.06

// Employer (secondary) Class 1
const SECONDARY_THRESHOLD = 5_000
const EMPLOYER_RATE = 0.15

function calculateNI(gross: number, mainRate = NI_MAIN_RATE) {
  let niContributions = 0

  if (gross <= NI_PRIMARY_THRESHOLD) {
    niContributions = 0
  } else if (gross <= NI_UPPER_EARNINGS_LIMIT) {
    niContributions = (gross - NI_PRIMARY_THRESHOLD) * mainRate
  } else {
    niContributions = (NI_UPPER_EARNINGS_LIMIT - NI_PRIMARY_THRESHOLD) * mainRate +
                      (gross - NI_UPPER_EARNINGS_LIMIT) * NI_ADDITIONAL_RATE
  }

  return {
    gross,
    niContributions,
    effectiveRate: gross > 0 ? (niContributions / gross) * 100 : 0,
    monthlyNI: niContributions / 12,
    weeklyNI: niContributions / 52,
  }
}

export default function NationalInsuranceCalculator() {
  const [income, setIncome] = useState('35000')
  const [selfEmployed, setSelfEmployed] = useState(false)

  const gross = parseFloat(income.replace(/[£,\s]/g, '')) || 0
  const mainRate = selfEmployed ? CLASS4_MAIN_RATE : NI_MAIN_RATE
  const result = useMemo(() => calculateNI(gross, mainRate), [gross, mainRate])
  const label = selfEmployed ? 'Yearly profit (after expenses)' : 'Yearly pay before tax, from one job'

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-2">
        {[false, true].map((self) => (
          <button
            key={String(self)}
            type="button"
            aria-pressed={selfEmployed === self}
            onClick={() => setSelfEmployed(self)}
            className={`px-4 py-2.5 rounded-xl text-sm font-medium border ${selfEmployed === self ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}
          >
            {self ? 'Self-employed (Class 4)' : 'Employee or director (Class 1)'}
          </button>
        ))}
      </div>
      <div>
        <label htmlFor="ni-income" className="block text-sm font-medium mb-2">
          {label}
        </label>
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">£</span>
          <input
            id="ni-income"
            type="text"
            inputMode="numeric"
            value={income}
            onChange={(e) => setIncome(e.target.value)}
            placeholder="35,000"
            className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"
           aria-label={label} />
        </div>
        <div className="flex flex-wrap gap-2 mt-3">
          {[25_000, 35_000, 50_000, 75_000, 100_000].map((amount) => (
            <button
              key={amount}
              onClick={() => setIncome(amount.toLocaleString('en-GB'))}
              className="px-3 py-1.5 rounded-lg bg-muted text-sm font-medium hover:bg-accent transition-colors"
            >
              £{(amount / 1000)}K
            </button>
          ))}
        </div>
      </div>

      {gross > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-muted/50 p-4">
              <p className="text-xs text-muted-foreground">Annual NI</p>
              <p className="text-lg font-bold text-destructive">{formatCurrency(result.niContributions)}</p>
            </div>
            <div className="rounded-xl bg-muted/50 p-4">
              <p className="text-xs text-muted-foreground">Monthly NI</p>
              <p className="text-lg font-bold">{formatCurrency(result.monthlyNI)}</p>
            </div>
            <div className="rounded-xl bg-muted/50 p-4">
              <p className="text-xs text-muted-foreground">Weekly NI</p>
              <p className="text-lg font-bold">{formatCurrency(result.weeklyNI)}</p>
            </div>
            <div className="rounded-xl bg-muted/50 p-4">
              <p className="text-xs text-muted-foreground">Effective Rate</p>
              <p className="text-lg font-bold">{formatPercent(result.effectiveRate)}</p>
            </div>
          </div>

          <div className="rounded-xl border border-border p-4 space-y-2 text-sm">
            <h3 className="font-semibold">How it's calculated</h3>
            <p className="text-muted-foreground">
              No NI on the first {formatCurrency(NI_PRIMARY_THRESHOLD)} ({selfEmployed ? 'Lower Profits Limit' : 'Primary Threshold'}).
            </p>
            <p className="text-muted-foreground">
              {selfEmployed ? '6% on profits' : '8% on earnings'} between {formatCurrency(NI_PRIMARY_THRESHOLD)} and {formatCurrency(NI_UPPER_EARNINGS_LIMIT)}, then 2% above.
            </p>
            {selfEmployed ? (
              <p className="text-muted-foreground">
                You pay Class 4 through Self Assessment, with your income tax. It stops from the 6 April after you reach State Pension age. If you also have a job, Class 4 can be lower: the <a href="/calculator/annual-tax-summary-calculator/" className="text-primary underline">annual tax summary calculator</a> applies the yearly maximum.
              </p>
            ) : (
              <>
                <p className="text-muted-foreground">
                  Your employer pays {formatCurrency(Math.max(0, gross - SECONDARY_THRESHOLD) * EMPLOYER_RATE)} on top, 15% of pay above {formatCurrency(SECONDARY_THRESHOLD)}. It does not come out of your wages. For staff under 21 and apprentices under 25 it starts only above {formatCurrency(NI_UPPER_EARNINGS_LIMIT)}.
                </p>
                <p className="text-muted-foreground">
                  This is for one job paid evenly all year, below State Pension age. NI is worked out payday by payday and job by job, so a bonus, a few months&apos; work or a second job gives a different total. A company director&apos;s NI is worked out on the pay of the whole tax year, so a bonus is counted correctly here. Rent, interest, dividends and pensions carry no NI.
                </p>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
