import { useMemo } from 'react'
import { formatCurrency } from '@/utils'
import ShareRow, { useUrlParam } from '@/components/ShareRow'
import {
  PENALTY_RETURN_YEARS,
  estimatePenalties,
  fmtDate,
  addDays,
  daysBetween,
  isValidIso,
  CURRENT_LATE_INTEREST,
  LATE_FILING_INITIAL,
  LATE_FILING_DAILY,
  LATE_FILING_DAILY_MAX,
  TAX_GEARED_MIN,
} from '@/data/self-assessment'

const inputCls = 'w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring'
const selectCls = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'

const SCENARIOS: { label: string; days: number }[] = [
  { label: 'On time', days: 0 },
  { label: '2 weeks late', days: 14 },
  { label: '6 weeks late', days: 42 },
  { label: '4 months late', days: 120 },
  { label: '7 months late', days: 212 },
  { label: '13 months late', days: 396 },
]

const num = (s: string) => {
  const n = parseFloat(String(s).replace(/[,£\s]/g, ''))
  return Number.isFinite(n) ? n : 0
}

export default function SelfAssessmentPenaltyCalculator() {
  const [yearId, setYearId] = useUrlParam('year', '2025-26')
  const [route, setRoute] = useUrlParam('return', 'online')
  const [taxStr, setTaxStr] = useUrlParam('tax', '2,400')
  const [poaStr, setPoaStr] = useUrlParam('poa', '0')
  const [filed, setFiled] = useUrlParam('filed', '2027-03-15')
  const [paid, setPaid] = useUrlParam('paid', '2027-03-15')
  const [later, setLater] = useUrlParam('due', '')
  const [laterPay, setLaterPay] = useUrlParam('paydue', '')

  const year = PENALTY_RETURN_YEARS.find((y) => y.id === yearId) ?? PENALTY_RETURN_YEARS[0]
  const paper = route === 'paper'
  const tax = Math.max(0, num(taxStr))
  const poaPaid = Math.max(0, num(poaStr))
  const datesOk = isValidIso(filed) && isValidIso(paid)
  // ISO dates compare as text
  const usualDeadline = paper ? year.paperDeadline : year.onlineDeadline

  const r = useMemo(
    () => (datesOk ? estimatePenalties({ yearId: year.id, paper, filedIso: filed, paidIso: paid, taxDue: tax, poaPaid, laterDeadline: later, laterPayment: laterPay === '1' }) : null),
    [year.id, paper, filed, paid, tax, poaPaid, datesOk, later, laterPay],
  )

  // Keep the same lateness when the tax year changes
  const changeYear = (id: string) => {
    const next = PENALTY_RETURN_YEARS.find((y) => y.id === id)
    if (!next) return
    if (isValidIso(filed)) setFiled(addDays(next.onlineDeadline, daysBetween(year.onlineDeadline, filed)))
    if (isValidIso(paid)) setPaid(addDays(next.onlineDeadline, daysBetween(year.onlineDeadline, paid)))
    setLater('')
    setLaterPay('')
    setYearId(id)
  }
  const scenario = (days: number) => {
    const d = addDays(year.onlineDeadline, days)
    setFiled(d)
    setPaid(d)
  }

  const fm = r?.filingMilestones
  const pm = r?.paymentMilestones
  const timeline = r && fm && pm
    ? [
        ...(r.filingDeadline !== r.paymentDue
          ? [
              { date: r.filingDeadline, what: `Deadline for the ${paper ? 'paper' : 'online'} return`, amount: null as number | null, hit: false },
              { date: r.paymentDue, what: 'Tax due; interest runs from here on anything unpaid', amount: null as number | null, hit: false },
            ]
          : [{ date: r.paymentDue, what: 'Deadline for the return and the tax; interest runs from here on anything unpaid', amount: null as number | null, hit: false }]),
        { date: fm.initial, what: `£${LATE_FILING_INITIAL} late filing penalty`, amount: r.initial, hit: r.initial > 0 },
        { date: pm.first, what: '5% of the tax still unpaid (30 days late)', amount: r.pay1, hit: r.pay1 > 0 },
        { date: fm.dailyFrom, what: `£${LATE_FILING_DAILY} a day for up to 90 days, to ${fmtDate(fm.dailyLast)} (£${LATE_FILING_DAILY_MAX} maximum)`, amount: r.daily, hit: r.daily > 0 },
        { date: fm.sixMonths, what: `5% of the tax due or £${TAX_GEARED_MIN}, whichever is more (return 6 months late)`, amount: r.sixMonths, hit: r.sixMonths > 0 },
        { date: pm.second, what: 'A further 5% of the tax still unpaid (6 months late)', amount: r.pay2, hit: r.pay2 > 0 },
        { date: fm.twelveMonths, what: `Another 5% or £${TAX_GEARED_MIN} (return 12 months late)`, amount: r.twelveMonths, hit: r.twelveMonths > 0 },
        { date: pm.third, what: 'A further 5% of the tax still unpaid (12 months late)', amount: r.pay3, hit: r.pay3 > 0 },
      ].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    : []

  const tips: string[] = []
  if (r && pm && fm) {
    if (paper && year.id === '2025-26' && r.initial > 0 && r.filingDeadline < year.onlineDeadline) tips.push(`The paper deadline only matters if you send a paper return. If you have not posted it, an online return sent by ${fmtDate(year.onlineDeadline)} has no late filing penalty at all. Once a late paper return has reached HMRC, sending another one online does not remove the £${LATE_FILING_INITIAL}.`)
    if (later > usualDeadline && r.paymentDue === year.onlineDeadline && r.balancing > 0 && r.paymentDaysLate > 0) tips.push(`If you registered after 5 October ${year.paperDeadline.slice(0, 4)}, HMRC can also charge a failure to notify penalty of up to 30% of the tax still unpaid after ${fmtDate(year.onlineDeadline)}, more if the failure was deliberate. It can be nil if you told HMRC before it contacted you and within 12 months. It is not in the total above.`)
    if (r.pay1 > 0) tips.push(`Paying by ${fmtDate(addDays(pm.first, -1))} would have avoided the first 5% late payment penalty (${formatCurrency(r.pay1)}). Agreeing a payment plan with HMRC before a penalty date stops that penalty too, though interest still runs.`)
    else if (r.balancing > 0 && r.paymentDaysLate > 0) tips.push(`Paid before ${fmtDate(pm.first)}, so no late payment penalty, only ${formatCurrency(r.interest.total)} of interest.`)
    if (r.poaPaid > 0 && (r.sixMonths > 0 || r.twelveMonths > 0)) tips.push(`The 5% filing penalties at 6 and 12 months are worked out on the year's tax of ${formatCurrency(r.tax)}, not on the ${formatCurrency(r.balancing)} left after payments on account, because HMRC does not reduce them for amounts already paid.`)
    if (r.daily > 0 && r.dailyDays < 90) tips.push(`Daily penalties are still running: each extra day before sending the return adds £${LATE_FILING_DAILY}, up to ${fmtDate(fm.dailyLast)}.`)
    if (r.initial > 0 && r.daily === 0 && r.filingDaysLate > 0) tips.push(`Sending the return before ${fmtDate(fm.dailyFrom)} keeps the late filing penalty at £${LATE_FILING_INITIAL}.`)
    if (r.twelveMonths > 0) tips.push('At 12 months HMRC can charge 70% of the tax, or 100% if the information was deliberately withheld and concealed, instead of 5%. This estimate assumes neither.')
    if (r.initial > 0 && tax === 0) tips.push(`The £${LATE_FILING_INITIAL} applies even when no tax is owed. If you did not need to file, ask HMRC to withdraw the notice to file: if it agrees, the late filing penalties are cancelled.`)
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="sap-year" className="block text-sm font-medium mb-2">Tax return for</label>
          <select id="sap-year" value={year.id} onChange={(e) => changeYear(e.target.value)} className={selectCls} aria-label="Tax return year">
            {PENALTY_RETURN_YEARS.map((y) => (
              <option key={y.id} value={y.id}>{y.label} (due {fmtDate(y.onlineDeadline)})</option>
            ))}
          </select>
        </div>
        <div>
          <span className="block text-sm font-medium mb-2">How the return is sent</span>
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="How the return is sent">
            {(['online', 'paper'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setRoute(k)}
                aria-pressed={route === k}
                className={`px-3 py-3 rounded-xl text-sm font-medium border ${route === k ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}
              >
                {k === 'online' ? `Online (${fmtDate(year.onlineDeadline)})` : `Paper (${fmtDate(year.paperDeadline)})`}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label htmlFor="sap-tax" className="block text-sm font-medium mb-2">Tax for the year</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">£</span>
            <input id="sap-tax" type="text" inputMode="decimal" value={taxStr} onChange={(e) => setTaxStr(e.target.value)} placeholder="2,400" className={`${inputCls} pl-8`} aria-label="Tax for the year" />
          </div>
          <p className="text-xs text-muted-foreground mt-1">Income tax, Class 4 NI and Capital Gains Tax on the return, less tax already deducted through PAYE. Enter 0 if you owe nothing.</p>
        </div>
        <div>
          <label htmlFor="sap-poa" className="block text-sm font-medium mb-2">Payments on account already made</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">£</span>
            <input id="sap-poa" type="text" inputMode="decimal" value={poaStr} onChange={(e) => setPoaStr(e.target.value)} placeholder="0" className={`${inputCls} pl-8`} aria-label="Payments on account already made" />
          </div>
          <p className="text-xs text-muted-foreground mt-1">Your January and July payments towards {year.label}; 0 for a first return. They reduce the balancing payment due on {fmtDate(r ? r.paymentDue : year.onlineDeadline)}, not the 6- and 12-month filing penalties.</p>
        </div>
        <div>
          <label htmlFor="sap-filed" className="block text-sm font-medium mb-2">Return sent on</label>
          <input id="sap-filed" type="date" value={filed} onChange={(e) => setFiled(e.target.value)} className={selectCls} aria-label="Date the return was sent" />
        </div>
        <div>
          <label htmlFor="sap-paid" className="block text-sm font-medium mb-2">Tax paid in full on</label>
          <input id="sap-paid" type="date" value={paid} onChange={(e) => setPaid(e.target.value)} className={selectCls} aria-label="Date the tax was paid in full" />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="sap-later" className="block text-sm font-medium mb-2">Later deadline in HMRC&apos;s letter (optional)</label>
          <input id="sap-later" type="date" value={later} onChange={(e) => setLater(e.target.value)} className={selectCls} aria-label="Later deadline in HMRC's letter" />
          <p className="text-xs text-muted-foreground mt-1">If you registered after 5 October {year.paperDeadline.slice(0, 4)}, HMRC&apos;s letter or email gives you 3 months from its date to send the return. Enter that deadline, not the date of the letter. The tax is still due on {fmtDate(year.onlineDeadline)}. Leave blank if you have no such letter.</p>
          {isValidIso(later) && later > '2000' && later <= usualDeadline && (
            <p className="text-sm text-destructive mt-2">{fmtDate(later)} is not after the usual deadline of {fmtDate(usualDeadline)}, so it changes nothing here. If it is the date of the letter, enter the date 3 months after it.</p>
          )}
          {later > year.onlineDeadline && (
            <label className="flex items-start gap-3 mt-2 cursor-pointer">
              <input type="checkbox" checked={laterPay === '1'} onChange={(e) => setLaterPay(e.target.checked ? '1' : '')} className="h-5 w-5 rounded border-border shrink-0" />
              <span className="text-sm">I registered by 5 October {year.paperDeadline.slice(0, 4)}, but HMRC only asked for the return after 31 October (the tax is then due on this later date too)</span>
            </label>
          )}
        </div>
      </div>

      <div>
        <p className="text-xs text-muted-foreground mb-2">Or try a scenario (return and payment both this late, counted from {fmtDate(year.onlineDeadline)}):</p>
        <div className="flex flex-wrap gap-2">
          {SCENARIOS.map((s) => (
            <button key={s.label} type="button" onClick={() => scenario(s.days)} className="px-3 py-1.5 rounded-lg bg-muted text-sm font-medium hover:bg-accent transition-colors">{s.label}</button>
          ))}
        </div>
      </div>

      {!r && <p className="text-sm text-destructive">Enter both dates to see the penalties.</p>}

      {r && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Penalties and interest</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(r.extra)}</p>
            {taxStr.trim() === '' && <p className="text-sm font-medium mt-1" role="status">The tax box is blank and counts as £0. Enter the tax for the year to add the 5% penalties and the interest.</p>}
            <p className="text-sm text-muted-foreground mt-1">
              Total to pay HMRC: {formatCurrency(r.totalToPay)} ({formatCurrency(r.balancing)} {r.poaPaid > 0 ? 'balancing payment' : 'tax'} + {formatCurrency(r.extra)})
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-muted/50 p-3 text-center">
              <p className="text-xs text-muted-foreground">Late filing</p>
              <p className="text-lg font-bold">{formatCurrency(r.filingTotal)}</p>
            </div>
            <div className="rounded-xl bg-muted/50 p-3 text-center">
              <p className="text-xs text-muted-foreground">Late payment</p>
              <p className="text-lg font-bold">{formatCurrency(r.paymentTotal)}</p>
            </div>
            <div className="rounded-xl bg-muted/50 p-3 text-center">
              <p className="text-xs text-muted-foreground">Interest</p>
              <p className="text-lg font-bold">{formatCurrency(r.interest.total)}</p>
            </div>
          </div>

          <p className="text-sm text-muted-foreground">
            Return {r.filingDaysLate > 0 ? `${r.filingDaysLate} ${r.filingDaysLate === 1 ? 'day' : 'days'} late` : 'on time'}; tax {r.paymentDaysLate > 0 ? `paid ${r.paymentDaysLate} ${r.paymentDaysLate === 1 ? 'day' : 'days'} late` : 'paid on time'}.
          </p>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-2 pr-2 font-medium text-muted-foreground max-sm:min-w-[5.25rem]">Date</th>
                  <th className="text-left py-2 pr-2 font-medium text-muted-foreground max-sm:w-full">What happens</th>
                  <th className="text-right py-2 font-medium text-muted-foreground">You</th>
                </tr>
              </thead>
              <tbody>
                {timeline.map((t) => (
                  <tr key={t.date + t.what} className={`border-b border-border/50 ${t.hit ? 'text-destructive' : ''}`}>
                    <td className="py-2 pr-2 sm:whitespace-nowrap tabular-nums">{fmtDate(t.date)}</td>
                    <td className="py-2 pr-2">{t.what}</td>
                    <td className="py-2 text-right tabular-nums whitespace-nowrap">{t.amount === null ? '' : t.hit ? formatCurrency(t.amount) : '–'}</td>
                  </tr>
                ))}
                <tr className={`border-b border-border/50 ${r.interest.total > 0 ? 'text-destructive' : ''}`}>
                  <td className="py-2 pr-2 sm:whitespace-nowrap">To {fmtDate(paid)}</td>
                  <td className="py-2 pr-2">Late payment interest, {r.interest.days} {r.interest.days === 1 ? 'day' : 'days'}{r.interest.segments.length > 0 ? ` at ${r.interest.segments.map((s) => `${s.rate.toFixed(2)}%`).join(', then ')}` : ''}</td>
                  <td className="py-2 text-right tabular-nums">{r.interest.total > 0 ? formatCurrency(r.interest.total) : '–'}</td>
                </tr>
                <tr className="font-semibold">
                  <td className="py-2 pr-2" colSpan={2}>Penalties and interest</td>
                  <td className="py-2 text-right tabular-nums">{formatCurrency(r.extra)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {tips.length > 0 && (
            <div className="rounded-xl border border-border p-4 text-sm space-y-2">
              {tips.map((t) => <p key={t}>{t}</p>)}
            </div>
          )}

          <p className="text-xs text-muted-foreground">
            Interest is HMRC late payment interest, Bank Rate plus 4%: {CURRENT_LATE_INTEREST.rate.toFixed(2)}% from {fmtDate(CURRENT_LATE_INTEREST.from)}, worked out day by day on the unpaid tax. Future dates assume that rate continues. It also runs on unpaid payments on account, which carry no late payment penalty, and on penalties not paid within 30 days. For the {year.label} return these are the penalties that apply even if you joined Making Tax Digital on 6 April 2026; HMRC's points-based penalties start with the 2026/27 return. A reasonable excuse can cancel a penalty on appeal.
          </p>

          <ShareRow params={{ year: year.id, return: route, tax: String(tax), poa: String(poaPaid), filed, paid, due: later, paydue: later ? laterPay : '' }} />
        </div>
      )}
    </div>
  )
}
