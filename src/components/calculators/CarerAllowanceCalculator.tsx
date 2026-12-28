import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import { incomeTax, employeeNI } from '@/data/uk-paye'

// Carer's Allowance 2026/27 (from 6 April 2026)
const CA_WEEKLY = 86.45 // was £83.30 in 2025/26, uprated 3.8% CPI
const EARNINGS_LIMIT = 204 // weekly net earnings limit 2026/27 (was £196 in 2025/26)
const SCOTTISH_SUPPLEMENT = 11.70 // Scottish Carer Supplement, paid on top of Carer Support Payment
const SCOTTISH_ADDITIONAL_PERSON = 10.40 // Carer Additional Person Payment

// gov.uk/carers-allowance/eligibility
const BENEFITS: { label: string; qualifies: boolean; note?: string }[] = [
  { label: 'PIP daily living, either rate', qualifies: true },
  { label: 'DLA care, middle or highest rate', qualifies: true },
  { label: 'Attendance Allowance', qualifies: true },
  { label: 'Armed Forces Independence Payment', qualifies: true },
  { label: 'Constant Attendance Allowance', qualifies: true, note: 'It counts only at or above the normal maximum rate with an Industrial Injuries award, or at the basic full day rate with a War Disablement Pension.' },
  { label: 'Pension Age Disability Payment', qualifies: true },
  { label: 'Adult Disability Payment, daily living', qualifies: true },
  { label: 'Child Disability Payment, mid/high care', qualifies: true },
  { label: 'Scottish Adult DLA, mid/high care', qualifies: true },
  { label: 'DLA low care or mobility only', qualifies: false },
  { label: 'PIP mobility component only', qualifies: false },
  { label: 'None of these', qualifies: false },
]

const num = (v: string) => Math.max(0, parseFloat(v.replace(/[£,\s]/g, '')) || 0)

function calculate(hoursPerWeek: number, weeklyEarnings: number, benefitIndex: number, studying: boolean, statePension: number, inScotland: boolean) {
  const personCaredFor = BENEFITS[benefitIndex].qualifies
  // Scotland has its own study rules for Carer Support Payment, so the 21-hour test here is for England and Wales
  const studyBar = studying && !inScotland
  const qualifies = hoursPerWeek >= 35 && personCaredFor && !studyBar && weeklyEarnings <= EARNINGS_LIMIT

  // Overlapping benefits: a State Pension of the same amount or more leaves no cash payment
  const weeklyAward = Math.max(0, CA_WEEKLY - statePension)
  // Scottish Carer Supplement comes only with an award above £0 (mygov.scot/carer-support-payment/overlapping-benefits)
  const supplement = inScotland && weeklyAward > 0 ? SCOTTISH_SUPPLEMENT : 0
  const weeklyCA = weeklyAward + supplement
  const annualCA = weeklyCA * 52
  const monthlyCA = annualCA / 12

  let reason = ''
  if (!personCaredFor) reason = 'The person you care for must receive a qualifying disability benefit at the right rate. DLA at the lowest care rate or mobility only, or PIP mobility only, does not count'
  else if (hoursPerWeek < 35) reason = 'You must care for at least 35 hours per week'
  else if (studyBar) reason = 'You cannot get Carer\'s Allowance in full-time education, or if you study for 21 hours a week or more'
  else if (weeklyEarnings > EARNINGS_LIMIT) reason = `Your net earnings of ${formatCurrency(weeklyEarnings)} a week are over the £${EARNINGS_LIMIT} limit. If your pay varies, enter your average: it can be averaged over your pattern of work, or over 5 weeks or another period.`

  return { qualifies, weeklyAward, supplement, weeklyCA, annualCA, monthlyCA, reason }
}

// Net earnings for the £204 test (gov.uk/carers-allowance/eligibility): pay less tax, NI, half of pension
// contributions and work costs, then less paid care up to half of what is left. Tax is worked out on pay after
// the pension contribution, so the figure errs on the high side.
export function netEarnings(gross: number, pension: number, costs: number, care: number, inScotland: boolean) {
  const paidIn = Math.min(pension, gross)
  const tax = incomeTax((gross - paidIn) * 52, inScotland ? 'scotland' : 'ruk') / 52
  const beforeCare = Math.max(0, gross - tax - employeeNI(gross, 'weekly') - paidIn / 2 - costs)
  return beforeCare - Math.min(care, beforeCare / 2)
}

const helperInput = 'w-full rounded-xl border border-input bg-background px-4 py-2.5 font-medium focus:outline-none focus:ring-2 focus:ring-ring'

// SI 1996/2745 reg 8(1): a calendar month is x 12 / 52, any other period is x 7 / its days
type PayPeriod = 'week' | 'fortnight' | 'fourWeeks' | 'month'
const PERIOD_TO_WEEK: Record<PayPeriod, number> = { week: 1, fortnight: 1 / 2, fourWeeks: 1 / 4, month: 12 / 52 }

