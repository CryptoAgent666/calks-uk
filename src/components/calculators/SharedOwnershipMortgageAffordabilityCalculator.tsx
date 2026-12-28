import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import { MORTGAGE_AVG } from '@/data/mortgage-rates'

// Household income limit for shared ownership in England (gov.uk/shared-ownership-scheme/who-can-apply).
const INCOME_CAP = 80_000
const INCOME_CAP_LONDON = 90_000
// Typical lender cap on the mortgage as a multiple of gross household income.
const MAX_MULTIPLE = 4.5
// Homes England method since 1 August 2024 (Capital Funding Guide, Shared Ownership, 6.7.6 to 6.7.9): the mortgage
// should be no more than 30% of the net income left after known commitments, rent and service charge, and the
// rent is stress tested with five yearly rises of 5% (CPI-based lease) or 6% (RPI-based lease). It replaced
// the old guide of 25% to 45% of net income on all housing costs.
const MAX_MORTGAGE_PCT = 30
// London is outside Homes England's guide. Greater London Authority, Capital Funding Guide, section 4, 4.1.95 to 4.1.97:
// mortgage, rent and service charge should be no more than 40% of the household's net income.
const MAX_HOUSING_PCT_LONDON = 40
const RENT_STRESS = { cpi: 1.05 ** 5, rpi: 1.06 ** 5 } as const
const MORTGAGE_YEARS = 25
const SHARES = [10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75]

// Take-home pay after 2026/27 income tax (England, Wales and NI bands) and employee Class 1 NI.
function takeHome(gross: number) {
  if (gross <= 0) return 0
  const allowance = Math.max(0, 12_570 - Math.max(0, gross - 100_000) / 2)
  const taxable = Math.max(0, gross - allowance)
  const tax = Math.min(taxable, 37_700) * 0.2
    + Math.max(0, Math.min(taxable, 125_140) - 37_700) * 0.4
    + Math.max(0, taxable - 125_140) * 0.45
  const ni = Math.max(0, Math.min(gross, 50_270) - 12_570) * 0.08 + Math.max(0, gross - 50_270) * 0.02
  return gross - tax - ni
}

function assess(propertyValue: number, share: number, deposit: number, grossIncome: number, netMonthly: number, rate: number, rentPct: number, serviceCharge: number, commitments: number, stress: number, london: boolean) {
  const shareValue = propertyValue * (share / 100)
  const dep = Math.min(deposit, shareValue)
  const mortgage = shareValue - dep
  const r = rate / 100 / 12
  const n = MORTGAGE_YEARS * 12
  const monthlyMortgage = mortgage <= 0 ? 0 : r > 0 ? mortgage * r / (1 - Math.pow(1 + r, -n)) : mortgage / n
  const unsoldShare = propertyValue - shareValue
  const monthlyRent = unsoldShare * (rentPct / 100) / 12
  const totalMonthly = monthlyMortgage + monthlyRent + serviceCharge
  const stressedRent = monthlyRent * stress
  const leftForMortgage = netMonthly - commitments - stressedRent - serviceCharge
  const mortgagePct = monthlyMortgage <= 0 ? 0 : leftForMortgage > 0 ? monthlyMortgage / leftForMortgage * 100 : Infinity
  const maxBorrow = grossIncome * MAX_MULTIPLE
  const multipleOk = mortgage <= maxBorrow
  const depositOk = mortgage <= 0 || dep >= shareValue * 0.05
  const housingPct = netMonthly > 0 ? totalMonthly / netMonthly * 100 : Infinity
  const housingOk = london ? housingPct <= MAX_HOUSING_PCT_LONDON && totalMonthly + commitments < netMonthly : leftForMortgage > 0 && mortgagePct <= MAX_MORTGAGE_PCT
  return { shareValue, mortgage, maxBorrow, monthlyMortgage, unsoldShare, monthlyRent, stressedRent, leftForMortgage, totalMonthly, mortgagePct, housingPct, multipleOk, depositOk, housingOk, affordable: multipleOk && depositOk && housingOk }
}

