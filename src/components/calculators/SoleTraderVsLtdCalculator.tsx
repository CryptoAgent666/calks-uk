import { useState, useMemo } from 'react'
import { formatCurrency, ukCorporationTax, ukDividendTax, ukPersonalAllowance } from '@/utils'
import { incomeTaxFor, type TaxRegion } from '@/data/scottish-income-tax'
import { STUDENT_LOANS, loanDeduction, type StudentLoanPlan } from '@/data/uk-paye'
import { class4WithAnnualMaximum } from '@/utils/class4'

// Profit levels for the side-by-side table under the calculator (#by-profit). The table was a
// separate page, sole-trader-vs-ltd-comparison-calculator, until December 2026; it now uses the
// same calculate() as the interactive part, so the two cannot disagree.
const TABLE_PROFITS = [20_000, 30_000, 40_000, 50_000, 60_000, 75_000, 100_000]

// Starting figures for accountancy. Company packages compared by ByteStart on 8 December 2026 were priced from £75 to £119 a month
// plus VAT, £900 to £1,428 a year.
const LTD_ACCOUNTANCY = 1_200
const ST_ACCOUNTANCY = 0
const SALARY_STEPS = Array.from({ length: 252 }, (_, i) => i * 50)

function calculate(gross: number, region: TaxRegion, plan: StudentLoanPlan = 'none', ltdAccountancy = LTD_ACCOUNTANCY, stAccountancy = ST_ACCOUNTANCY, job = 0) {
  // `job` is pay from an employment. It uses the allowance and the lower bands first, so each side
  // below is the tax with the business less the tax on the job alone.
  // SOLE TRADER: accountancy is an allowable expense, so tax is on what is left
  const profit = Math.max(0, gross - stAccountancy)
  const stTax = incomeTaxFor(region, job + profit) - incomeTaxFor(region, job)
  const stClass4 = class4WithAnnualMaximum(profit, job).class4
  // Compulsory Class 2 NI was abolished from 6 April 2024. Self-employed profits
  // at or above the Small Profits Threshold (£7,105) are treated as paid, so no
  // charge applies; voluntary Class 2 (£3.65/wk) is opt-in and not modelled here.
  const stClass2 = 0
  const stTotal = stTax + stClass4 + stClass2 + stAccountancy
  // Student loan through Self Assessment (SI 2009/470 reg 29): a sole trader repays on the whole profit, a director
  // on salary plus dividends, which count only when unearned income is over £2,000 a year.
  const loan = STUDENT_LOANS[plan]
  const jobLoan = loanDeduction(job, loan, 'annual')
  const stLoan = loanDeduction(job + profit, loan, 'annual') - jobLoan
  const stTakeHome = gross - stTotal - stLoan

  // LIMITED COMPANY (optimal salary £12,570 + dividends)
  // Below about £14,900 of profit the company cannot cover £12,570, employer NI and its running
  // costs, so the salary is whatever is left once employer NI on it has been paid.
  const ltdPayBudget = Math.max(0, gross - ltdAccountancy)
  const company = (salary: number) => {
    const ltdSalary = Math.min(salary, ltdPayBudget <= 5_000 ? ltdPayBudget : (ltdPayBudget + 750) / 1.15)
    const ltdEmployerNI = Math.max(0, (ltdSalary - 5_000) * 0.15)
    // Accountancy is a company expense, so it comes off profit before Corporation Tax
    // (as in the table by profit level below), not out of the post-tax dividends.
    const ltdCorpProfit = Math.max(0, gross - ltdSalary - ltdEmployerNI - ltdAccountancy)
    const ltdCorpTax = ukCorporationTax(ltdCorpProfit)
    const ltdDividends = ltdCorpProfit - ltdCorpTax
    // Dividends stack on top of the £12,570 salary across the £500 allowance and the
    // 10.75% / 35.75% / 39.35% bands.
    const ltdDivTax = ukDividendTax(ltdDividends, job + ltdSalary, 500, region === 'scotland')
    // Once salary + dividends pass £100,000 the Personal Allowance tapers, so part
    // (above £125,140, all) of the £12,570 salary becomes taxable.
    const ltdSalaryTax = incomeTaxFor(region, job + ltdSalary, ukPersonalAllowance(job + ltdSalary + ltdDividends)) - incomeTaxFor(region, job)
    const ltdTotal = ltdCorpTax + ltdDivTax + ltdSalaryTax + ltdEmployerNI + ltdAccountancy
    return { ltdSalary, ltdEmployerNI, ltdCorpTax, ltdDividends, ltdDivTax, ltdSalaryTax, ltdTotal }
  }
  // A job uses up the £12,570 allowance, so a smaller company salary, or none, can then cost less. The round figures
  // come first; one of the steps in between is used only when it saves more than £1.
  const salaries = job > 0 ? [0, 5_000, Math.max(0, 12_570 - job), 12_570, ...SALARY_STEPS] : [12_570]
  const { ltdSalary, ltdEmployerNI, ltdCorpTax, ltdDividends, ltdDivTax, ltdSalaryTax, ltdTotal } = salaries.map(company).reduce((best, x, i) => (x.ltdTotal < best.ltdTotal - (i > 3 ? 1 : 0) ? x : best))
  const ltdLoan = loanDeduction(job + ltdSalary + (ltdDividends > 2_000 ? ltdDividends : 0), loan, 'annual') - jobLoan
  const ltdTakeHome = gross - ltdTotal - ltdLoan

  const saving = ltdTakeHome - stTakeHome
  const ltdBetter = saving > 0

  return { stTax, stClass4, stClass2, stTotal, stTakeHome, ltdSalary, ltdEmployerNI, ltdCorpTax, ltdDividends, ltdDivTax, ltdSalaryTax, ltdAccountancy, ltdTotal, ltdTakeHome, saving, ltdBetter, stLoan, ltdLoan }
}

