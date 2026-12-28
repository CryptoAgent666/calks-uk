import { useMemo } from 'react'
import { formatCurrency } from '@/utils'
import ShareRow, { useUrlParam } from '@/components/ShareRow'
import {
  TAX_YEAR,
  FULL_NEW_STATE_PENSION_WEEKLY,
  QUALIFYING_YEARS_FULL,
  QUALIFYING_YEARS_MIN,
  BACKDATE_YEARS,
  EARLIEST_BUYABLE_YEAR,
  MAX_GAP_YEARS,
  EXTENDED_WINDOW_CLOSED,
  PER_YEAR_WEEKLY,
  PRIOR_YEAR_RATES,
  CLASS3_WEEKLY,
  CLASS2_WEEKLY,
  evaluateTopUp,
  weeklyRate,
  annualCost,
  type NiClass,
} from '@/data/voluntary-ni'

const inputCls = 'w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring'
const selectCls = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'

const clamp = (n: number, lo: number, hi: number) => Math.min(Math.max(n, lo), hi)
const num = (s: string, fallback: number) => {
  const n = parseFloat(String(s).replace(/[£,\s]/g, ''))
  return Number.isFinite(n) ? n : fallback
}
const years = (n: number) => (Number.isFinite(n) ? `${n.toFixed(1)} years` : 'never')