function NetEarningsHelper({ scotland, onUse }: { scotland: boolean; onUse: (weekly: number) => void }) {
  const [period, setPeriod] = useState<PayPeriod>('week')
  const [gross, setGross] = useState('')
  const [pension, setPension] = useState('')
  const [costs, setCosts] = useState('')
  const [care, setCare] = useState('')
  const k = PERIOD_TO_WEEK[period]
  const net = netEarnings(num(gross) * k, num(pension) * k, num(costs) * k, num(care) * k, scotland)
  const fields: [string, string, (v: string) => void][] = [
    ['Pay before tax (£)', gross, setGross],
    ['Your pension payments (£)', pension, setPension],
    ['Work costs you pay (£)', costs, setCosts],
    ['Paid care while you work (£)', care, setCare],
  ]
  return (
    <details className="rounded-xl border border-border p-4">
      <summary className="cursor-pointer text-sm font-medium">Work out net earnings from your pay before tax</summary>
      <div className="mt-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2"><label className="block text-sm mb-1">These figures are for a</label><select value={period} onChange={(e) => setPeriod(e.target.value as PayPeriod)} className={helperInput} aria-label="These figures are for a"><option value="week">Week</option><option value="fortnight">2 weeks</option><option value="fourWeeks">4 weeks</option><option value="month">Calendar month</option></select></div>
          {fields.map(([label, value, set]) => (
            <div key={label}><label className="block text-sm mb-1">{label}</label><input type="text" inputMode="decimal" value={value} onChange={(e) => set(e.target.value)} className={helperInput} aria-label={label} /></div>
          ))}
        </div>
        {num(gross) > 0 && (
          <div className="rounded-xl bg-muted/50 p-3 text-sm">
            <p>Net earnings for this test: <span className="font-semibold">{formatCurrency(net)} a week</span>, {net <= EARNINGS_LIMIT ? 'within' : 'over'} the £{EARNINGS_LIMIT} limit</p>
            <button type="button" onClick={() => onUse(net)} className="mt-2 rounded-xl border border-border bg-muted px-4 py-2 text-sm font-medium">Use this figure</button>
          </div>
        )}
        <p className="text-xs text-muted-foreground">Half of your pension payments counts, and paid care up to half of what is left. The paid carer cannot be a partner, parent, child, brother or sister of you or of the person you care for. Leave out childcare that Universal Credit pays back. If you are self-employed, use your profit after tax and National Insurance instead of this helper.</p>
      </div>
    </details>
  )
}

