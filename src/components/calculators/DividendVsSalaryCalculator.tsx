import { useState, useMemo } from 'react'
import { formatCurrency, ukCorporationTax, ukDividendTax, ukIncomeTax, ukPersonalAllowance } from '@/utils'

const EMPLOYER_NI_RATE = 0.15
const SECONDARY_THRESHOLD = 5_000

// Scottish income tax 2026/27 on salary (non-savings, non-dividend income).
// Band tops are measured in TAXABLE income (after the Personal Allowance), so
// they move down when the allowance tapers above £100,000: starter 19% to
// £3,967, basic 20% to £16,956, intermediate 21% to £31,092, higher 42% to
// £62,430, advanced 45% to £125,140, top 48% above. Dividends are not Scottish
// income: they keep the UK rates, and their band position uses the UK basic
// rate limit (£37,700) on total taxable income, which ukDividendTax already does.
const SCOT_BANDS: [number, number][] = [
  [3_967, 0.19], [16_956, 0.20], [31_092, 0.21], [62_430, 0.42], [125_140, 0.45], [Infinity, 0.48],
]

function scottishIncomeTax(gross: number, pa: number = ukPersonalAllowance(gross)) {
  const taxable = Math.max(0, gross - pa)
  let tax = 0
  let from = 0
  for (const [to, rate] of SCOT_BANDS) {
    if (taxable > from) tax += (Math.min(taxable, to) - from) * rate
    from = to
  }
  return tax
}

// `allowance` is the Employment Allowance still free for this salary (0 to £10,500)
function employerNI(salary: number, allowance = 0) {
  return Math.max(0, (salary - SECONDARY_THRESHOLD) * EMPLOYER_NI_RATE - allowance)
}

// Largest gross salary whose total cost (salary + employer NI) equals `cost`.
// Employer NI is 15% only above the £5,000 Secondary Threshold, so
// cost = salary + 0.15 × (salary − 5,000), i.e. salary = (cost + 750) / 1.15.
// The allowance makes a further allowance / 0.15 of salary free of employer NI.
function salaryFromCost(cost: number, allowance = 0) {
  if (cost <= SECONDARY_THRESHOLD + allowance / EMPLOYER_NI_RATE) return Math.max(0, cost)
  return (cost + SECONDARY_THRESHOLD * EMPLOYER_NI_RATE + allowance) / (1 + EMPLOYER_NI_RATE)
}

// Salary plus dividends drawn from the rest of the profit. The Personal
// Allowance is tapered on TOTAL income (salary + dividends), so once the two
// together pass £100,000 the salary itself starts to be taxed. Salary uses the
// allowance and the basic rate band first; dividends are the top slice and
// ukDividendTax picks up any allowance and band room the salary left over.
function salaryPlusDividends(profit: number, salary: number, scottish = false, allowance = 0) {
  const corpProfit = profit - salary - employerNI(salary, allowance)
  const corpTax = ukCorporationTax(corpProfit)
  const dividends = Math.max(0, corpProfit - corpTax)
  const pa = ukPersonalAllowance(salary + dividends)
  const salaryIT = scottish ? scottishIncomeTax(salary, pa) : ukIncomeTax(salary, pa)
  const salaryNI = calcNI(salary)
  const divTax = ukDividendTax(dividends, salary, 500, scottish)
  const takeHome = salary - salaryIT - salaryNI + dividends - divTax
  return { salary, dividends, corpTax, salaryIT, salaryNI, divTax, takeHome }
}

// The salary with the highest take-home, to the nearest £10, between the Lower Earnings Limit (£6,708:
// below it the year does not count for the State Pension) and the most the profit can pay. Coarse steps
// first, then finer ones around the best. Above £100m the steps would be lost in rounding, so no search.
const LOWEST_SALARY = 6_710
function bestSalary(profit: number, scottish: boolean, allowance: number) {
  const top = salaryFromCost(profit, allowance)
  if (top <= LOWEST_SALARY || profit > 100_000_000) return null
  let best = { salary: 0, takeHome: -1 }
  let from = LOWEST_SALARY
  let to = top
  let step = Math.ceil(top / 15_000) * 10
  for (;;) {
    for (let salary = from; salary <= to; salary += step) {
      const { takeHome } = salaryPlusDividends(profit, salary, scottish, allowance)
      if (takeHome > best.takeHome) best = { salary, takeHome }
    }
    if (step <= 10) return best.salary
    from = Math.max(LOWEST_SALARY, best.salary - step)
    to = Math.min(top, best.salary + step)
    step = Math.ceil(step / 200) * 10
  }
}

const mixName = (salary: number) => `Salary £${Math.round(salary).toLocaleString('en-GB')} + Dividends`

