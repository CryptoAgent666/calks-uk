import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

const ANNUAL_ALLOWANCE = 60_000
const TAPER_START = 260_000 // adjusted income
const TAPER_END = 360_000
const MIN_ALLOWANCE = 10_000
const MONEY_PURCHASE_AA = 10_000
const THRESHOLD_INCOME_LIMIT = 200_000 // taper needs threshold income over this as well
const PERSONAL_ALLOWANCE = 12_570
const PA_TAPER_START = 100_000

// 2026/27 income tax bands as cumulative limits of TAXABLE income (after the Personal Allowance)
const RUK_BANDS = [
  { upTo: 37_700, rate: 0.20 },
  { upTo: 125_140, rate: 0.40 },
  { upTo: Infinity, rate: 0.45 },
]
// Scotland: starter 3,967 / basic 12,989 / intermediate 14,136 / higher 31,338 / advanced 62,710 wide, top 48%
const SCOT_BANDS = [
  { upTo: 3_967, rate: 0.19 },
  { upTo: 16_956, rate: 0.20 },
  { upTo: 31_092, rate: 0.21 },
  { upTo: 62_430, rate: 0.42 },
  { upTo: 125_140, rate: 0.45 },
  { upTo: Infinity, rate: 0.48 },
]

type Method = 'ras' | 'net'

interface Inputs {
  pay: number          // pay and other taxable income, after salary sacrifice, before your own contributions
  own: number          // your own contributions, gross
  method: Method       // relief at source or net pay
  employer: number     // all employer contributions, including salary sacrifice
  sacrifice: number    // of which salary sacrifice / flexible remuneration (arrangements from 9 July 2015)
  carryForward: number // unused allowance from the previous 3 tax years
  mpaa: boolean
  mpSavings: number | null // with the MPAA: defined contribution savings after the trigger date; null = all of them
  scotland: boolean
}

function personalAllowance(adjustedNetIncome: number) {
  if (adjustedNetIncome <= PA_TAPER_START) return PERSONAL_ALLOWANCE
  return Math.max(0, PERSONAL_ALLOWANCE - Math.floor((adjustedNetIncome - PA_TAPER_START) / 2))
}

// The annual allowance charge is income tax on the excess as if it were the top slice of your
// taxable income (FA 2004 s.227(4)). Relief-at-source contributions extend every band limit
// above the lowest one (ITA 2007 s.192; in Scotland the starter band stays put).
function chargeOnExcess(taxable: number, excess: number, scotland: boolean, rasGross: number) {
  // The Scottish starter rate never applies to this charge: the lowest rate is the
  // Scottish basic rate (FA 2004 s.227(4AA)(b)(i); HMRC PTM056110).
  const bands = scotland ? SCOT_BANDS.slice(1) : RUK_BANDS
  const uppers = bands.map((b) => b.upTo + rasGross)
  const top = taxable + excess
  const parts: { rate: number; amount: number }[] = []
  let charge = 0
  bands.forEach((b, i) => {
    const from = Math.max(i === 0 ? 0 : uppers[i - 1], taxable)
    const to = Math.min(uppers[i], top)
    if (to > from) {
      parts.push({ rate: b.rate, amount: to - from })
      charge += (to - from) * b.rate
    }
  })
  return { charge, parts }
}

// Tapered annual allowance (FA 2004 s.228ZA): the reduction is rounded down to a whole pound
function allowanceFor(thresholdIncome: number, adjustedIncome: number) {
  return thresholdIncome > THRESHOLD_INCOME_LIMIT && adjustedIncome > TAPER_START
    ? Math.max(MIN_ALLOWANCE, ANNUAL_ALLOWANCE - Math.floor((adjustedIncome - TAPER_START) / 2))
    : ANNUAL_ALLOWANCE
}

// Chargeable amount (FA 2004 ss.227ZA and 227B). After flexible access the charge is on the greater of
// (a) all savings over the annual allowance plus carry forward, and (b) defined contribution savings paid
// in after the trigger date over £10,000, plus all other savings over the alternative annual allowance
// (annual allowance less £10,000) plus carry forward. (b) applies only if those savings pass £10,000.
function chargeable(used: number, mp: number, allowance: number, carryForward: number) {
  const standard = Math.max(0, used - allowance - carryForward)
  const alternative = mp > MONEY_PURCHASE_AA
    ? mp - MONEY_PURCHASE_AA + Math.max(0, used - mp - (allowance - MONEY_PURCHASE_AA) - carryForward)
    : 0
  return { standard, excess: Math.max(standard, alternative), usesAlternative: alternative > standard }
}