export default function CarerAllowanceCalculator() {
  const [hours, setHours] = useState('40')
  const [earnings, setEarnings] = useState('120')
  const [benefit, setBenefit] = useState(0)
  const [studying, setStudying] = useState(false)
  const [pension, setPension] = useState('0')
  const [scotland, setScotland] = useState(false)

  const h = hours.trim() === '' ? 35 : Math.min(168, Math.max(0, parseInt(hours) || 0)) // a week has 168 hours; an empty box is asked for below
  const e = num(earnings)
  const p = num(pension)
  const result = useMemo(() => calculate(h, e, benefit, studying, p, scotland), [h, e, benefit, studying, p, scotland])
  const needHours = hours.trim() === ''
  const needEarnings = !/\d/.test(earnings)
  // Ask only when the empty box decides the answer: other bars already give a firm no
  const ask = (needHours || needEarnings) && calculate(needHours ? 35 : h, e, benefit, studying, p, scotland).qualifies
  const benefitName = scotland ? 'Carer Support Payment' : "Carer's Allowance"

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Hours Caring per Week</label><input type="number" min="0" max="168" value={hours} onChange={(e) => setHours(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Hours Caring per Week" /></div>
        <div><label className="block text-sm font-medium mb-2">Your Net Weekly Earnings</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="decimal" value={earnings} onChange={(e) => setEarnings(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Your Net Weekly Earnings" /></div><p className="text-xs text-muted-foreground mt-1">Limit: £{EARNINGS_LIMIT}/week after deductions. Use your average if your pay varies</p></div>
        <div><label className="block text-sm font-medium mb-2">State Pension or Similar</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="decimal" value={pension} onChange={(e) => setPension(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Weekly State Pension or similar benefit" /></div><p className="text-xs text-muted-foreground mt-1">A week. Also New Style ESA or JSA, Maternity Allowance or Widowed Parent&apos;s Allowance. Enter 0 if none</p></div>
      </div>
      <NetEarningsHelper scotland={scotland} onUse={(v) => setEarnings(v.toFixed(2))} />
      <div><label className="block text-sm font-medium mb-2">What does the person you care for get?</label><select value={benefit} onChange={(e) => setBenefit(parseInt(e.target.value))} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="What does the person you care for get?">{BENEFITS.map((b, idx) => <option key={b.label} value={idx}>{b.label}</option>)}</select></div>
      {BENEFITS[benefit].note && <p className="text-xs text-muted-foreground">{BENEFITS[benefit].note}</p>}
      <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={studying} onChange={(e) => setStudying(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">I am in full-time education, or study 21 hours a week or more</span></label>
      <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={scotland} onChange={(e) => setScotland(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">I live in Scotland</span></label>

      <div className={`rounded-2xl p-6 text-center ${ask ? 'bg-muted/50' : result.qualifies ? 'bg-green-100 dark:bg-green-950' : 'bg-destructive/10'}`}>
        {ask ? (
          <p className="text-sm text-muted-foreground">Enter your {needHours ? 'hours of caring a week' : ''}{needHours && needEarnings ? ' and ' : ''}{needEarnings ? 'net weekly earnings' : ''} to see if you qualify.{needEarnings ? ' Type 0 if you do not earn.' : ''}</p>
        ) : result.qualifies ? (
          result.weeklyCA > 0 ? (
            <>
              <p className="text-sm text-muted-foreground">You may qualify for {benefitName}</p>
              <p className="text-3xl font-bold text-green-700 dark:text-green-400 mt-1">{formatCurrency(result.weeklyCA)}<wbr />/week</p>
              <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.monthlyCA)}/month &middot; {formatCurrency(result.annualCA)}/year</p>
              {result.supplement > 0 && <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.weeklyAward)} plus the Scottish Carer Supplement of {formatCurrency(result.supplement)}</p>}
              {p > 0 && <p className="text-sm text-muted-foreground mt-1">{benefitName} makes up the difference between your other benefit and £{CA_WEEKLY}</p>}
            </>
          ) : (
            <>
              <p className="text-lg font-bold text-green-700 dark:text-green-400">No cash payment, but still worth checking</p>
              <p className="text-sm text-muted-foreground mt-1">Your State Pension or other benefit is £{CA_WEEKLY} a week or more, so no {benefitName} is paid. If you get Pension Credit, a successful claim still adds the carer amount of £48.15 a week. It does not affect severe disability money for the person you care for, which stops only when an allowance is actually paid.</p>
            </>
          )
        ) : (
          <>
            <p className="text-lg font-bold text-destructive">Not Eligible</p>
            <p className="text-sm text-muted-foreground mt-1">{result.reason}</p>
          </>
        )}
      </div>

      <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-1">
        {scotland && <p>In Scotland you apply for <span className="font-medium text-foreground">Carer Support Payment</span> from Social Security Scotland instead: up to £{CA_WEEKLY}/week, plus the Scottish Carer Supplement of £{SCOTTISH_SUPPLEMENT.toFixed(2)}/week and £{SCOTTISH_ADDITIONAL_PERSON.toFixed(2)}/week for each additional person you care for at least 20 hours a week who gets a qualifying benefit. Neither extra is paid if your award is £0. If you are 20 or over you can study any course; at 16 to 19, full-time study usually has to be at university or on an HNC or HND course.</p>}
        <p>Carer's Allowance: <span className="font-medium text-foreground">£{CA_WEEKLY}/week</span> (2026/27). Proposed for April 2027: £89.50, with the earnings limit at £212.</p>
        <p>Must care for someone 35+ hours/week who gets a qualifying disability benefit. Only one carer can be paid for the same person, and that includes the carer&apos;s element of Universal Credit.</p>
        {scotland
          ? <p>You normally need to live in Scotland and to have spent 26 of the last 52 weeks in the UK, Ireland, the Channel Islands or the Isle of Man. You can ask for payment from up to 13 weeks before you apply. If the person you care for has just been awarded their disability benefit, apply within 13 weeks of that decision, because payment may then go back to the start of their award.</p>
          : <p>You normally need 2 of the last 3 years in Great Britain (or in Northern Ireland, if you claim there). A claim can normally be backdated by up to 3 months, so do not wait. If the person you care for has just been awarded their disability benefit, claim no later than 3 months after that decision, because yours can then go back to the start of their award.</p>}
        <p>Earnings limit: £{EARNINGS_LIMIT}/week net, about £884 a month (after tax, NI, half of pension contributions and some care costs). Pay that goes up and down can be averaged, but report every change, because the office that pays you decides.</p>
        <p>You get Class 1 National Insurance credits automatically for each week you are paid Carer's Allowance.</p>
        <p>Universal Credit is reduced by the amount of Carer's Allowance you get. The UC carer's element can be added whether or not you get Carer's Allowance.</p>
        {result.weeklyCA > 0 && <p>Once {benefitName} is paid, the person you care for will usually stop getting a severe disability premium or the extra amount for severe disability in Pension Credit, and might lose reduced Council Tax.</p>}
      </div>
    </div>
  )
}