function calculate(profit: number, scottish = false, allowance = 0) {
  // Option 1: All salary. Profit is the total employment cost, so the gross
  // salary is what is left after employer NI on the slice above £5,000.
  const allSalaryGross = salaryFromCost(profit, allowance)
  const salaryIT = scottish ? scottishIncomeTax(allSalaryGross) : ukIncomeTax(allSalaryGross)
  const salaryNI = calcNI(allSalaryGross)
  const salaryTakeHome = allSalaryGross - salaryIT - salaryNI

  // Option 2: Optimal salary (£12,570) + dividends. On a very small profit the
  // salary is capped at what the profit can fund after employer NI.
  const optSalary = Math.min(12_570, allSalaryGross)
  const opt = salaryPlusDividends(profit, optSalary, scottish, allowance)
  const availableDividends = opt.dividends
  const optTakeHome = opt.takeHome

  // Option 3: Higher salary (£50,270) + dividends
  const highSalary = Math.min(50_270, allSalaryGross)
  const high = salaryPlusDividends(profit, highSalary, scottish, allowance)
  const highDividends = high.dividends
  const highTakeHome = high.takeHome

  // Option 4: any other salary that leaves at least £50 more than all three
  const otherSalary = bestSalary(profit, scottish, allowance)
  const other = otherSalary === null ? null : salaryPlusDividends(profit, otherSalary, scottish, allowance)
  const showOther = other !== null && other.takeHome >= Math.max(optTakeHome, highTakeHome, salaryTakeHome) + 50

  return {
    options: [
      ...(showOther ? [{ name: mixName(other.salary), salary: other.salary, dividends: other.dividends, takeHome: other.takeHome, tax: profit - other.takeHome }] : []),
      { name: mixName(optSalary), salary: optSalary, dividends: availableDividends, takeHome: optTakeHome, tax: profit - optTakeHome },
      { name: mixName(highSalary), salary: highSalary, dividends: highDividends, takeHome: highTakeHome, tax: profit - highTakeHome },
      { name: 'All Salary (PAYE)', salary: allSalaryGross, dividends: 0, takeHome: salaryTakeHome, tax: profit - salaryTakeHome },
    ]
      // On a small profit the two salary-plus-dividend options collapse into one
      .filter((o, i, arr) => arr.findIndex((x) => x.name === o.name) === i)
      .sort((a, b) => b.takeHome - a.takeHome),
    profit,
  }
}

function calcNI(income: number) {
  if (income <= 12_570) return 0
  if (income <= 50_270) return (income - 12_570) * 0.08
  return (50_270 - 12_570) * 0.08 + (income - 50_270) * 0.02
}

export default function DividendVsSalaryCalculator() {
  const [profit, setProfit] = useState('60000')
  const [scottish, setScottish] = useState(false)
  const [allowance, setAllowance] = useState('0')

  const p = parseFloat(profit.replace(/[£,\s]/g, '')) || 0
  const ea = Math.min(10_500, Math.max(0, parseFloat(allowance.replace(/[£,\s]/g, '')) || 0))
  const result = useMemo(() => p > 0 ? calculate(p, scottish, ea) : null, [p, scottish, ea])

  return (
    <div className="space-y-6">
      <div>
        <label className="block text-sm font-medium mb-2">Company Profit Available (before salary & tax)</label>
        <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
          <input type="text" inputMode="numeric" value={profit} onChange={(e) => setProfit(e.target.value)} placeholder="80,000" className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Company Profit Available (before salary & tax)" /></div>
        <div className="flex flex-wrap gap-2 mt-3">
          {[50_000, 75_000, 100_000, 150_000].map((a) => (
            <button key={a} onClick={() => setProfit(a.toLocaleString('en-GB'))} className="px-3 py-1.5 rounded-lg bg-muted text-sm font-medium hover:bg-accent transition-colors">£{a / 1000}K</button>
          ))}
        </div>
        <label htmlFor="dvs-allowance" className="block text-sm font-medium mt-4 mb-2">Employment Allowance left for your salary</label>
        <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
          <input id="dvs-allowance" type="text" inputMode="numeric" value={allowance} onChange={(e) => setAllowance(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" /></div>
        <p className="text-xs text-muted-foreground mt-1">Leave 0 if you are the only person the company pays more than £5,000 a year. It cannot claim then, even if it has a second director. Otherwise enter £10,500 less the employer NI on everyone else&apos;s pay.</p>
        <label className="flex items-center gap-3 cursor-pointer mt-4">
          <input type="checkbox" checked={scottish} onChange={(e) => setScottish(e.target.checked)} className="h-5 w-5 rounded border-border" />
          <span className="text-sm">Scottish taxpayer (salary taxed in Scottish bands; dividends stay at UK rates)</span>
        </label>
      </div>

      {result && (
        <div className="space-y-4 animate-fade-in-up">
          {result.options.map((opt, i) => (
            <div key={opt.name} className={`rounded-xl p-5 ${i === 0 ? 'bg-green-100 dark:bg-green-950 border-2 border-green-300 dark:border-green-800' : 'border border-border'}`}>
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">{opt.name}</p>
                    {i === 0 && <span className="text-xs bg-green-700 text-white px-2 py-0.5 rounded-full">Best</span>}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Salary: {formatCurrency(opt.salary)} | Dividends: {formatCurrency(opt.dividends)}
                  </p>
                </div>
                <div className="ml-auto text-right">
                  <p className={`text-xl font-bold ${i === 0 ? 'text-green-700 dark:text-green-400' : ''}`}>{formatCurrency(opt.takeHome)}</p>
                  <p className="text-xs text-muted-foreground">Total tax and NI: {formatCurrency(opt.tax)}</p>
                </div>
              </div>
            </div>
          ))}

          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            <p>Compares a £12,570 salary, a £50,270 salary and all salary, plus any other salary from £6,708 (the least that counts for the State Pension) that leaves at least £50 more. It assumes you take out all the profit in one tax year and have no other income. Consider asking an accountant.</p>
          </div>
        </div>
      )}
    </div>
  )
}