export default function SoleTraderVsLtdCalculator() {
  const [profit, setProfit] = useState('60,000')
  const [region, setRegion] = useState<TaxRegion>('ruk')
  const [plan, setPlan] = useState<StudentLoanPlan>('none')
  const [ltdFee, setLtdFee] = useState(LTD_ACCOUNTANCY.toLocaleString('en-GB'))
  const [stFee, setStFee] = useState(String(ST_ACCOUNTANCY))
  const [job, setJob] = useState('0')

  const p = parseFloat(profit.replace(/[£,\s]/g, '')) || 0
  // An empty company fee is the starting figure, not a free accountant. A typed 0 stays 0.
  const lf = ltdFee.trim() === '' ? LTD_ACCOUNTANCY : Math.max(0, parseFloat(ltdFee.replace(/[£,\s]/g, '')) || 0)
  const sf = Math.max(0, parseFloat(stFee.replace(/[£,\s]/g, '')) || 0)
  const jb = Math.max(0, parseFloat(job.replace(/[£,\s]/g, '')) || 0)
  // The fixed sentences about who is ahead at each profit hold only for the starting fees and no job
  const startingFees = lf === LTD_ACCOUNTANCY && sf === ST_ACCOUNTANCY && jb === 0
  const result = useMemo(() => calculate(p, region, plan, lf, sf, jb), [p, region, plan, lf, sf, jb])
  const table = useMemo(() => TABLE_PROFITS.map((profit) => ({ profit, ...calculate(profit, region, 'none', lf, sf, jb) })), [region, lf, sf, jb])

  return (
    <div className="space-y-6">
      <div>
        <label className="block text-sm font-medium mb-2">Annual profit after business expenses, before tax</label>
        <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
          <input type="text" inputMode="numeric" value={profit} onChange={(e) => setProfit(e.target.value)} placeholder="50,000" className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Annual profit after business expenses, before tax" /></div>
        <div className="flex flex-wrap gap-2 mt-3">{[30_000, 50_000, 75_000, 100_000].map(a => <button key={a} onClick={() => setProfit(a.toLocaleString('en-GB'))} className="px-3 py-1.5 rounded-lg bg-muted text-sm font-medium hover:bg-accent transition-colors">£{a/1000}K</button>)}</div>
        <p className="text-xs text-muted-foreground mt-2">Use the profit before any accountant's fee. The accountancy costs below come off it.</p>
      </div>
      <div>
        <label className="block text-sm font-medium mb-2">Where you pay Income Tax</label>
        <select value={region} onChange={(e) => setRegion(e.target.value as TaxRegion)} aria-label="Where you pay Income Tax" className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring">
          <option value="ruk">England, Wales or NI</option>
          <option value="scotland">Scotland</option>
        </select>
      </div>
      <div>
        <label htmlFor="svl-job" className="block text-sm font-medium mb-2">Pay from a job, a year before tax</label>
        <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
          <input id="svl-job" type="text" inputMode="decimal" value={job} onChange={(e) => setJob(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" /></div>
        <p className="text-xs text-muted-foreground mt-1">Leave at 0 if the business is your only income. A job uses your allowance and lower tax bands first.</p>
      </div>
      <div>
        <label className="block text-sm font-medium mb-2">Student loan</label>
        <select value={plan} onChange={(e) => setPlan(e.target.value as StudentLoanPlan)} aria-label="Student loan" className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring">
          {(Object.keys(STUDENT_LOANS) as StudentLoanPlan[]).map((k) => <option key={k} value={k}>{STUDENT_LOANS[k].label}</option>)}
        </select>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="svl-ltd-fee" className="block text-sm font-medium mb-2">Accountancy a year, company</label>
          <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input id="svl-ltd-fee" type="text" inputMode="decimal" value={ltdFee} onChange={(e) => setLtdFee(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" /></div>
          <p className="text-xs text-muted-foreground mt-1">Three packages ByteStart compared in December 2026 were priced from £75 to £119 a month, which is £900 to £1,428 a year before VAT. Add the VAT if you cannot reclaim it.</p>
        </div>
        <div>
          <label htmlFor="svl-st-fee" className="block text-sm font-medium mb-2">Accountancy a year, sole trader</label>
          <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input id="svl-st-fee" type="text" inputMode="decimal" value={stFee} onChange={(e) => setStFee(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" /></div>
          <p className="text-xs text-muted-foreground mt-1">Leave at 0 if you do your own return. Online plans cost £24.50 to £60 a month (Sleek, December 2026), which is £294 to £720 a year before VAT.</p>
        </div>
      </div>

      {p > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-2 gap-4">
            <div className={`rounded-2xl p-5 text-center ${result.saving < 0 ? 'bg-green-100 dark:bg-green-950 border-2 border-green-300 dark:border-green-800' : 'border border-border'}`}>
              <p className="text-sm font-medium">Sole Trader</p>
              <p className="text-2xl font-bold mt-1">{formatCurrency(result.stTakeHome)}</p>
              <p className="text-xs text-muted-foreground">{sf > 0 ? 'Tax + costs' : 'Tax'}: {formatCurrency(result.stTotal)}</p>
              {result.saving < 0 && <span className="inline-block mt-2 text-xs bg-green-700 text-white px-2 py-0.5 rounded-full">Better</span>}
            </div>
            <div className={`rounded-2xl p-5 text-center ${result.ltdBetter ? 'bg-green-100 dark:bg-green-950 border-2 border-green-300 dark:border-green-800' : 'border border-border'}`}>
              <p className="text-sm font-medium">Limited Company</p>
              <p className="text-2xl font-bold mt-1">{formatCurrency(result.ltdTakeHome)}</p>
              <p className="text-xs text-muted-foreground">Tax + costs: {formatCurrency(result.ltdTotal)}</p>
              {result.ltdBetter && <span className="inline-block mt-2 text-xs bg-green-700 text-white px-2 py-0.5 rounded-full">Better by {formatCurrency(result.saving)}</span>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="rounded-xl border border-border p-4 space-y-1">
              <p className="font-semibold mb-2">Sole Trader Breakdown</p>
              <p>Income Tax: <span className="float-right">{formatCurrency(result.stTax)}</span></p>
              <p>Class 4 NI: <span className="float-right">{formatCurrency(result.stClass4)}</span></p>
              <p>Class 2 NI: <span className="float-right">{formatCurrency(result.stClass2)}</span></p>
              {sf > 0 && <p>Accountancy: <span className="float-right">{formatCurrency(sf)}</span></p>}
              {plan !== 'none' && <p>Student loan: <span className="float-right">{formatCurrency(result.stLoan)}</span></p>}
            </div>
            <div className="rounded-xl border border-border p-4 space-y-1">
              <p className="font-semibold mb-2">Ltd Company Breakdown</p>
              <p>Corp Tax: <span className="float-right">{formatCurrency(result.ltdCorpTax)}</span></p>
              <p>Dividend Tax: <span className="float-right">{formatCurrency(result.ltdDivTax)}</span></p>
              {result.ltdSalaryTax > 0 && <p>{jb > 0 ? 'Extra Income Tax' : 'Income Tax on salary'}: <span className="float-right">{formatCurrency(result.ltdSalaryTax)}</span></p>}
              <p>Employer NI: <span className="float-right">{formatCurrency(result.ltdEmployerNI)}</span></p>
              <p>Accountancy: <span className="float-right">{formatCurrency(result.ltdAccountancy)}</span></p>
              {plan !== 'none' && <p>Student loan: <span className="float-right">{formatCurrency(result.ltdLoan)}</span></p>}
            </div>
          </div>

          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            {(result.stTakeHome < 0 || result.ltdTakeHome < 0) && <p className="mb-2">A minus figure means the accountancy costs more than the profit.</p>}
            <p>Ltd assumes: {formatCurrency(result.ltdSalary)} salary + dividends{jb > 0 ? ' (the salary up to £12,570 that costs the least tax next to your job)' : ''}, {formatCurrency(lf)} of accountancy, and that you draw all the profit each year. {jb > 0 ? `Both sides show only the tax the business adds on top of your ${formatCurrency(jb)} of pay.` : 'Both sides assume you have no other income.'} {plan !== 'none' ? 'A sole trader repays a student loan on the whole profit, a director only on salary and dividends, so a loan moves the result towards the company. Lower repayments are not all gain, because the debt lasts longer.' : !startingFees ? `On the figures you entered, ${result.saving === 0 ? 'the two come out level' : result.ltdBetter ? 'the company leaves you more' : 'the sole trader keeps more'} at this profit.` : region === 'scotland' ? 'Scottish rates apply to a sole trader’s profits but not to dividends, so on 2026/27 rates the company comes out ahead between about £55,000 and £76,000 of profit and again between about £108,000 and £143,000. Elsewhere the sole trader keeps more.' : 'On 2026/27 rates that leaves the sole trader ahead at every level of profit: dividend tax, 15% employer NI from £5,000 and the accountancy fee outweigh the National Insurance and Income Tax saved.'} Beyond the tax, a company still wins on limited liability, retained profits, timing dividends across tax years, splitting shares with a spouse and employer pension contributions. Consider IR35, admin burden and mortgage implications.</p>
          </div>
        </div>
      )}

      <section aria-labelledby="by-profit" className="space-y-3 border-t border-border pt-6">
        <h3 id="by-profit" className="text-base font-semibold scroll-mt-24">Sole trader vs limited company by profit level (2026/27{region === 'scotland' ? ', Scotland' : ''})</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-border"><th className="text-left py-2 pr-2 font-medium text-muted-foreground">Profit</th><th className="text-right py-2 px-2 font-medium text-muted-foreground">{sf > 0 ? 'Sole trader tax, NI & costs' : 'Sole trader tax & NI'}</th><th className="text-right py-2 px-2 font-medium text-muted-foreground">Sole trader take-home</th><th className="text-right py-2 px-2 font-medium text-muted-foreground">Ltd tax &amp; costs</th><th className="text-right py-2 px-2 font-medium text-muted-foreground">Ltd take-home</th><th className="text-right py-2 pl-2 font-medium text-muted-foreground">Ltd vs sole trader</th></tr></thead>
            <tbody>{table.map((r) => (
              <tr key={r.profit} className="border-b border-border/50">
                <td className="py-2.5 pr-2 font-medium">{formatCurrency(r.profit)}</td>
                <td className="text-right tabular-nums px-2 text-muted-foreground">{formatCurrency(r.stTotal)}</td>
                <td className="text-right tabular-nums px-2">{formatCurrency(r.stTakeHome)}</td>
                <td className="text-right tabular-nums px-2 text-muted-foreground">{formatCurrency(r.ltdTotal)}</td>
                <td className="text-right tabular-nums px-2">{formatCurrency(r.ltdTakeHome)}</td>
                <td className={`text-right tabular-nums pl-2 font-medium ${r.saving > 0 ? 'text-green-700 dark:text-green-400' : r.saving < 0 ? 'text-destructive' : ''}`}>{r.saving > 0 ? '+' : ''}{formatCurrency(r.saving)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        <p className="text-xs text-muted-foreground">Same assumptions as above, with all profit drawn each year and no student loan. Ltd tax &amp; costs = Corporation Tax + dividend tax + {jb > 0 ? 'extra Income Tax + ' : ''}employer NI + {formatCurrency(lf)} of accountancy. {jb === 0 ? 'The £1,135.50 of employer NI on the £12,570 salary is due because the £10,500 Employment Allowance cannot be claimed when the director is the company’s only employee paid above the £5,000 secondary threshold.' : 'Each row uses the company salary that costs the least tax at that profit.'} {sf > 0 ? `The sole trader column includes the ${formatCurrency(sf)} of accountancy you entered.` : 'The sole trader column carries no accountancy cost, so enter one above if you would pay for an accountant.'} The last column is the Ltd take-home minus the sole trader take-home.</p>
      </section>
    </div>
  )
}