export default function VoluntaryNiCalculator() {
  const [gapYears, setGapYears] = useUrlParam('years', '3')
  const [niClass, setNiClass] = useUrlParam('class', '3')
  const [currentYears, setCurrentYears] = useUrlParam('have', '28')
  const [futureYears, setFutureYears] = useUrlParam('work', '4')
  const [taxRate, setTaxRate] = useUrlParam('tax', '20')
  const [currentAge, setCurrentAge] = useUrlParam('age', '58')
  const [pensionAge, setPensionAge] = useUrlParam('spa', '67')
  const [horizonAge, setHorizonAge] = useUrlParam('to', '85')
  const [copeParam, setCopeParam] = useUrlParam('cope', '0')
  const [forecastInput, setForecastInput] = useUrlParam('forecast', '')
  const contractedOut = copeParam === '1'

  const cls: NiClass = niClass === '2' ? 2 : 3
  const gapTyped = clamp(Math.round(num(gapYears, 0)), 0, MAX_GAP_YEARS)
  const have = clamp(Math.round(num(currentYears, 0)), 0, 50)
  const workTyped = clamp(Math.round(num(futureYears, 0)), 0, 50)
  const tax = clamp(num(taxRate, 20), 0, 45) / 100
  const age = clamp(Math.round(num(currentAge, 58)), 16, 100)
  const spaChosen = clamp(Math.round(num(pensionAge, 67)), 60, 75)
  // A State Pension age of 67 starts with people born on 6 March 1961 (gov.uk timetable), so until
  // 6 March 2028 everyone aged 67 or over reached it at 66 or earlier.
  const spa = age >= 67 && Date.now() < Date.UTC(2028, 2, 6) ? Math.min(spaChosen, 66) : spaChosen
  // Nobody can pay for the tax year in which State Pension age is reached, or any later year
  // (SI 2001/1004 reg 49(2A)), so each year since then closes one of the past 6 tax years.
  const maxGap = age >= spa ? Math.max(0, BACKDATE_YEARS - (age - spa)) : MAX_GAP_YEARS
  const gap = Math.min(gapTyped, maxGap)
  // Work and credits add qualifying years only up to the tax year before State Pension age.
  const work = Math.min(workTyped, Math.max(0, spa - age))
  const horizon = clamp(Math.round(num(horizonAge, 85)), 60, 110)
  const forecast = clamp(num(forecastInput.replace(/£/g, ''), 0), 0, 1000)

  const r = useMemo(
    () => evaluateTopUp({ gapYears: gap, niClass: cls, currentYears: have, futureYears: work, taxRate: tax, currentAge: age, pensionAge: spa, horizonAge: horizon, contractedOut, forecastWeekly: forecast }),
    [gap, cls, have, work, tax, age, spa, horizon, contractedOut, forecast],
  )

  const perYearRows = useMemo(
    () =>
      Array.from({ length: gap }, (_, k) => {
        const n = k + 1
        const res = evaluateTopUp({ gapYears: n, niClass: cls, currentYears: have, futureYears: work, taxRate: tax, currentAge: age, pensionAge: spa, horizonAge: horizon, contractedOut, forecastWeekly: forecast })
        return { n, cost: res.totalCost, weekly: res.extraWeekly, annual: res.extraAnnualGross, net: res.extraAnnualNet, payback: res.paybackYears }
      }),
    [gap, cls, have, work, tax, age, spa, horizon, contractedOut, forecast],
  )

  // A blank box is not a 0 or a default: the verdict turns on the record and the age
  const needsAge = num(currentAge, 0) < 16
  const needsRecord = !Number.isFinite(num(currentYears, NaN)) && forecast === 0

  const preApril2016 = age - 16 > new Date().getFullYear() - 2016

  // Verdict
  let verdictTitle = 'Likely worth it'
  let verdictTone = 'border-green-500/40 bg-green-500/10'
  const reasons: string[] = []
  if (gapTyped > 0 && maxGap === 0) {
    verdictTitle = 'There is no year left for you to buy'
    verdictTone = 'border-amber-500/40 bg-amber-500/10'
    reasons.push(`You cannot pay for the tax year in which you reached State Pension age or any later one. At ${age}, with a State Pension age of ${spa}, that rules out every tax year still open (${EARLIEST_BUYABLE_YEAR} onwards).`)
  } else if (gap === 0) {
    verdictTitle = 'Enter the number of gap years to price'
    verdictTone = 'border-border bg-muted/50'
  } else if (r.onTrackWithoutPaying) {
    verdictTitle = 'Probably not worth it'
    verdictTone = 'border-amber-500/40 bg-amber-500/10'
    reasons.push(
      r.mode === 'forecast'
        ? `Your forecast of ${formatCurrency(forecast)} a week already reaches the full ${formatCurrency(FULL_NEW_STATE_PENSION_WEEKLY)}, so bought years add nothing.`
        : `With ${have} qualifying years already and ${work} more expected before State Pension age you reach ${QUALIFYING_YEARS_FULL} years without paying anything. Bought years above the cap add nothing, unless you were contracted out before 2016: tick the box below or enter your forecast if so.`,
    )
  } else if (r.belowMinimumEvenAfter) {
    verdictTitle = 'Not worth it on its own'
    verdictTone = 'border-amber-500/40 bg-amber-500/10'
    reasons.push(`Even after buying ${gap} ${gap === 1 ? 'year' : 'years'} you would have ${r.withYears} qualifying years, below the ${QUALIFYING_YEARS_MIN}-year minimum, so no State Pension would be paid. You would need ${QUALIFYING_YEARS_MIN - r.baseYears} years in total to unlock any entitlement. The exception: years paid into the state pension of an EEA country, Switzerland or another country with a UK social security agreement can count towards the ${QUALIFYING_YEARS_MIN}. If yours bring you up to it, each year you buy adds ${formatCurrency(PER_YEAR_WEEKLY)} a week.`)
  } else if (r.beyondHorizon) {
    verdictTitle = 'Probably not worth it on these assumptions'
    verdictTone = 'border-amber-500/40 bg-amber-500/10'
    reasons.push(`The after-tax extra pension would not repay the ${formatCurrency(r.totalCost)} until age ${r.breakEvenAge.toFixed(1)}, beyond the ${horizon} horizon you chose.`)
  } else {
    if (r.mode === 'contractedOut') verdictTitle = 'Likely worth it if your forecast is below the full rate'
    reasons.push(`The ${formatCurrency(r.totalCost)} is repaid ${years(r.paybackYears)} after the pension starts at ${r.startAge}, and the extra ${formatCurrency(r.extraAnnualNet)} a year after tax then continues for life.`)
  }
  if (gap > 0 && r.mode === 'contractedOut') {
    reasons.push(`Contracted out before 2016, you will usually need more than ${QUALIFYING_YEARS_FULL} qualifying years for the full rate, so the ${QUALIFYING_YEARS_FULL}-year cap is not applied here. Each year you can buy adds ${formatCurrency(PER_YEAR_WEEKLY)} a week only while your pension is below ${formatCurrency(FULL_NEW_STATE_PENSION_WEEKLY)}: enter your forecast to cap the gain at what you are short of the full rate.`)
  }
  if (gap > 0 && r.wastedYears > 0 && !r.onTrackWithoutPaying) {
    reasons.push(
      r.mode === 'forecast'
        ? `Only ${r.effectiveYears} of the ${gap} years would count: the rest would take your forecast past the full ${formatCurrency(FULL_NEW_STATE_PENSION_WEEKLY)}. Buy ${r.effectiveYears} and keep ${formatCurrency(r.costPerYear * r.wastedYears)}.`
        : `Only ${r.effectiveYears} of the ${gap} years would count: the rest would take you past the ${QUALIFYING_YEARS_FULL}-year cap. Buy ${r.effectiveYears} and keep ${formatCurrency(r.costPerYear * r.wastedYears)}.`,
    )
  }
  if (gap > 0 && r.unlocksMinimum) {
    reasons.push(`These years lift the record from ${r.baseYears} to ${r.withYears} qualifying years, crossing the ${QUALIFYING_YEARS_MIN}-year floor, so the gain is the whole pension rather than 1/${QUALIFYING_YEARS_FULL} per year. The exception: if years paid into the state pension of an EEA country, Switzerland or another country with a UK social security agreement already bring you up to ${QUALIFYING_YEARS_MIN}, your UK years are paid anyway and each year you buy adds only ${formatCurrency(PER_YEAR_WEEKLY)} a week.`)
  }
  if (gap > 0 && work > 0 && r.mode === 'years' && !r.onTrackWithoutPaying && have + work + gap > QUALIFYING_YEARS_FULL) {
    reasons.push('Future working years and bought years both count towards the same cap, so check whether more years of work could fill the gap at no cost before you pay.')
  }
  if (gap > 0 && age >= spa && gapTyped >= maxGap) {
    reasons.push(`${gapTyped > gap ? `Priced for ${gap} ${gap === 1 ? 'year' : 'years'}, not ${gapTyped}: you` : 'You'} cannot pay for the tax year in which you reached State Pension age or any later one, so at most ${maxGap} of the open years can still be yours to fill, or ${maxGap === 1 ? 'none' : 'one fewer'} if your birthday falls between now and 5 April. Check your record for the exact years before you pay.`)
  }
  if (spa !== spaChosen) {
    reasons.push(`Everyone aged ${age} today reached State Pension age at 66 or earlier, so 66 is used here, not ${spaChosen}.`)
  }
  if (workTyped > work) {
    reasons.push(
      age >= spa
        ? 'Work after State Pension age adds no qualifying years, so the future years you entered are not counted.'
        : `You reach State Pension age in about ${spa - age} ${spa - age === 1 ? 'year' : 'years'}, so only ${work} of the ${workTyped} future years are counted.`,
    )
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="vni-years" className="block text-sm font-medium mb-2">Gap years to buy</label>
          <input id="vni-years" type="number" inputMode="numeric" min="0" max={MAX_GAP_YEARS} value={gapYears} onChange={(e) => setGapYears(e.target.value)} className={inputCls} aria-label="Gap years to buy" />
          <p className="text-xs text-muted-foreground mt-1">You can pay for the past {BACKDATE_YEARS} tax years ({EARLIEST_BUYABLE_YEAR} onwards, deadline 5 April each year) and the current one, so {MAX_GAP_YEARS} at most. The tax year you reach State Pension age, and any later one, cannot be bought</p>
        </div>
        <div>
          <label htmlFor="vni-class" className="block text-sm font-medium mb-2">Contribution class</label>
          <select id="vni-class" value={niClass} onChange={(e) => setNiClass(e.target.value)} className={selectCls} aria-label="Contribution class">
            <option value="3">Class 3 ({formatCurrency(CLASS3_WEEKLY)} a week)</option>
            <option value="2">Class 2 ({formatCurrency(CLASS2_WEEKLY)} a week, self-employed with low profits)</option>
          </select>
          <p className="text-xs text-muted-foreground mt-1">Class 2 is only open to the self-employed with small profits and a few specific jobs; most people pay Class 3</p>
        </div>
        <div>
          <label htmlFor="vni-have" className="block text-sm font-medium mb-2">Qualifying years already on your record</label>
          <input id="vni-have" type="number" inputMode="numeric" min="0" max="50" value={currentYears} onChange={(e) => setCurrentYears(e.target.value)} className={inputCls} aria-label="Qualifying years already on your record" />
          <p className="text-xs text-muted-foreground mt-1">From your forecast at gov.uk/check-state-pension</p>
        </div>
        <div>
          <label htmlFor="vni-work" className="block text-sm font-medium mb-2">Years you will still work or get credits</label>
          <input id="vni-work" type="number" inputMode="numeric" min="0" max="50" value={futureYears} onChange={(e) => setFutureYears(e.target.value)} className={inputCls} aria-label="Years you will still work or get credits before State Pension age" />
          <p className="text-xs text-muted-foreground mt-1">Each one adds a qualifying year for free, up to State Pension age</p>
        </div>
        <div>
          <label htmlFor="vni-age" className="block text-sm font-medium mb-2">Your age now</label>
          <input id="vni-age" type="number" inputMode="numeric" min="16" max="100" value={currentAge} onChange={(e) => setCurrentAge(e.target.value)} className={inputCls} aria-label="Your age now" />
        </div>
        <div>
          <label htmlFor="vni-spa" className="block text-sm font-medium mb-2">Your State Pension age</label>
          <select id="vni-spa" value={pensionAge} onChange={(e) => setPensionAge(e.target.value)} className={selectCls} aria-label="Your State Pension age">
            <option value="66">66</option>
            <option value="67">67</option>
            <option value="68">68</option>
          </select>
          <p className="text-xs text-muted-foreground mt-1">
            Not sure? Use the <a href="/calculator/state-pension-age-calculator/" className="text-primary underline">State Pension age calculator</a>
          </p>
        </div>
        <div>
          <label htmlFor="vni-tax" className="block text-sm font-medium mb-2">Income tax rate in retirement</label>
          <select id="vni-tax" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} className={selectCls} aria-label="Income tax rate in retirement">
            <option value="0">0% (income within the Personal Allowance)</option>
            <option value="20">20% basic rate</option>
            <option value="40">40% higher rate</option>
          </select>
        </div>
        <div>
          <label htmlFor="vni-to" className="block text-sm font-medium mb-2">Count the gain up to age</label>
          <input id="vni-to" type="number" inputMode="numeric" min="60" max="110" value={horizonAge} onChange={(e) => setHorizonAge(e.target.value)} className={inputCls} aria-label="Count the gain up to age" />
          <p className="text-xs text-muted-foreground mt-1">A life expectancy horizon; 85 is a reasonable planning figure</p>
        </div>
        <div>
          <label htmlFor="vni-forecast" className="block text-sm font-medium mb-2">State Pension forecast (£ a week, optional)</label>
          <input id="vni-forecast" type="text" inputMode="decimal" placeholder="e.g. 215.00" value={forecastInput} onChange={(e) => setForecastInput(e.target.value)} className={inputCls} aria-label="State Pension forecast in pounds a week" />
          <p className="text-xs text-muted-foreground mt-1">The weekly forecast from gov.uk/check-state-pension. When entered it replaces the estimate from years, and the gain stops at the full {formatCurrency(FULL_NEW_STATE_PENSION_WEEKLY)}.</p>
        </div>
      </div>

      <label className="flex items-start gap-3 rounded-xl border border-border p-3 text-sm cursor-pointer">
        <input type="checkbox" checked={contractedOut} onChange={(e) => setCopeParam(e.target.checked ? '1' : '0')} className="mt-0.5 h-4 w-4" aria-label="My forecast shows a contracted-out deduction (COPE)" />
        <span>My State Pension forecast shows a contracted-out pension equivalent (COPE), or my employer scheme was contracted out before 2016</span>
      </label>

      {(needsAge || needsRecord) && (
        <p className="text-sm text-muted-foreground" role="status">{needsAge ? 'Enter your age now, 16 or over, to see if it is worth paying.' : 'Enter the qualifying years on your record, or your forecast, to see if it is worth paying. Type 0 if you have no years yet.'}</p>
      )}
      {!needsAge && !needsRecord && <div className="space-y-4 animate-fade-in-up">
        <div className="rounded-2xl bg-primary/10 p-6 text-center">
          <p className="text-sm text-muted-foreground">Extra State Pension from {gap} bought {gap === 1 ? 'year' : 'years'}</p>
          <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(r.extraWeekly)}<wbr />/week</p>
          <p className="text-sm text-muted-foreground mt-1">
            {formatCurrency(r.extraAnnualGross)} a year before tax &middot; {formatCurrency(r.extraAnnualNet)} after {Math.round(tax * 100)}% tax
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Cost per year</p><p className="text-lg font-bold">{formatCurrency(r.costPerYear)}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Total cost</p><p className="text-lg font-bold">{formatCurrency(r.totalCost)}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Payback period</p><p className="text-lg font-bold">{Number.isFinite(r.paybackYears) ? `${r.paybackYears.toFixed(1)} yrs` : 'n/a'}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Break-even age</p><p className="text-lg font-bold">{Number.isFinite(r.breakEvenAge) ? r.breakEvenAge.toFixed(1) : 'n/a'}</p></div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Pension without paying</p><p className="text-lg font-bold">{Number.isFinite(r.pensionWithoutWeekly) ? `${formatCurrency(r.pensionWithoutWeekly)}/wk` : 'n/a'}</p><p className="text-xs text-muted-foreground">{r.mode === 'forecast' ? 'your forecast' : r.mode === 'contractedOut' ? 'enter your forecast' : `${r.baseYears} qualifying years`}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Pension after paying</p><p className="text-lg font-bold">{Number.isFinite(r.pensionWithWeekly) ? `${formatCurrency(r.pensionWithWeekly)}/wk` : `+${formatCurrency(r.extraWeekly)}/wk`}</p><p className="text-xs text-muted-foreground">{r.mode === 'years' ? `${Math.min(r.withYears, QUALIFYING_YEARS_FULL)} of ${QUALIFYING_YEARS_FULL} years` : r.mode === 'forecast' ? (r.pensionWithWeekly >= FULL_NEW_STATE_PENSION_WEEKLY - 0.005 ? 'the full rate' : 'below the full rate') : 'on top of your forecast'}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Gain to age {horizon} (after tax)</p><p className={`text-lg font-bold ${r.lifetimeGain < 0 ? 'text-destructive' : ''}`}>{formatCurrency(r.lifetimeGain)}</p><p className="text-xs text-muted-foreground">{r.yearsInPayment} years in payment</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Return on outlay</p><p className="text-lg font-bold">{r.totalCost > 0 ? `${r.returnMultiple.toFixed(1)}x` : 'n/a'}</p><p className="text-xs text-muted-foreground">after-tax pension received / cost</p></div>
        </div>

        <div className={`rounded-xl border p-4 ${verdictTone}`}>
          <p className="font-semibold">{verdictTitle}</p>
          <ul className="mt-2 space-y-1 text-sm text-muted-foreground list-disc pl-5">
            {reasons.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </div>

        {perYearRows.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-muted-foreground">
                  <th className="py-2 pr-3 font-medium">Years bought</th>
                  <th className="py-2 pr-3 font-medium">Total cost</th>
                  <th className="py-2 pr-3 font-medium">Extra per week</th>
                  <th className="py-2 pr-3 font-medium">Extra per year</th>
                  <th className="py-2 pr-3 font-medium">After tax</th>
                  <th className="py-2 font-medium">Payback</th>
                </tr>
              </thead>
              <tbody>
                {perYearRows.map((row) => (
                  <tr key={row.n} className="border-b border-border/60">
                    <td className="py-2 pr-3 font-medium">{row.n}</td>
                    <td className="py-2 pr-3">{formatCurrency(row.cost)}</td>
                    <td className="py-2 pr-3">{formatCurrency(row.weekly)}</td>
                    <td className="py-2 pr-3">{formatCurrency(row.annual)}</td>
                    <td className="py-2 pr-3">{formatCurrency(row.net)}</td>
                    <td className="py-2">{Number.isFinite(row.payback) ? `${row.payback.toFixed(1)} yrs` : 'n/a'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-2">
          <p className="font-medium text-foreground">Before you pay</p>
          <ul className="list-disc pl-5 space-y-1">
            <li>
              Get a State Pension forecast at gov.uk/check-state-pension first. GOV.UK says voluntary contributions "do not always increase your State Pension", and if you are under State Pension age it tells you to check the forecast or contact the Future Pension Centre before paying. Over State Pension age, ask the Pension Service.
            </li>
            {(contractedOut || preApril2016) && r.mode !== 'forecast' && (
              <li className={contractedOut ? 'text-foreground font-medium' : ''}>
                {contractedOut
                  ? `You were contracted out, so your starting amount in April 2016 carried a COPE deduction and you will usually need more than ${QUALIFYING_YEARS_FULL} qualifying years for the full rate. Every year you can still buy is after April 2016 and adds ${formatCurrency(PER_YEAR_WEEKLY)} a week until your pension reaches ${formatCurrency(FULL_NEW_STATE_PENSION_WEEKLY)}, so enter your forecast to see how much of that you can use.`
                  : `Your record started before April 2016, so your pension was set from a starting amount rather than years / ${QUALIFYING_YEARS_FULL}. Every year you can still buy is after April 2016 and adds ${formatCurrency(PER_YEAR_WEEKLY)} a week until your pension reaches ${formatCurrency(FULL_NEW_STATE_PENSION_WEEKLY)}; if your forecast is already at the full rate it adds nothing. Enter your forecast above for an exact figure.`}
              </li>
            )}
            <li>
              Gaps for 2024/25 and 2025/26 are charged at the rates that applied then (Class 3 {formatCurrency(PRIOR_YEAR_RATES[0].class3)} and {formatCurrency(PRIOR_YEAR_RATES[1].class3)} a week; Class 2 {formatCurrency(PRIOR_YEAR_RATES[1].class2)} a week for 2025/26), so those years cost a little less than the {TAX_YEAR} figure used here. Older gaps are charged at {formatCurrency(weeklyRate(cls))} a week.
            </li>
            <li>
              The extended window for filling gaps back to April 2006 closed on {EXTENDED_WINDOW_CLOSED}. Only the past {BACKDATE_YEARS} tax years are now open, so in {TAX_YEAR} the earliest year you can buy is {EARLIEST_BUYABLE_YEAR}, and only until 5 April 2027. From 6 April 2027 Class 3 is due to rise to £19.05 a week, and 2024/25 will then be charged at that rate instead of {formatCurrency(PRIOR_YEAR_RATES[0].class3)}.
            </li>
            {r.pastPensionAge && (
              <li>You are at or past State Pension age, so any increase starts as soon as the payment is processed. The figures above assume it starts now.</li>
            )}
          </ul>
          <p>
            Full new State Pension {TAX_YEAR}: <span className="font-medium text-foreground">{formatCurrency(FULL_NEW_STATE_PENSION_WEEKLY)} a week</span> after {QUALIFYING_YEARS_FULL} qualifying years (usually more if you were contracted out before 2016); each year bought while you are below the full rate is worth {formatCurrency(PER_YEAR_WEEKLY)} a week. A Class 3 year costs {formatCurrency(annualCost(3))}, a Class 2 year {formatCurrency(annualCost(2))}. Related tools: <a href="/calculator/state-pension-calculator/" className="text-primary underline">State Pension calculator</a>, <a href="/calculator/national-insurance-calculator/" className="text-primary underline">National Insurance calculator</a>, <a href="/calculator/pension-calculator/" className="text-primary underline">workplace pension calculator</a>.
          </p>
        </div>

        <ShareRow params={{ years: gapYears, class: niClass, have: currentYears, work: futureYears, tax: taxRate, age: currentAge, spa: pensionAge, to: horizonAge, ...(contractedOut ? { cope: '1' } : {}), ...(forecastInput ? { forecast: forecastInput } : {}) }} />
      </div>}
    </div>
  )
}
