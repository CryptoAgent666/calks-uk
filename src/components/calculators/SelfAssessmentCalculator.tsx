import { useState, useMemo } from 'react'
import { formatCurrency, formatPercent } from '@/utils'
import {
  SA_YEARS,
  SA_YEAR_IDS,
  DEFAULT_SA_YEAR,
  saBill,
  POA_THRESHOLD,
  POA_DEDUCTED_SHARE,
  type SaYearId,
} from '@/data/self-assessment'
import { STUDENT_LOAN_PLANS, type PlanId } from '@/data/second-job'
import { HICBC_START } from '@/data/child-benefit'

// All rates, bands and the payments on account rules live in src/data/self-assessment.ts, shared
// with the late penalty and payments on account calculators and with this page's prose.

const inputCls = 'w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring'
const smallInputCls = 'w-full rounded-xl border border-input bg-background px-8 py-2.5 font-medium focus:outline-none focus:ring-2 focus:ring-ring'
const parse = (s: string) => Math.max(0, parseFloat(s.replace(/[,£\s]/g, '')) || 0)

function Pounds({ id, label, value, onChange, placeholder, help, big }: { id: string; label: string; value: string; onChange: (v: string) => void; placeholder: string; help?: string; big?: boolean }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium mb-2">{label}</label>
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">£</span>
        <input id={id} type="text" inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={big ? inputCls : smallInputCls} aria-label={label} />
      </div>
      {help && <p className="text-xs text-muted-foreground mt-1">{help}</p>}
    </div>
  )
}