// The three years that carry forward into 2026/27; the allowance was £60,000 (or tapered) in each.
const PAST_YEARS = ['2023/24', '2024/25', '2025/26']

// Unused allowance left from each past year. saved = null: not in a registered scheme that year, so
// nothing carries forward. An excess in a later year uses the earlier years first (s.228A(7)).
function unusedByYear(years: { saved: number | null; allowance: number }[]) {
  const left = years.map(() => 0)
  let hadExcess = false
  years.forEach((y, i) => {
    if (y.saved === null) return
    let over = y.saved - y.allowance
    if (over <= 0) { left[i] = -over; return }
    for (let k = 0; k < i && over > 0; k++) {
      const taken = Math.min(left[k], over)
      if (taken > 0) hadExcess = true // only then could an older year have covered it instead
      left[k] -= taken
      over -= taken
    }
  })
  return { left, hadExcess }
}

function calculate(inp: Inputs) {
  const pay = Math.max(0, inp.pay)
  const own = Math.max(0, inp.own)
  const employer = Math.max(0, inp.employer)
  const sacrifice = Math.min(Math.max(0, inp.sacrifice), employer)
  const carryForward = Math.max(0, inp.carryForward)

  // Net pay contributions come off pay before tax, so they reduce net income.
  // Relief-at-source contributions do not; they are deducted for threshold income instead.
  const netPay = inp.method === 'net' ? Math.min(own, pay) : 0
  // Only contributions that get relief (100% of earnings, or £3,600) come off threshold income
  // and extend the bands (FA 2004 ss.190, 192 and 228ZA(5)(c)).
  const rasGross = inp.method === 'ras' ? Math.min(own, Math.max(pay, 3_600)) : 0
  const netIncome = Math.max(0, pay - netPay)

  // gov.uk "work out your tapered annual allowance":
  // threshold income = net income - gross relief-at-source contributions + salary sacrifice set up after 8 July 2015
  // adjusted income  = net income + net-pay contributions + all employer contributions (salary sacrifice included)
  const thresholdIncome = Math.max(0, netIncome - rasGross + sacrifice)
  const adjustedIncome = netIncome + netPay + employer

  const tapered = thresholdIncome > THRESHOLD_INCOME_LIMIT && adjustedIncome > TAPER_START
  const taperedAA = allowanceFor(thresholdIncome, adjustedIncome)
  const aa = inp.mpaa ? MONEY_PURCHASE_AA : taperedAA
  const used = own + employer
  const mp = inp.mpaa ? Math.min(used, Math.max(0, inp.mpSavings ?? used)) : 0
  // Only when the £10,000 is passed do the other savings get a limit of their own (s.227ZA(1)(b)); otherwise
  // the annual allowance covers everything together. Carry forward never adds to the £10,000.
  const mpaaPassed = mp > MONEY_PURCHASE_AA
  const available = (mpaaPassed ? taperedAA - MONEY_PURCHASE_AA : taperedAA) + carryForward
  const { standard: standardExcess, excess, usesAlternative } = chargeable(used, mp, taperedAA, carryForward)
  const totalLeft = Math.max(0, taperedAA + carryForward - used)
  const remaining = excess > 0 ? 0 : inp.mpaa ? Math.min(totalLeft, MONEY_PURCHASE_AA - mp) : totalLeft

  // New money from the employer raises adjusted income too, so under the taper it uses up the allowance and
  // shrinks it. Find the largest whole-pound payment that still gives no charge.
  let employerRoom = Math.floor(remaining)
  if (thresholdIncome > THRESHOLD_INCOME_LIMIT && remaining >= 1) {
    let low = 0
    let high = employerRoom
    while (low < high) {
      const x = Math.ceil((low + high) / 2)
      const fits = chargeable(used + x, inp.mpaa ? mp + x : 0, allowanceFor(thresholdIncome, adjustedIncome + x), carryForward).excess <= 0
      if (fits) low = x
      else high = x - 1
    }
    employerRoom = low
  }

  // Carry forward this year's savings use up (s.228A(6) and (8))
  const carryUsed = Math.min(carryForward, Math.max(0, usesAlternative ? used - mp - (taperedAA - MONEY_PURCHASE_AA) : used - taperedAA))
  // Relief on your own contributions stops at 100% of earnings, or £3,600 gross at relief at source
  const reliefRoom = Math.max(0, Math.max(pay, inp.method === 'ras' ? 3_600 : 0) - own)

  // The excess sits on top of taxable income; it does not reduce the Personal Allowance further.
  const pa = personalAllowance(netIncome - rasGross)
  const taxable = Math.max(0, netIncome - pa)
  const { charge, parts } = chargeOnExcess(taxable, excess, inp.scotland, rasGross)

  // Mandatory Scheme Pays (FA 2004 s.237B): only savings over £60,000 in the scheme count, at the
  // top rates of the charge first. The taper and the MPAA are ignored in that test, and with the
  // MPAA the £2,000 test uses the charge there would be without it (s.237B(2A)).
  const standard = chargeOnExcess(taxable, standardExcess, inp.scotland, rasGross)
  let left = Math.min(standardExcess, Math.max(0, used - ANNUAL_ALLOWANCE))
  let schemeMax = 0
  for (const p of [...standard.parts].reverse()) {
    const part = Math.min(left, p.amount)
    schemeMax += part * p.rate
    left -= part
  }

  return {
    netIncome, thresholdIncome, adjustedIncome, tapered, aa, available,
    used, excess, remaining, employerRoom, carryUsed, reliefRoom, taxable, charge, parts,
    sacrificeLeftOut: Math.max(0, inp.sacrifice) > employer,
    mpaaPassed,
    mpLeftOut: inp.mpaa && (inp.mpSavings ?? 0) > used,
    // Carry forward can cover any excess except defined contribution savings over the £10,000
    carryCouldHelp: excess > Math.max(0, mp - MONEY_PURCHASE_AA),
    schemePays: standard.charge > 2_000 && used > ANNUAL_ALLOWANCE,
    schemeMax,
    overEarnings: own > Math.max(pay, 3_600),
  }
}

