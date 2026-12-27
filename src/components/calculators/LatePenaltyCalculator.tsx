import { useState, useMemo, useEffect } from 'react'
import { formatCurrency } from '@/utils'
import {
  addDays,
  daysBetween,
  fixedCompensation,
  fmtDate,
  isValidIso,
  lateInterest,
  statutoryReference,
  CURRENT_LATE_INTEREST,
  HMRC_LATE_INTEREST,
  STATUTORY_LAST_START,
  STATUTORY_REFERENCE_RATES,
  STATUTORY_UPLIFT,
} from '@/data/self-assessment'

// Interest on a late payment, by who owes it: a business (Late Payment of Commercial Debts (Interest)
// Act 1998), anyone taken to court (8%), a debt with its own contract rate, or HMRC.
// The statutory reference rates and HMRC's rates live in src/data/self-assessment.ts.
type DebtKind = 'business' | 'court' | 'contract' | 'hmrc'

const KINDS: { id: DebtKind; label: string }[] = [
  { id: 'business', label: 'Unpaid business invoice' },
  { id: 'court', label: 'Court claim (8%)' },
  { id: 'contract', label: 'Contract sets its own rate' },
  { id: 'hmrc', label: 'Tax owed to HMRC' },
]
const COURT_RATE = 8 // gov.uk/make-court-claim-for-money/interest: "The rate is usually 8%"

const DEFAULT_DAYS = 45
// Deterministic defaults for the SSR prerender; after mount the client moves both dates to end
// today, so there is no hydration mismatch (React #418).
const DEFAULT_PAID = '2026-12-25'

function calculate(kind: DebtKind, amount: number, dueIso: string, paidIso: string, contractRate: number) {
  const days = daysBetween(dueIso, paidIso)
  const startIso = addDays(dueIso, 1) // interest runs from the day after payment was due
  const simple = (rate: number) => (amount * rate) / 100 / 365

  if (kind === 'hmrc') {
    const r = lateInterest(amount, dueIso, paidIso)
    const lastRate = r.segments.length ? r.segments[r.segments.length - 1].rate : CURRENT_LATE_INTEREST.rate
    return { days, startIso, rate: lastRate, daily: simple(lastRate), interest: r.total, compensation: 0, total: amount + r.total, extra: r.total, segments: r.segments, reference: null }
  }
  const reference = kind === 'business' ? statutoryReference(startIso) : null
  const rate = reference ? reference.bankRate + STATUTORY_UPLIFT : kind === 'court' ? COURT_RATE : contractRate
  const daily = simple(rate)
  const interest = daily * days
  const compensation = kind === 'business' ? fixedCompensation(amount) : 0
  return { days, startIso, rate, daily, interest, compensation, total: amount + interest + compensation, extra: interest + compensation, segments: [], reference }
}

const inputCls = 'w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring'
const num = (s: string) => Math.max(0, parseFloat(s.replace(/[£%,\s]/g, '')) || 0)

