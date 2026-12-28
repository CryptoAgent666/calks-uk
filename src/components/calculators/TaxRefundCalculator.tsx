import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

import { incomeTaxOnTaxable, personalAllowance, SA_YEARS, type SaYearId } from '@/data/self-assessment'

// PAYE refund estimator. Cumulative PAYE assumes your year-to-date pay
// continues all year; stop working mid-year (redundancy, career break, study,
// retirement) and you have usually overpaid. Compare tax actually deducted
// with tax due on what the full year will really total, including income that
// is not on the P45 (State Pension, Jobseeker's Allowance, company benefits).
// Bands for both years come from src/data/self-assessment.ts.
const YEARS: SaYearId[] = ['2026-27', '2025-26']

type Region = 'ruk' | 'scotland'

function annualTax(income: number, region: Region, year: SaYearId): number {
  return incomeTaxOnTaxable(income - personalAllowance(income), region === 'scotland', year)
}

const REBATE_CHECKLIST = [
  { label: 'Uniform / work clothing flat-rate allowance', detail: '£60 to £1,022 a year depending on trade (£60 if your job is not listed, most listed trades £60–£140, airline cabin crew £720, pilots £1,022); claim 4 back years', href: null },
  { label: 'Business mileage paid below the approved rate', detail: 'First 10,000 miles: 55p for 2026/27, 45p in earlier years. Above that: 25p (Budget 2026 plans 35p from 6 April 2027). Claim relief on the shortfall', href: '/calculator/mileage-allowance-calculator/' },
  { label: 'Working-from-home relief', detail: '£6/week for 2022/23 to 2025/26 if required to work from home (ended April 2026)', href: '/calculator/work-from-home-tax-relief-calculator/' },
  { label: 'Marriage Allowance not claimed', detail: 'Up to £252/year, backdatable 4 years', href: '/calculator/marriage-allowance-calculator/' },
  { label: 'Professional fees & subscriptions', detail: 'HMRC-approved bodies (e.g. NMC, UNISON sections)', href: null },
  { label: 'Emergency tax on a pension withdrawal', detail: 'Month-1 code over-taxes one-off withdrawals', href: '/calculator/pension-emergency-tax-calculator/' },
]

function calculate(paidToDate: number, taxToDate: number, furtherIncome: number, region: Region, year: SaYearId) {
  const annualTotal = paidToDate + furtherIncome
  const due = annualTax(annualTotal, region, year)
  const refund = taxToDate - due
  return { annualTotal, due, refund }
}