function parse(v: string) {
  return Math.max(0, parseFloat(v.replace(/[£,\s]/g, '')) || 0)
}

// A blank box is not the same as 0: null when nothing is typed
function parseOptional(v: string): number | null {
  return v.trim() === '' ? null : parse(v)
}

const inputClass = 'w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'

function MoneyField({ id, label, hint, value, onChange }: { id: string; label: string; hint?: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium mb-2">{label}</label>
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
        <input id={id} type="text" inputMode="numeric" value={value} onChange={(e) => onChange(e.target.value)} className={inputClass} />
      </div>
      {hint && <p className="text-xs text-muted-foreground mt-1">{hint}</p>}
    </div>
  )
}

export default function PensionAnnualAllowanceCalculator() {
  const [pay, setPay] = useState('50000')
  const [own, setOwn] = useState('5000')
  const [method, setMethod] = useState<Method>('ras')
  const [employer, setEmployer] = useState('15000')
  const [sacrifice, setSacrifice] = useState('0')
  const [carryMode, setCarryMode] = useState<'years' | 'total'>('years')
  const [carryForward, setCarryForward] = useState('0')
  const [pastSaved, setPastSaved] = useState(['', '', ''])
  const [pastAllowance, setPastAllowance] = useState(['60000', '60000', '60000'])
  const [mpaa, setMpaa] = useState(false)
  const [mpSavings, setMpSavings] = useState('')
  const [scotland, setScotland] = useState(false)

  const past = useMemo(() => unusedByYear(PAST_YEARS.map((_, i) => ({
    saved: parseOptional(pastSaved[i]),
    allowance: Math.min(ANNUAL_ALLOWANCE, parseOptional(pastAllowance[i]) ?? ANNUAL_ALLOWANCE),
  }))), [pastSaved, pastAllowance])
  const unused = carryMode === 'years' ? past.left.reduce((a, b) => a + b, 0) : parse(carryForward)

  const result = useMemo(() => calculate({
    pay: parse(pay), own: parse(own), method, employer: parse(employer),
    sacrifice: parse(sacrifice), carryForward: unused, mpaa, mpSavings: parseOptional(mpSavings), scotland,
  }), [pay, own, method, employer, sacrifice, unused, mpaa, mpSavings, scotland])
  const exceeded = result.excess > 0

  // Used from the earliest year first
  let toUse = result.carryUsed
  const yearRows = PAST_YEARS.map((year, i) => {
    const usedNow = Math.min(toUse, past.left[i])
    toUse -= usedNow
    return { year, unused: past.left[i], usedNow, after: past.left[i] - usedNow }
  })
  const setAt = (list: string[], i: number, v: string) => list.map((x, k) => (k === i ? v : x))

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <MoneyField id="aa-pay" label="Pay and other taxable income" hint="After any salary sacrifice, before your own pension contributions come off" value={pay} onChange={setPay} />
        <MoneyField id="aa-own" label="Your own pension contributions (gross)" hint="Relief at source: what you pay plus the 20% added (£80 paid = £100)" value={own} onChange={setOwn} />
        <div>
          <label htmlFor="aa-method" className="block text-sm font-medium mb-2">How your own contributions are paid</label>
          <select id="aa-method" value={method} onChange={(e) => setMethod(e.target.value as Method)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring">
            <option value="ras">Relief at source (20% added)</option>
            <option value="net">Net pay (taken from pay before tax)</option>
          </select>
        </div>
        <MoneyField id="aa-employer" label="Employer contributions (incl. salary sacrifice)" hint="Defined benefit scheme (NHS, teachers, civil service, council)? Choose net pay and enter the scheme's pension input amount minus your own contributions, not what your employer paid" value={employer} onChange={setEmployer} />
        <MoneyField id="aa-sacrifice" label="Of which salary sacrifice" hint="Pay given up for pension under arrangements made on or after 9 July 2015" value={sacrifice} onChange={setSacrifice} />
      </div>
      <fieldset className="rounded-xl border border-border p-3 sm:p-4 space-y-4">
        <legend className="px-1 text-sm font-medium">Carry forward from the previous 3 years</legend>
        <div className="grid grid-cols-2 gap-2">
          {([['years', 'Work it out'], ['total', 'I know the total']] as const).map(([id, label]) => (
            <button key={id} type="button" aria-pressed={carryMode === id} onClick={() => setCarryMode(id)} className={`px-3 py-2.5 rounded-xl text-sm font-medium transition-colors border ${carryMode === id ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>{label}</button>
          ))}
        </div>
        {carryMode === 'years' ? (
          <>
            {PAST_YEARS.map((year, i) => (
              <div key={year} className="grid grid-cols-2 gap-2 sm:gap-3 items-end">
                <MoneyField id={`aa-saved-${i}`} label={`Pension savings ${year}`} value={pastSaved[i]} onChange={(v) => setPastSaved((s) => setAt(s, i, v))} />
                <MoneyField id={`aa-allow-${i}`} label={`Allowance ${year}`} value={pastAllowance[i]} onChange={(v) => setPastAllowance((s) => setAt(s, i, v))} />
              </div>
            ))}
            <p className="text-xs text-muted-foreground">Savings are everything paid in by you and your employer, tax relief included, or the pension input amount of a defined benefit scheme. Leave a year blank if you were not in a UK pension scheme at any time in it: it gives no carry forward. Type 0 if you were in a scheme but paid nothing in. The allowance was £60,000 in all three years unless yours was tapered. If you went over the £10,000 limit after flexible access in one of them, enter £50,000 as its allowance (or your tapered allowance less £10,000) and only your other savings.</p>
            {past.hadExcess && (
              <p className="text-xs text-muted-foreground">You went over the allowance in one of these years. The tool takes that excess from the earlier years shown. Unused allowance from before 2023/24 (£40,000 a year then) is used first, so if you had some, you have more left than this. In that case work out the total and type it under &quot;I know the total&quot;.</p>
            )}
          </>
        ) : (
          <MoneyField id="aa-cf" label="Unused allowance, all three years together" hint="Only years you were in a registered scheme. It cannot be used against the £10,000 limit after flexible access" value={carryForward} onChange={setCarryForward} />
        )}
      </fieldset>
      <div className="flex flex-col gap-3">
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={mpaa} onChange={(e) => setMpaa(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">I have taken flexible income from a pension (£10,000 Money Purchase Annual Allowance, MPAA)</span></label>
        {mpaa && (
          <MoneyField id="aa-mp" label="Of this year's savings, paid into defined contribution pensions after you first took flexible income" hint="Leave blank if that is all of it. If you first took the income during 2026/27, count only what was paid in after that day. Leave out defined benefit savings" value={mpSavings} onChange={setMpSavings} />
        )}
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={scotland} onChange={(e) => setScotland(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Scottish taxpayer (charge at Scottish rates)</span></label>
      </div>

      <div className="space-y-4 animate-fade-in-up">
        <div className={`rounded-2xl p-6 text-center ${exceeded ? 'bg-destructive/10' : 'bg-green-100 dark:bg-green-950'}`}>
          {exceeded ? (
            <>
              <p className="text-lg font-bold text-destructive">Annual allowance exceeded</p>
              {pay.trim() === ''
                ? <p className="text-sm text-muted-foreground mt-1" role="status">Enter your pay and other taxable income to see the tax charge. Type 0 if you have none.</p>
                : <p className="text-2xl font-bold text-destructive mt-1">Tax charge: {formatCurrency(result.charge)}</p>}
              <p className="text-sm text-muted-foreground mt-1">
                Excess {formatCurrency(result.excess)}{pay.trim() !== '' && ': '}{pay.trim() !== '' && result.parts.map((p) => `${formatCurrency(p.amount)} at ${+(p.rate * 100).toFixed(0)}%`).join(' + ')}
              </p>
            </>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">{mpaa ? 'Left for defined contribution pensions this year' : 'Allowance left this year'}</p>
              <p className="text-3xl font-bold text-green-700 dark:text-green-400 mt-1">{formatCurrency(result.remaining)}</p>
              {pay.trim() === '' && <p className="text-sm mt-2" role="status">The pay box is blank and counts as £0. Fill it in: with income over £200,000 your allowance can be much lower.</p>}
              {result.employerRoom < Math.floor(result.remaining) && (
                <p className="text-sm mt-2">That is for money you pay in yourself or give up salary for. If your employer adds it on top of your pay, the most is {formatCurrency(result.employerRoom)}, because employer money raises your adjusted income and shrinks the allowance.</p>
              )}
            </>
          )}
        </div>
        {exceeded && result.carryCouldHelp && carryMode === 'years' && pastSaved.every((v) => v.trim() === '') && (
          <p className="rounded-xl bg-orange-100 dark:bg-orange-950 p-4 text-sm text-orange-800 dark:text-orange-300">This counts no carry forward, because the three past years are blank. If you were in a UK pension scheme in any of them, fill them in: unused allowance can cut this charge or remove it.</p>
        )}
        {!exceeded && pay.trim() !== '' && !result.overEarnings && result.reliefRoom < result.remaining && (
          <p className="rounded-xl bg-orange-100 dark:bg-orange-950 p-4 text-sm text-orange-800 dark:text-orange-300">Tax relief is a separate limit. If all the income you entered is UK earnings (pay and self-employed profit), you get it on at most {formatCurrency(result.reliefRoom)} more of your own contributions this year, because relief stops at 100% of earnings{method === 'ras' ? ', or at £3,600 if you earn less than that' : ''}. If some of it is rent, dividends or interest, you get it on less. Employer contributions are not limited by your earnings.</p>
        )}
        {result.mpLeftOut && (
          <p className="rounded-xl bg-orange-100 dark:bg-orange-950 p-4 text-sm text-orange-800 dark:text-orange-300">You entered more paid in after your first flexible income than your own and employer contributions together. Add it to those boxes as well. Until you do, this result is wrong.</p>
        )}
        {result.sacrificeLeftOut && (
          <p className="rounded-xl bg-orange-100 dark:bg-orange-950 p-4 text-sm text-orange-800 dark:text-orange-300">Your salary sacrifice is more than the employer contributions you entered. Money you give up is paid in by your employer, so add it to the employer box as well. Until you do, this result is wrong.</p>
        )}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">{mpaa ? 'MPAA' : result.tapered ? 'Tapered allowance' : 'Annual allowance'}</p><p className="text-lg font-bold">{formatCurrency(result.aa)}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">{result.mpaaPassed ? 'Limit on all other savings' : mpaa ? 'Limit on all savings' : 'With carry forward'}</p><p className="text-lg font-bold">{formatCurrency(result.available)}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Pension savings</p><p className="text-lg font-bold">{formatCurrency(result.used)}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Excess</p><p className="text-lg font-bold">{formatCurrency(result.excess)}</p></div>
        </div>
        <table className="w-full text-sm">
          <tbody>
            <tr className="border-b border-border/50"><td className="py-2">Net income</td><td className="text-right tabular-nums">{formatCurrency(result.netIncome)}</td></tr>
            <tr className="border-b border-border/50"><td className="py-2">Threshold income (taper needs over £{THRESHOLD_INCOME_LIMIT.toLocaleString('en-GB')})</td><td className="text-right tabular-nums">{formatCurrency(result.thresholdIncome)}</td></tr>
            <tr className="border-b border-border/50"><td className="py-2">Adjusted income (taper starts over £{TAPER_START.toLocaleString('en-GB')})</td><td className="text-right tabular-nums">{formatCurrency(result.adjustedIncome)}</td></tr>
            <tr className="border-b border-border/50"><td className="py-2">Taxable income the excess is added to</td><td className="text-right tabular-nums">{formatCurrency(result.taxable)}</td></tr>
          </tbody>
        </table>
        {carryMode === 'years' && unused > 0 && (
          <div>
            <table className="w-full text-sm">
              <thead><tr className="border-b border-border text-muted-foreground"><th className="text-left py-2 font-medium">Carry forward</th><th className="text-right py-2 font-medium">Unused</th><th className="text-right py-2 font-medium">Used now</th><th className="text-right py-2 font-medium">Left</th></tr></thead>
              <tbody>
                {yearRows.map((y) => (
                  <tr key={y.year} className="border-b border-border/50"><td className="py-2">{y.year}</td><td className="text-right tabular-nums">{formatCurrency(y.unused)}</td><td className="text-right tabular-nums">{formatCurrency(y.usedNow)}</td><td className="text-right tabular-nums">{formatCurrency(y.after)}</td></tr>
                ))}
              </tbody>
            </table>
            {yearRows[0].after > 0 && <p className="text-sm text-muted-foreground mt-2">The {formatCurrency(yearRows[0].after)} left from 2023/24 is lost after 5 April 2027. This year&apos;s £60,000 (or tapered) allowance has to be used first.</p>}
          </div>
        )}
        {exceeded && (
          <p className="rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">You must report the charge on your 2026/27 Self Assessment return, due online by 31 January 2028, even if a pension scheme pays all of it for you. If you do not normally file a return, register by 5 October 2027.</p>
        )}
        {result.schemePays && (
          <p className="rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">If all of this year&apos;s savings went into one scheme, you can make that scheme pay up to {formatCurrency(result.schemeMax)} of the charge from your pension (mandatory Scheme Pays). The limit covers only the savings over £60,000 in that scheme, whatever your own allowance is. For 2026/27 tell the scheme by 31 July 2028, or before you take all your benefits from it if that is sooner. You pay the rest through Self Assessment by 31 January 2028, unless the scheme agrees to pay it voluntarily.</p>
        )}
        {result.overEarnings && pay.trim() !== '' && (
          <p className="rounded-xl bg-orange-100 dark:bg-orange-950 p-4 text-sm text-orange-800 dark:text-orange-300">Tax relief on your own contributions is limited to 100% of your relevant UK earnings (or £3,600 gross with no earnings). Contributions above that get no relief, and carry forward does not change the limit.</p>
        )}
        <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-1">
          <p>Standard allowance £{ANNUAL_ALLOWANCE.toLocaleString('en-GB')}. It tapers by £1 for every £2 of adjusted income over £{TAPER_START.toLocaleString('en-GB')}, to a minimum of £{MIN_ALLOWANCE.toLocaleString('en-GB')} at £{TAPER_END.toLocaleString('en-GB')}, but only when threshold income is also over £{THRESHOLD_INCOME_LIMIT.toLocaleString('en-GB')}. Threshold income adds back salary sacrificed since 9 July 2015.</p>
          <p>The charge taxes the excess as the top slice of your income at your own rates. MPAA £{MONEY_PURCHASE_AA.toLocaleString('en-GB')} applies to money paid into defined contribution pensions after the day you first took flexible income. If you stay within it, your normal allowance covers all your savings together. If you go over it, your other savings have a limit of the annual allowance less £{MONEY_PURCHASE_AA.toLocaleString('en-GB')}, plus carry forward. The tool treats all income as non-savings income.</p>
        </div>
      </div>
    </div>
  )
}