export default function LatePenaltyCalculator() {
  const [kind, setKind] = useState<DebtKind>('business')
  const [amount, setAmount] = useState('5500')
  const [paid, setPaid] = useState(DEFAULT_PAID)
  const [due, setDue] = useState(addDays(DEFAULT_PAID, -DEFAULT_DAYS))
  const [contractRate, setContractRate] = useState('')
  useEffect(() => {
    const now = new Date()
    const today = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())).toISOString().slice(0, 10)
    setPaid(today)
    setDue(addDays(today, -DEFAULT_DAYS))
  }, [])

  const a = num(amount)
  const c = num(contractRate)
  const datesOk = isValidIso(due) && isValidIso(paid)
  const days = datesOk ? daysBetween(due, paid) : 0
  const earliest = kind === 'hmrc' ? HMRC_LATE_INTEREST[0].from : STATUTORY_REFERENCE_RATES[STATUTORY_REFERENCE_RATES.length - 1].from
  const tooOld = datesOk && (kind === 'business' || kind === 'hmrc') && daysBetween(due, earliest) > 0
  const problem = !datesOk
    ? 'Enter both dates.'
    : days <= 0
      ? 'Nothing is overdue on these dates: the second date must be after the date payment was due.'
      : tooOld
        ? `This covers ${kind === 'hmrc' ? 'tax' : 'payments'} due from ${fmtDate(earliest)} onwards.${kind === 'business' ? ' Court claims for an ordinary contract debt are usually out of time after six years (five in Scotland).' : ''}`
        : a <= 0
          ? 'Enter the amount owed.'
          : kind === 'contract' && c <= 0
            ? 'Enter the yearly interest rate from the contract.'
            : ''
  const r = useMemo(() => (problem ? null : calculate(kind, a, due, paid, c)), [problem, kind, a, due, paid, c])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2"><label htmlFor="lp-kind" className="block text-sm font-medium mb-2">What is owed</label><select id="lp-kind" value={kind} onChange={(e) => setKind(e.target.value as DebtKind)} className={inputCls} aria-label="What is owed">{KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</select></div>
        <div className={kind === 'contract' ? '' : 'sm:col-span-2'}><label htmlFor="lp-amount" className="block text-sm font-medium mb-2">Amount owed</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input id="lp-amount" type="text" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="5,000" className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Amount owed" /></div></div>
        {kind === 'contract' && <div><label htmlFor="lp-rate" className="block text-sm font-medium mb-2">Contract rate (% a year)</label><input id="lp-rate" type="text" inputMode="decimal" value={contractRate} onChange={(e) => setContractRate(e.target.value)} className={inputCls} aria-label="Contract rate (% a year)" /></div>}
        <div><label htmlFor="lp-due" className="block text-sm font-medium mb-2">Payment was due on</label><input id="lp-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} className={inputCls} aria-label="Payment was due on" /></div>
        <div><label htmlFor="lp-paid" className="block text-sm font-medium mb-2">Paid on, or work out to</label><input id="lp-paid" type="date" value={paid} onChange={(e) => setPaid(e.target.value)} className={inputCls} aria-label="Paid on, or work out to" /></div>
        {kind === 'business' && <p className="sm:col-span-2 text-xs text-muted-foreground">Enter one invoice at a time, at its total including VAT: the fixed compensation is due on each. No payment date agreed? Use the date 30 days after your customer got the invoice or you delivered, whichever was later.</p>}
      </div>

      {problem && <p className="text-sm text-muted-foreground" role="status">{problem}</p>}

      {r && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">{kind === 'business' ? 'Interest and compensation you can claim' : kind === 'hmrc' ? 'Interest HMRC charges' : 'Interest'}</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(r.extra)}</p>
            <p className="text-sm text-muted-foreground mt-1">{r.days} {r.days === 1 ? 'day' : 'days'} late, {formatCurrency(r.total)} in all</p>
          </div>
          <table className="w-full text-sm">
            <tbody>
              <tr className="border-b border-border/50"><td className="py-2.5">Interest starts</td><td className="text-right tabular-nums font-medium">{fmtDate(r.startIso)}</td></tr>
              {r.segments.length > 1
                ? r.segments.map((s) => <tr key={s.from} className="border-b border-border/50"><td className="py-2.5">{s.days} {s.days === 1 ? 'day' : 'days'} at {s.rate.toFixed(2)}%</td><td className="text-right tabular-nums font-medium">{formatCurrency(s.interest)}</td></tr>)
                : <tr className="border-b border-border/50"><td className="py-2.5">Rate</td><td className="text-right tabular-nums font-medium">{r.rate}% a year</td></tr>}
              <tr className="border-b border-border/50"><td className="py-2.5">Daily interest{r.segments.length > 1 ? ' at the latest rate' : ''}</td><td className="text-right tabular-nums font-medium">£{r.daily.toFixed(3)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2.5">Interest for {r.days} {r.days === 1 ? 'day' : 'days'}</td><td className="text-right tabular-nums font-medium">{formatCurrency(r.interest)}</td></tr>
              {kind === 'business' && <tr className="border-b border-border/50"><td className="py-2.5">Fixed compensation</td><td className="text-right tabular-nums font-medium">{formatCurrency(r.compensation)}</td></tr>}
              <tr className="font-semibold"><td className="py-2.5">Debt plus {kind === 'business' ? 'interest and compensation' : 'interest'}</td><td className="text-right tabular-nums text-primary">{formatCurrency(r.total)}</td></tr>
            </tbody>
          </table>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-2">
            {kind === 'business' && r.reference && <>
              <p>Interest that starts on {fmtDate(r.startIso)} runs at {r.rate}%: the Bank Rate of {r.reference.bankRate}% on {fmtDate(r.reference.refDate)} plus {STATUTORY_UPLIFT}%. The rate is fixed by that date for the life of the debt, so later changes in Bank Rate do not alter it. This right covers business and public sector customers across the UK, not private individuals.</p>
              {daysBetween(STATUTORY_LAST_START, r.startIso) > 0 && <p>The rate for interest starting after {fmtDate(STATUTORY_LAST_START)} is set by the Bank Rate on that day, which is not known yet. The latest known rate is used here.</p>}
            </>}
            {kind === 'court' && <p>If a contract does not set a rate, gov.uk says court claims for money usually use 8% a year. You have to ask for the interest in the claim, and the court decides whether to award it. In Northern Ireland the rate is also 8% unless the court orders otherwise. In Scotland interest included in a decree is 8% a year unless the decree says otherwise. A business claiming from another business should use the first option instead.</p>}
            {kind === 'contract' && <p>Simple interest at the rate in your contract, credit terms or loan agreement. Statutory interest cannot be added on top. If the agreement compounds interest, as credit cards do, the real figure will be higher.</p>}
            {kind === 'hmrc' && <p>HMRC charges the same late payment rate, now {CURRENT_LATE_INTEREST.rate.toFixed(2)}%, on Income Tax, National Insurance, VAT, Capital Gains Tax and, after the normal due date, Corporation Tax. The rate moves with Bank Rate. Penalties are separate: the <a href="/calculator/self-assessment-penalty-calculator/" className="text-primary underline">Self Assessment late penalty calculator</a> adds those for a late tax return or tax bill.</p>}
          </div>
        </div>
      )}
    </div>
  )
}