export default function TaxRefundCalculator() {
  const [paid, setPaid] = useState('18,000')
  const [tax, setTax] = useState('2,200')
  const [further, setFurther] = useState('0')
  const [region, setRegion] = useState<Region>('ruk')
  const [year, setYear] = useState<SaYearId>('2026-27')
  const current = year === '2026-27'

  const p = parseFloat(paid.replace(/[£,\s]/g, '')) || 0
  const t = parseFloat(tax.replace(/[£,\s]/g, '')) || 0
  const f = Math.max(0, parseFloat(further.replace(/[£,\s]/g, '')) || 0)
  const result = useMemo(() => calculate(p, t, f, region, year), [p, t, f, region, year])
  // A blank box is not a 0: no pay would read as a full refund, no tax as a debt to HMRC
  const needsFigures = [paid, tax, further].some((v) => v.trim() === '')

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Tax year">
        {YEARS.map((id) => (
          <button key={id} type="button" aria-pressed={year === id} onClick={() => setYear(id)} className={`px-4 py-2.5 rounded-xl text-sm font-medium border ${year === id ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border'}`}>{SA_YEARS[id].label} {id === '2026-27' ? '(this tax year)' : '(last tax year)'}</button>
        ))}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-sm font-medium mb-2">{current ? 'Taxable Pay So Far This Year' : 'Taxable Pay in 2025/26'}</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input type="text" inputMode="numeric" value={paid} onChange={(e) => setPaid(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label={current ? 'Taxable Pay So Far This Year' : 'Taxable Pay in 2025/26'} />
          </div>
          <p className="text-xs text-muted-foreground mt-1">{current ? '"Total pay to date" on your P45 or last payslip' : 'The total for the year on your P60, or on your P45 if you had left by 5 April 2026'}</p>
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">{current ? 'Tax Deducted So Far' : 'Tax Deducted in 2025/26'}</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input type="text" inputMode="numeric" value={tax} onChange={(e) => setTax(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label={current ? 'Tax Deducted So Far' : 'Tax Deducted in 2025/26'} />
          </div>
          <p className="text-xs text-muted-foreground mt-1">{current ? '"Total tax to date" on the same document' : 'On the same document'}. If tax was also taken from the income in the next box, such as a second job or a private pension, add it here</p>
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Other Taxable Income in {SA_YEARS[year].label}</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input type="text" inputMode="numeric" value={further} onChange={(e) => setFurther(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label={`Other Taxable Income in ${SA_YEARS[year].label}`} />
          </div>
          <p className="text-xs text-muted-foreground mt-1">State Pension, Jobseeker&apos;s Allowance, company benefits, another pension or another job, if not in your pay figure{current ? ', already received or expected by 5 April' : ''}. Leave out savings interest and dividends, which have their own allowances. 0 only if there is none</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button aria-pressed={region === 'ruk'} onClick={() => setRegion('ruk')} className={`px-4 py-2.5 rounded-xl text-sm font-medium border ${region === 'ruk' ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border'}`}>England, Wales &amp; NI</button>
        <button aria-pressed={region === 'scotland'} onClick={() => setRegion('scotland')} className={`px-4 py-2.5 rounded-xl text-sm font-medium border ${region === 'scotland' ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border'}`}>Scotland</button>
      </div>

      {needsFigures && (
        <p className="text-sm text-muted-foreground" role="status">Enter your pay, the tax deducted and any other taxable income to see the result. Type 0 where there is none.</p>
      )}

      {!needsFigures && result && (
        <div className="space-y-4 animate-fade-in-up">
          <div className={`rounded-2xl p-6 text-center ${result.refund > 0 ? 'bg-green-100/60 dark:bg-green-950/60' : 'bg-muted/50 border border-border'}`}>
            <p className="text-sm text-muted-foreground">
              {f > 0 && current ? 'Estimated position for the year' : result.refund > 0 ? 'Estimated Tax Refund' : result.refund < 0 ? 'Estimated Underpayment' : 'Nothing Owed Either Way'}
            </p>
            <p className={`text-3xl font-bold mt-1 ${result.refund > 0 ? 'text-green-700 dark:text-green-400' : ''}`}>
              {formatCurrency(Math.abs(result.refund))}
              {f > 0 && current && <span className="block text-base font-medium text-muted-foreground mt-1">{result.refund > 0 ? 'overpaid so far' : result.refund < 0 ? 'still to be collected' : 'balanced'}</span>}
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              Tax due on a full-year income of {formatCurrency(result.annualTotal)}: {formatCurrency(result.due)} · deducted{current ? ' so far' : ''}: {formatCurrency(t)}
            </p>
            {f > 0 && current && (
              <p className="text-sm text-muted-foreground mt-2">
                If the other income is pay still to come, from this job or a new one, your employer taxes it through your tax code and the difference normally works itself out in your payslips. No tax is taken from State Pension, Jobseeker&apos;s Allowance or company benefits when you get them, so HMRC collects that tax through a tax code or after the year ends.
              </p>
            )}
            {current && f === 0 && result.refund > 0 && (
              <p className="text-sm text-muted-foreground mt-2">This counts no more pay before 5 April 2027. Still working, or about to start a job? Add the pay to come to Other Taxable Income. Your tax-free allowance is spread over the year, so there is often nothing to claim yet.</p>
            )}
            {result.refund < 0 && !(f > 0 && current) && (
              <p className="text-sm text-muted-foreground mt-2">HMRC normally collects an underpayment of less than £3,000 by changing your tax code. For a larger amount, or if you have no wages or pension to take it from, it writes to you about how to pay.</p>
            )}
          </div>

          {result.refund > 0 && (
            <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
              <p className="font-medium text-foreground">How to claim</p>
              {current ? (
                <>
                  <p className="mt-1">
                    Form <strong>P50</strong> gets the money back now if you have had your final pay and are not claiming a taxable benefit such as Jobseeker&apos;s Allowance. If you are unemployed, wait until you have been out of work for 4 weeks. HMRC does not set that wait if you have retired or gone back to full-time study. The form asks for any State Pension too.
                    You cannot use it if your old employer pays you a pension (the pension provider makes the refund) or if you are still registered with an employment agency. In a new job, the refund comes through your pay.
                  </p>
                  <p className="mt-1">
                    Otherwise HMRC checks after 5 April and sends a <strong>P800</strong> letter if you are due a refund. Read it: either a cheque is on its way or you have to claim the money yourself.
                  </p>
                </>
              ) : (
                <p className="mt-1">
                  If you had a <strong>P800</strong> letter for 2025/26, it says how to get the money. The last ones were due by 30 November 2026. If you had none, sign in to your personal tax account, check the tax recorded for the year and tell HMRC you paid too much. You have until 5 April 2030. If you send a Self Assessment return, the refund comes through that instead.
                </p>
              )}
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            You can claim for this year and the previous 4 tax years. Outside Scotland the allowance and tax bands were the same in 2023/24 and 2024/25, so the 2025/26 setting works for those years too. The result assumes the standard Personal Allowance, with no Marriage Allowance or work expenses.
          </p>

          <div className="rounded-xl border border-border p-4">
            <p className="text-sm font-medium mb-2">Also commonly owed — check these:</p>
            <ul className="space-y-2">
              {REBATE_CHECKLIST.map((r) => (
                <li key={r.label} className="text-sm text-muted-foreground flex items-start gap-2">
                  <span className="mt-1.5 h-1 w-1 rounded-full bg-primary shrink-0"></span>
                  <span>
                    {r.href ? <a href={r.href} className="text-primary underline">{r.label}</a> : <span className="text-foreground">{r.label}</span>}
                    {' — '}{r.detail}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  )
}