function calculate(propertyValue: number, share: number, deposit: number, salary: number, partnerSalary: number, rate: number, rentPct = 2.75, serviceCharge = 100, london = false, commitments = 0, stress: number = RENT_STRESS.cpi) {
  const grossIncome = salary + partnerSalary
  const netMonthly = (takeHome(salary) + takeHome(partnerSalary)) / 12
  const incomeCap = london ? INCOME_CAP_LONDON : INCOME_CAP
  const eligible = grossIncome <= incomeCap
  const current = assess(propertyValue, share, deposit, grossIncome, netMonthly, rate, rentPct, serviceCharge, commitments, stress, london)
  const passing = SHARES.filter((s) => assess(propertyValue, s, deposit, grossIncome, netMonthly, rate, rentPct, serviceCharge, commitments, stress, london).affordable)
  const maxShare = passing.length ? passing[passing.length - 1] : null
  return { ...current, grossIncome, netMonthly, incomeCap, eligible, maxShare }
}

const moneyClass = 'w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'
const inputClass = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'

export default function SharedOwnershipMortgageAffordabilityCalculator() {
  const [value, setValue] = useState('300000')
  const [share, setShare] = useState('25')
  const [deposit, setDeposit] = useState('7500')
  const [salary, setSalary] = useState('30000')
  const [partner, setPartner] = useState('0')
  const [rate, setRate] = useState(String(MORTGAGE_AVG.two))
  const [rentPct, setRentPct] = useState('2.75')
  const [service, setService] = useState('100')
  const [commit, setCommit] = useState('0')
  const [lease, setLease] = useState<'cpi' | 'rpi'>('cpi')
  const [london, setLondon] = useState(false)

  const v = parseFloat(value.replace(/[£,\s]/g, '')) || 0
  const sh = parseInt(share) || 25
  const d = parseFloat(deposit.replace(/[£,\s]/g, '')) || 0
  const s = parseFloat(salary.replace(/[£,\s]/g, '')) || 0
  const ps = parseFloat(partner.replace(/[£,\s]/g, '')) || 0
  const r = Math.min(100, parseFloat(rate) || 0)
  const rp = parseFloat(rentPct) || 0
  const sc = parseFloat(service.replace(/[£,\s]/g, '')) || 0
  const cm = parseFloat(commit.replace(/[£,\s]/g, '')) || 0
  const stress = RENT_STRESS[lease]
  const result = useMemo(() => calculate(v, sh, d, s, ps, r, rp, sc, london, cm, stress), [v, sh, d, s, ps, r, rp, sc, london, cm, stress])

  // A blank rate or rent is not 0%: both decide the verdict. A typed 0 still counts
  const ask = rentPct.trim() === '' || (result.mortgage > 0 && rate.trim() === '')

  const problems: string[] = []
  if (!result.multipleOk) problems.push(`mortgage ${formatCurrency(result.mortgage)} is over ${MAX_MULTIPLE}× income (${formatCurrency(result.maxBorrow)})`)
  if (!result.housingOk) problems.push(result.netMonthly <= 0 ? 'no income entered' : london ? (result.housingPct > MAX_HOUSING_PCT_LONDON ? `housing costs are ${result.housingPct.toFixed(1)}% of take-home pay (London guide: ${MAX_HOUSING_PCT_LONDON}%)` : 'commitments and housing costs use up the take-home pay') : result.leftForMortgage > 0 ? `the mortgage is ${result.mortgagePct.toFixed(1)}% of the income left after commitments, rent and service charge (guide: ${MAX_MORTGAGE_PCT}%)` : 'commitments, rent and service charge use up the take-home pay')
  if (!result.depositOk) problems.push('deposit is under 5% of the share')

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Full Property Value</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value)} className={moneyClass} aria-label="Full Property Value" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Your Share (%)</label><select value={share} onChange={(e) => setShare(e.target.value)} className={inputClass} aria-label="Your Share (%)">{SHARES.map(s => <option key={s} value={s}>{s}%</option>)}</select></div>
        <div><label className="block text-sm font-medium mb-2">Deposit</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={deposit} onChange={(e) => setDeposit(e.target.value)} className={moneyClass} aria-label="Deposit" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Your Salary</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={salary} onChange={(e) => setSalary(e.target.value)} className={moneyClass} aria-label="Your Salary" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Partner Salary</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={partner} onChange={(e) => setPartner(e.target.value)} className={moneyClass} aria-label="Partner Salary" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Mortgage Rate (%)</label><input type="number" min="0" max="15" step="0.01" value={rate} onChange={(e) => setRate(e.target.value)} className={inputClass} aria-label="Mortgage Rate (%)" /><p className="text-xs text-muted-foreground mt-1">{MORTGAGE_AVG.two}% = average 2-year fix, Moneyfacts, {MORTGAGE_AVG.month}</p></div>
        <div><label className="block text-sm font-medium mb-2">Rent (% of unsold share/yr)</label><input type="number" min="0" max="5" step="0.05" value={rentPct} onChange={(e) => setRentPct(e.target.value)} className={inputClass} aria-label="Rent (% of unsold share per year)" /></div>
        <div><label className="block text-sm font-medium mb-2">Service Charge (£/month)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={service} onChange={(e) => setService(e.target.value)} className={moneyClass} aria-label="Service Charge per month" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Loans, Cards, Childcare (£/month)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={commit} onChange={(e) => setCommit(e.target.value)} className={moneyClass} aria-label="Loans, Cards and Childcare per month" /></div><p className="text-xs text-muted-foreground mt-1">Include student loan and pension deductions</p></div>
        <div><label className="block text-sm font-medium mb-2">Yearly Rent Rise in the Lease</label><select value={lease} onChange={(e) => setLease(e.target.value as 'cpi' | 'rpi')} className={inputClass} aria-label="Yearly Rent Rise in the Lease"><option value="cpi">CPI plus 1%</option><option value="rpi">RPI plus up to 0.5%</option></select></div>
      </div>
      <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={london} onChange={(e) => setLondon(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Home is in London (income limit £90,000 instead of £80,000, and London&apos;s own cost guide)</span></label>
      <p className="text-xs text-muted-foreground">These are the rules for England. Wales: household income £60,000 or less and a first share of 25% to 75%. Northern Ireland: Co-Ownership, a first share of 50% to 90% of a home worth up to £215,000 (£230,000 if new build). Scotland: with New Supply Shared Equity you usually pay 60% to 80% of the cost of a new build from a housing association or council; the Open Market Shared Equity scheme has stopped taking applications for 2026 to 2027.</p>

      {v > 0 && ask && <p className="text-sm text-muted-foreground" role="status">Enter the mortgage rate and the rent percentage to see the cost and check it against the guides.</p>}
      {v > 0 && !ask && (
        <div className="space-y-4 animate-fade-in-up">
          <div className={`rounded-xl p-3 text-center text-sm font-medium ${result.eligible && result.affordable ? 'bg-green-100 dark:bg-green-950 text-green-700 dark:text-green-400' : 'bg-destructive/10 text-destructive'}`}>
            {!result.eligible
              ? `Household income ${formatCurrency(result.grossIncome)} is over the ${formatCurrency(result.incomeCap)} limit, so you cannot buy through shared ownership in England`
              : result.affordable
                ? `Within the guides: mortgage within ${MAX_MULTIPLE}× income and ${london ? `housing costs ${result.housingPct.toFixed(1)}% of take-home pay (London guide: ${MAX_HOUSING_PCT_LONDON}%)` : `${result.mortgagePct.toFixed(1)}% of the income left after commitments, rent and service charge (guide: ${MAX_MORTGAGE_PCT}%)`}`
                : `Outside the guides: ${problems.join('; ')}`}
          </div>
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Total Monthly Housing Cost</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.totalMonthly)}</p>
            <p className="text-sm text-muted-foreground mt-1">Mortgage {formatCurrency(result.monthlyMortgage)} + rent {formatCurrency(result.monthlyRent)} + service charge {formatCurrency(sc)}</p>
            {result.netMonthly > 0 && <p className="text-sm text-muted-foreground mt-1">Take-home pay {formatCurrency(result.netMonthly)} a month</p>}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Your Share</p><p className="text-lg font-bold">{formatCurrency(result.shareValue)}</p></div>
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Mortgage</p><p className="text-lg font-bold">{formatCurrency(result.mortgage)}</p></div>
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Unsold Share</p><p className="text-lg font-bold">{formatCurrency(result.unsoldShare)}</p></div>
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Largest Share That Passes</p><p className="text-lg font-bold">{result.maxShare ? `${result.maxShare}%` : 'None'}</p></div>
          </div>
          {london && result.netMonthly > 0 && (
            <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
              London method, from the Greater London Authority: the mortgage, rent and service charge together should be no more than {MAX_HOUSING_PCT_LONDON}% of take-home pay, {formatCurrency(result.netMonthly * MAX_HOUSING_PCT_LONDON / 100)} a month here. The provider can accept more if the adviser and the lender agree. These costs{cm > 0 ? <> and commitments of {formatCurrency(cm)}</> : null} {result.netMonthly >= result.totalMonthly + cm ? <>leave {formatCurrency(result.netMonthly - result.totalMonthly - cm)} a month for food, bills, travel and savings.</> : <>are {formatCurrency(result.totalMonthly + cm - result.netMonthly)} a month more than the take-home pay.</>} The {MAX_HOUSING_PCT_LONDON}% test does not count commitments or future rent rises, but the adviser and the lender will ask about them. Student loan and pension deductions lower your take-home pay, and so this limit.
            </div>
          )}
          {!london && result.leftForMortgage > 0 && (
            <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
              Homes England method: take-home pay less {cm > 0 ? <>commitments of {formatCurrency(cm)}, </> : null}service charge and rent stress tested at {formatCurrency(result.stressedRent)} leaves {formatCurrency(result.leftForMortgage)} a month. The mortgage should be no more than {MAX_MORTGAGE_PCT}% of that, {formatCurrency(result.leftForMortgage * MAX_MORTGAGE_PCT / 100)}, unless you and the adviser agree to go higher. {result.leftForMortgage >= result.monthlyMortgage ? <>After the mortgage, {formatCurrency(result.leftForMortgage - result.monthlyMortgage)} is left for food, bills, travel and savings; the provider sets how much of it must be spare.</> : <>This mortgage costs {formatCurrency(result.monthlyMortgage - result.leftForMortgage)} a month more than all of it.</>}
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            A rough guide, not a provider decision. Take-home pay uses 2026/27 income tax (England, Wales and Northern Ireland bands) and employee NI, with no pension or student loan deductions: add those to the commitments box. The mortgage runs over {MORTGAGE_YEARS} years on a repayment basis. {london ? <>The {MAX_HOUSING_PCT_LONDON}% guide is in the Greater London Authority&apos;s funding guide for shared ownership in London.</> : <>The {MAX_MORTGAGE_PCT}% guide is Homes England&apos;s method for new shared ownership homes outside London since 1 August 2024, with the rent stress tested for five yearly rises of {lease === 'cpi' ? '5%' : '6%'}; providers also set their own minimum surplus income.</>} &ldquo;Largest share that passes&rdquo; keeps your deposit fixed and checks 10% to 75% in 5% steps.
          </p>
        </div>
      )}
    </div>
  )
}