export default function SelfAssessmentCalculator() {
  const [yearId, setYearId] = useState<SaYearId>(DEFAULT_SA_YEAR)
  const [profit, setProfit] = useState('55,000')
  const [other, setOther] = useState('')
  const [paye, setPaye] = useState('')
  const [poaPaid, setPoaPaid] = useState('')
  const [dividends, setDividends] = useState('')
  const [scotland, setScotland] = useState(false)
  const [pensionAge, setPensionAge] = useState(false)
  const [plan, setPlan] = useState<PlanId>('none')
  const [loanPaid, setLoanPaid] = useState('')
  const [childBenefit, setChildBenefit] = useState('')

  const year = SA_YEARS[yearId]
  const val = parse(profit)
  const otherVal = parse(other)
  const divVal = parse(dividends)
  const r = useMemo(
    () => saBill({ year: yearId, profit: val, otherIncome: otherVal, dividends: divVal, taxDeducted: parse(paye), poaPaid: parse(poaPaid), scottish: scotland, overPensionAge: pensionAge, loanPlan: plan, loanDeducted: parse(loanPaid), childBenefit: parse(childBenefit) }),
    [yearId, val, otherVal, divVal, paye, poaPaid, scotland, pensionAge, plan, loanPaid, childBenefit],
  )
  const onlyProfit = r.otherIncome === 0 && r.dividends === 0 && r.taxDeducted === 0

  return (
    <div className="space-y-6">
      <div>
        <span className="block text-sm font-medium mb-2">Tax year</span>
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Tax year">
          {SA_YEAR_IDS.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setYearId(id)}
              aria-pressed={yearId === id}
              className={`px-3 py-2.5 rounded-xl text-sm font-medium border ${yearId === id ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}
            >
              {SA_YEARS[id].label} <span>(due {SA_YEARS[id].deadline})</span>
            </button>
          ))}
        </div>
      </div>

      <div>
        <Pounds id="sa-profit" label="Annual net profit from self-employment" value={profit} onChange={setProfit} placeholder="40,000" big />
        <div className="flex flex-wrap gap-2 mt-3">
          {[20_000, 30_000, 50_000, 75_000, 100_000].map((a) => (
            <button key={a} type="button" onClick={() => setProfit(a.toLocaleString('en-GB'))} className="px-3 py-1.5 rounded-lg bg-muted text-sm font-medium hover:bg-accent transition-colors">£{a / 1000}K</button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Pounds id="sa-other" label="Salary, pension or rent (optional)" value={other} onChange={setOther} placeholder="0" help="Gross pay or pension in the same year. Rental profit goes here too: it is taxed like pay, with no Class 4 NI" />
        <Pounds id="sa-paye" label="Tax already paid through PAYE" value={paye} onChange={setPaye} placeholder="0" help="From your P60 or pension statement" />
        <Pounds id="sa-dividends" label="Dividends outside an ISA (optional)" value={dividends} onChange={setDividends} placeholder="0" help="The full amount, before the £500 allowance" />
        <Pounds id="sa-poa" label={`Payments on account made for ${year.label}`} value={poaPaid} onChange={setPoaPaid} placeholder="0" help="Leave 0 if this is your first return" />
        <div>
          <label htmlFor="sa-loan" className="block text-sm font-medium mb-2">Student loan</label>
          <select id="sa-loan" value={plan} onChange={(e) => setPlan(e.target.value as PlanId)} className="w-full rounded-xl border border-input bg-background px-4 py-2.5 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Student loan">
            {(Object.keys(STUDENT_LOAN_PLANS) as PlanId[]).map((id) => <option key={id} value={id}>{STUDENT_LOAN_PLANS[id].name}</option>)}
          </select>
          {plan !== 'none' && <p className="text-xs text-muted-foreground mt-1">{plan === 'plan5' && yearId === '2025-26' ? 'Plan 5 repayments only began on 6 April 2026, so nothing is due for 2025/26' : 'Choose a plan only if your repayments had begun by the end of that tax year, normally from the April after you left the course. Counts your profit, everything in the salary box, and dividends over £2,000. HMRC adds up rent, interest and dividends: it ignores them all if the total is £2,000 or less, and counts them all if it is more. Pay and pensions always count'}</p>}
        </div>
        {plan !== 'none' && <Pounds id="sa-loan-paid" label="Student loan taken from your pay" value={loanPaid} onChange={setLoanPaid} placeholder="0" help="From your P60. Leave 0 if you had no employer" />}
        {r.totalIncome > HICBC_START && <Pounds id="sa-child" label={`Child Benefit received in ${year.label}`} value={childBenefit} onChange={setChildBenefit} placeholder="0" help={`Paid to you or your partner. Leave 0 if your partner's income is higher than yours. A full year is ${formatCurrency(year.childBenefit.first)} for one child or ${formatCurrency(year.childBenefit.first + year.childBenefit.other)} for two`} />}
      </div>

      <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={scotland} onChange={(e) => setScotland(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">I pay Scottish Income Tax (Class 4 NI is the same across the UK)</span></label>
      <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={pensionAge} onChange={(e) => setPensionAge(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">I reached State Pension age before 6 April {yearId.slice(0, 4)} (no Class 4 NI)</span></label>

      {(val > 0 || otherVal > 0 || divVal > 0) && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Self Assessment tax{r.studentLoan > 0 ? ' and student loan' : ''} for {year.label}</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(r.bill)}</p>
            <p className="text-sm text-muted-foreground mt-1">
              Due by {year.deadline}: <span className="font-semibold text-foreground">{formatCurrency(r.dueJanuary)}</span>
              {r.poa.required && r.dueJanuary > 0 ? ' including the first payment on account' : ''}
            </p>
            {r.balancing < 0 && <p className="text-sm text-muted-foreground mt-1">Overpaid through PAYE or payments on account: {formatCurrency(-r.balancing)}. {r.poa.required ? `HMRC pays off tax due in the next 45 days before it refunds anything, so for a return sent from mid-December this goes towards the first payment on account${r.refundLeft > 0 ? `, and ${formatCurrency(r.refundLeft)} is left to refund` : ''}. If HMRC refunds you before then, the full ${formatCurrency(r.poa.each)} is due in January.` : 'Ask for the refund on the return, or claim it in your HMRC online account afterwards.'}</p>}
          </div>

          {r.otherIncome > 12_570 && r.taxDeducted === 0 && (
            <p className="text-sm rounded-xl border border-border p-4">No PAYE tax is entered, so this bill includes all the tax on your {formatCurrency(r.otherIncome)} of other income. If that is a salary or pension, add the tax shown on your P60 or P45.</p>
          )}
          {r.studentLoan > 0 && loanPaid.trim() === '' && r.otherIncome > year.loanThresholds[plan] && (
            <p className="text-sm rounded-xl border border-border p-4">No student loan from your pay is entered, so this bill includes the whole repayment on your {formatCurrency(r.otherIncome)} of other income. If an employer took some, add the amount shown on your P60.</p>
          )}

          <table className="w-full text-sm">
            <tbody>
              <tr className="border-b border-border/50"><td className="py-2.5 font-medium">Net profit</td><td className="text-right tabular-nums">{formatCurrency(r.profit)}</td></tr>
              {r.otherIncome > 0 && <tr className="border-b border-border/50"><td className="py-2.5">Salary, pension or rent</td><td className="text-right tabular-nums">{formatCurrency(r.otherIncome)}</td></tr>}
              {r.dividends > 0 && <tr className="border-b border-border/50"><td className="py-2.5">Dividends</td><td className="text-right tabular-nums">{formatCurrency(r.dividends)}</td></tr>}
              <tr className="border-b border-border/50"><td className="py-2.5 text-muted-foreground">Personal Allowance{r.personalAllowance < 12_570 ? ' (tapered above £100,000)' : ''}</td><td className="text-right tabular-nums text-muted-foreground">{formatCurrency(r.personalAllowance)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2.5 text-destructive">Income tax{scotland ? ' (Scottish rates)' : ''}{r.otherIncome > 0 ? (r.dividends > 0 ? ' except on dividends' : ' on all income') : ''}</td><td className="text-right tabular-nums text-destructive">{formatCurrency(r.incomeTax)}</td></tr>
              {r.dividends > 0 && <tr className="border-b border-border/50"><td className="py-2.5 text-destructive">Dividend tax ({year.dividendRates.map((x) => formatPercent(x * 100)).join(' / ')})</td><td className="text-right tabular-nums text-destructive">{formatCurrency(r.dividendTax)}</td></tr>}
              <tr className="border-b border-border/50"><td className="py-2.5 text-destructive">Class 4 NI (6% / 2%)</td><td className="text-right tabular-nums text-destructive">{formatCurrency(r.class4)}</td></tr>
              {r.childBenefitCharge > 0 && <tr className="border-b border-border/50"><td className="py-2.5 text-destructive">High Income Child Benefit Charge</td><td className="text-right tabular-nums text-destructive">{formatCurrency(r.childBenefitCharge)}</td></tr>}
              {r.studentLoan > 0 && <tr className="border-b border-border/50"><td className="py-2.5 text-destructive">Student loan{parse(loanPaid) > 0 ? ', after what your employer took' : ''}</td><td className="text-right tabular-nums text-destructive">{formatCurrency(r.studentLoan)}</td></tr>}
              {r.taxDeducted > 0 && <tr className="border-b border-border/50"><td className="py-2.5">Less tax paid through PAYE</td><td className="text-right tabular-nums">−{formatCurrency(r.taxDeducted)}</td></tr>}
              <tr className="border-b border-border font-semibold"><td className="py-2.5">Tax{r.studentLoan > 0 ? ' and student loan' : ''} for the year through Self Assessment</td><td className="text-right tabular-nums">{formatCurrency(r.bill)}</td></tr>
              {r.poaPaid > 0 && <tr className="border-b border-border/50"><td className="py-2.5">Less payments on account already made</td><td className="text-right tabular-nums">−{formatCurrency(r.poaPaid)}</td></tr>}
              <tr className="border-b border-border/50"><td className="py-2.5">{r.balancing >= 0 ? `Balancing payment, ${year.deadline}` : 'Overpaid'}</td><td className="text-right tabular-nums">{r.balancing < 0 ? '−' : ''}{formatCurrency(Math.abs(r.balancing))}</td></tr>
              {r.poa.required && <tr className="border-b border-border/50"><td className="py-2.5">First payment on account for {year.nextLabel}</td><td className="text-right tabular-nums">{formatCurrency(r.poa.each)}</td></tr>}
              <tr className="font-semibold text-primary"><td className="py-2.5">Total due {year.deadline}</td><td className="text-right tabular-nums">{formatCurrency(r.dueJanuary)}</td></tr>
            </tbody>
          </table>

          {plan !== 'none' && r.studentLoan === 0 && Number.isFinite(year.loanThresholds[plan]) && <p className="text-xs text-muted-foreground">{parse(loanPaid) > 0 ? `Nothing is added for the student loan, because the ${formatCurrency(parse(loanPaid))} taken from your pay covers what is due. If your income for the whole year was under ${formatCurrency(year.loanThresholds[plan])}, you can ask the Student Loans Company for a refund.` : `Nothing is added for the student loan, because the income that counts is too low for a repayment. The threshold for ${year.label} is ${formatCurrency(year.loanThresholds[plan])}.`}</p>}
          {r.allowanceMoved > 0 && <p className="text-xs text-muted-foreground">{formatCurrency(r.allowanceMoved)} of your Personal Allowance is set against dividends, because that makes the whole bill smaller. It raises the income tax line a little and lowers the dividend tax by more.</p>}

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-muted/50 p-4 text-center">
              <p className="text-xs text-muted-foreground">{onlyProfit ? 'Take-home from profit' : r.dividends > 0 || r.childBenefitCharge > 0 ? 'All tax + Class 4' : 'Income tax + Class 4'}</p>
              <p className="text-lg font-bold">{formatCurrency(onlyProfit ? r.takeHome : r.totalTax)}</p>
              {onlyProfit && <p className="text-xs text-muted-foreground">{formatCurrency(r.takeHome / 12)}/month</p>}
            </div>
            <div className="rounded-xl bg-muted/50 p-4 text-center">
              <p className="text-xs text-muted-foreground">{r.studentLoan > 0 ? 'Tax rate, without the loan' : 'Effective rate'}</p>
              <p className="text-lg font-bold">{formatPercent(r.effectiveRate)}</p>
            </div>
          </div>

          {r.poa.required ? (
            <div className="rounded-xl border border-border p-4 text-sm space-y-1">
              <p className="font-medium">Payments on account for {year.nextLabel}: 2 × {formatCurrency(r.poa.each)} ({year.deadline} and {year.julyPayment})</p>
              <p className="text-muted-foreground">Each is half of this year&apos;s Self Assessment tax{r.studentLoan > 0 ? ', without the student loan' : ''}. They apply because it is {formatCurrency(POA_THRESHOLD)} or more and no more than {POA_DEDUCTED_SHARE * 100}% of your tax was collected at source. Expecting a smaller {year.nextLabel} bill? See the <a href="/calculator/payments-on-account-calculator/" className="text-primary underline">payments on account calculator</a>.</p>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              No payments on account: {r.poa.belowThreshold ? `Self Assessment tax under ${formatCurrency(POA_THRESHOLD)} does not need them` : `more than ${POA_DEDUCTED_SHARE * 100}% of your tax was collected at source`}{r.balancing > 0 ? `, so ${r.poaPaid > 0 ? 'what is left of the bill' : 'the whole bill'} is due by ${year.deadline}` : ''}.
            </p>
          )}

          {r.poaPaid === 0 && r.balancing > 0 && r.balancing < 3_000 && r.balancing <= r.taxDeducted && (
            <p className="text-sm">
              You pay tax through PAYE and the bill is under £3,000. HMRC normally collects a bill like this through your tax code if your online return is in by 30 December {year.paperDeadline.slice(-4)}. Then nothing is due in January and there are no payments on account. If you would rather pay it directly, say so on the return. File after that date and the whole amount is due by {year.deadline}.
            </p>
          )}

          <p className="text-sm text-muted-foreground">
            Miss {year.deadline} and HMRC charges £100 straight away, then interest on unpaid tax and a 5% penalty after 30 days. The <a href="/calculator/self-assessment-penalty-calculator/" className="text-primary underline">late penalty calculator</a> works out the cost for your dates.
            {yearId === '2026-27' && ' If you have used Making Tax Digital for Income Tax since 6 April 2026, the 2026/27 return falls under its points-based penalties instead: a point for a late return (£200 once you reach 4 points) and late payment penalties of 3% of the unpaid tax at day 15 and again at day 30, then 10% a year, although in your first year nothing is charged if you pay within 30 days.'}
          </p>

          {r.class2Voluntary && !pensionAge && (
            <p className="text-xs text-muted-foreground">Profit under the {year.label} Small Profits Threshold of {formatCurrency(year.smallProfitsThreshold)}: no Class 2 is due, but you can pay it voluntarily at {formatCurrency(year.class2Weekly)} a week to protect your State Pension record.</p>
          )}
          {r.otherIncome > 0 && r.class4 > 0 && (
            <p className="text-xs text-muted-foreground">If you also paid Class 1 NI on a salary, an annual maximum (regulation 100 of the Social Security (Contributions) Regulations 2001) can reduce Class 4, in some cases to 2% on all profit above £12,570. The full Class 4 shown here is due in the first instance, and HMRC refunds any excess afterwards.</p>
          )}
          <p className="text-xs text-muted-foreground">Covers self-employed profit, a salary or pension, rental profit, dividends, one student loan plan and the High Income Child Benefit Charge. Savings interest, capital gains, Marriage Allowance, the Winter Fuel Payment charge, the 20% relief for residential mortgage interest, and pension or Gift Aid relief are not included, so a return with those will differ. Pension payments and Gift Aid also lower the income used for the Child Benefit charge.</p>
        </div>
      )}
    </div>
  )
}
