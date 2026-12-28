import { useMemo } from 'react'
import { formatCurrency, formatPercent } from '@/utils'
import ShareRow, { useUrlParam } from '@/components/ShareRow'
import { bonusTax } from '@/data/bonus-tax'
import { childBenefitCharge } from '@/data/child-benefit'
import { NI_PERIODS, STUDENT_LOANS, TAPER_START, TAPER_END, type PayFrequency, type StudentLoanPlan, type TaxRegion } from '@/data/uk-paye'

const inputClass =
  'w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring'
const selectClass =
  'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'

function MoneyInput({ id, label, value, onChange, placeholder, hint }: { id: string; label: string; value: string; onChange: (v: string) => void; placeholder: string; hint?: string }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium mb-2">{label}</label>
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
        <input id={id} type="text" inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={inputClass} />
      </div>
      {hint && <p className="text-xs text-muted-foreground mt-1">{hint}</p>}
    </div>
  )
}

const num = (v: string) => parseFloat(v.replace(/[,£\s]/g, '')) || 0
const pick = <T extends string>(v: string, allowed: readonly T[], fallback: T): T => (allowed.includes(v as T) ? (v as T) : fallback)

export default function BonusTaxCalculator() {
  const [salary, setSalary] = useUrlParam('salary', '40000')
  const [bonus, setBonus] = useUrlParam('bonus', '5000')
  const [sacrifice, setSacrifice] = useUrlParam('pension', '')
  const [freqRaw, setFrequency] = useUrlParam('freq', 'monthly')
  const [regionRaw, setRegion] = useUrlParam('region', 'ruk')
  const [planRaw, setPlan] = useUrlParam('loan', 'none')
  const [pg, setPg] = useUrlParam('pg', '0')
  const [dir, setDir] = useUrlParam('director', '0')
  const [kidsRaw, setKids] = useUrlParam('kids', '0')

  const frequency = pick<PayFrequency>(freqRaw, ['monthly', 'weekly'], 'monthly')
  const region = pick<TaxRegion>(regionRaw, ['ruk', 'scotland'], 'ruk')
  const plan = pick<StudentLoanPlan>(planRaw, Object.keys(STUDENT_LOANS) as StudentLoanPlan[], 'none')
  const postgrad = pg === '1'
  const director = dir === '1'
  const kids = Number(pick(kidsRaw, ['0', '1', '2', '3', '4', '5'], '0'))

  const s = num(salary)
  const b = num(bonus)
  const sac = num(sacrifice)
  const r = useMemo(
    () => bonusTax({ salary: s, bonus: b, sacrifice: sac, frequency, director, region, plan, postgrad }),
    [s, b, sac, frequency, director, region, plan, postgrad],
  )
  const periodLabel = frequency === 'monthly' ? 'month' : 'week'
  const ni = NI_PERIODS[frequency]
  const hasLoan = plan !== 'none' || postgrad
  const benefitCharge = childBenefitCharge(r.income, kids) - childBenefitCharge(r.salary, kids)

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <MoneyInput id="bonus-salary" label="Annual salary (before the bonus)" value={salary} onChange={setSalary} placeholder="40,000" hint="Taxable pay, after any pension you already sacrifice" />
        <MoneyInput id="bonus-amount" label="Bonus (gross)" value={bonus} onChange={setBonus} placeholder="5,000" />
        <div>
          <label htmlFor="bonus-freq" className="block text-sm font-medium mb-2">Pay frequency</label>
          <select id="bonus-freq" value={frequency} onChange={(e) => setFrequency(e.target.value)} className={selectClass}>
            <option value="monthly">Monthly</option>
            <option value="weekly">Weekly</option>
          </select>
        </div>
        <div>
          <label htmlFor="bonus-region" className="block text-sm font-medium mb-2">Income tax rates</label>
          <select id="bonus-region" value={region} onChange={(e) => setRegion(e.target.value)} className={selectClass}>
            <option value="ruk">England, Wales or Northern Ireland</option>
            <option value="scotland">Scotland</option>
          </select>
        </div>
        <div>
          <label htmlFor="bonus-loan" className="block text-sm font-medium mb-2">Student loan</label>
          <select id="bonus-loan" value={plan} onChange={(e) => setPlan(e.target.value)} className={selectClass}>
            {(Object.keys(STUDENT_LOANS) as StudentLoanPlan[]).map((k) => (
              <option key={k} value={k}>{STUDENT_LOANS[k].label}</option>
            ))}
          </select>
        </div>
        <MoneyInput id="bonus-sacrifice" label="Part of the bonus into your pension (optional)" value={sacrifice} onChange={setSacrifice} placeholder="0" hint="Bonus sacrifice, agreed before the bonus is paid" />
        <div className="sm:col-span-2">
          <label htmlFor="bonus-kids" className="block text-sm font-medium mb-2">Children you get Child Benefit for</label>
          <select id="bonus-kids" value={String(kids)} onChange={(e) => setKids(e.target.value)} className={selectClass}>
            <option value="0">None</option>
            {[1, 2, 3, 4, 5].map((n) => <option key={n} value={String(n)}>{n}</option>)}
          </select>
        </div>
        <label htmlFor="bonus-pg" className="flex items-center gap-3 cursor-pointer">
          <input id="bonus-pg" type="checkbox" checked={postgrad} onChange={(e) => setPg(e.target.checked ? '1' : '0')} className="h-5 w-5 rounded border-border" />
          <span className="text-sm">I also repay a Postgraduate Loan</span>
        </label>
        <label htmlFor="bonus-director" className="flex items-center gap-3 cursor-pointer">
          <input id="bonus-director" type="checkbox" checked={director} onChange={(e) => setDir(e.target.checked ? '1' : '0')} className="h-5 w-5 rounded border-border" />
          <span className="text-sm">Company director (NI on an annual earnings period)</span>
        </label>
      </div>

      {b > 0 && salary.trim() === '' && <p className="text-sm text-muted-foreground" role="status">Enter your salary to see what you keep. It decides the tax and National Insurance on the bonus.</p>}
      {b > 0 && salary.trim() !== '' && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Bonus you take home</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(r.netBonus)}</p>
            <p className="text-sm text-muted-foreground mt-1">
              from a {formatCurrency(r.cashBonus)} cash bonus{r.sacrifice > 0 && <>, plus {formatCurrency(r.sacrifice)} paid into your pension</>}
            </p>
          </div>
          <div className={`grid grid-cols-2 ${hasLoan ? 'sm:grid-cols-4' : 'sm:grid-cols-3'} gap-3`}>
            <div className="rounded-xl bg-destructive/10 p-4 text-center"><p className="text-xs text-muted-foreground">Income tax</p><p className="text-lg font-bold text-destructive">-{formatCurrency(r.taxOnBonus)}</p></div>
            <div className="rounded-xl bg-destructive/10 p-4 text-center"><p className="text-xs text-muted-foreground">National Insurance</p><p className="text-lg font-bold text-destructive">-{formatCurrency(r.niOnBonus)}</p></div>
            {hasLoan && <div className="rounded-xl bg-destructive/10 p-4 text-center"><p className="text-xs text-muted-foreground">Student loan</p><p className="text-lg font-bold text-destructive">-{formatCurrency(r.slOnBonus)}</p></div>}
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Lost to deductions</p><p className="text-lg font-bold">{formatPercent(r.effectiveRate * 100)}</p></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-muted/50 p-4 text-center">
              <p className="text-xs text-muted-foreground">Normal {periodLabel}</p>
              <p className="text-lg font-bold">{formatCurrency(r.normalNet)}</p>
              <p className="text-xs text-muted-foreground">take-home from {formatCurrency(r.periodPay)} gross</p>
            </div>
            <div className="rounded-xl bg-muted/50 p-4 text-center">
              <p className="text-xs text-muted-foreground">Bonus {periodLabel}</p>
              <p className="text-lg font-bold">{formatCurrency(r.bonusPeriodNet)}</p>
              <p className="text-xs text-muted-foreground">take-home from {formatCurrency(r.bonusPeriodGross)} gross</p>
            </div>
          </div>

          {r.inTaperBand && (
            <div className="rounded-xl border border-orange-500/40 bg-orange-500/10 p-4 text-sm space-y-2">
              <p>
                <span className="font-semibold">The 60% band.</span> Salary plus bonus comes to {formatCurrency(r.income)}. Between {formatCurrency(TAPER_START)} and {formatCurrency(TAPER_END)} you lose £1 of Personal Allowance for every £2, so your allowance falls to {formatCurrency(r.allowance)}
                {region === 'scotland' ? ' and that slice is taxed at 67.5%.' : ' and that slice is taxed at 60%.'}
              </p>
              {r.sacrificeToRestore > 0 && (
                <p>Putting {r.sacrifice > 0 ? 'another ' : ''}{formatCurrency(r.sacrificeToRestore)} of the bonus into your pension would bring your income back to {formatCurrency(TAPER_START)} and restore the full allowance.</p>
              )}
              {r.salaryOverTaper && (
                <p>
                  {r.cashBonus > 0 && <>Your salary alone is over {formatCurrency(TAPER_START)}, so putting the whole bonus into your pension only brings your income back to {formatCurrency(r.salary)}. </>}
                  To get the full allowance back, your pension contributions would have to go up by {r.cashBonus > 0 ? '' : 'another '}{formatCurrency(r.income - TAPER_START)}{r.cashBonus > 0 ? ', counting the bonus' : ''}.
                </p>
              )}
              {r.crossesTaperStart && (
                <p>Income over {formatCurrency(TAPER_START)} also ends Tax-Free Childcare and, in England, the 30 free hours for working parents. The limit applies to you and your partner separately.</p>
              )}
              {r.taperLater > 0.5 && (
                <p>
                  Payroll usually takes about {formatCurrency(r.payeTaxOnBonus)} of tax in the bonus {periodLabel}, because your tax code does not know about the bonus. The other {formatCurrency(r.taperLater)} is the allowance the bonus takes away; HMRC collects it later through a new tax code, a P800 or Self Assessment.
                </p>
              )}
            </div>
          )}

          {benefitCharge > 0 && (
            <p className="rounded-xl border border-orange-500/40 bg-orange-500/10 p-4 text-sm">
              <span className="font-semibold">Child Benefit.</span> The bonus adds {formatCurrency(benefitCharge)} to your High Income Child Benefit Charge, which takes back 1% of the benefit for every £200 of income over £60,000. It does not come off the bonus payslip: you pay it through your tax code or Self Assessment. After it the bonus is worth {formatCurrency(r.netBonus - benefitCharge)}. If your partner&rsquo;s income is higher than yours, the charge goes by their income instead.
            </p>
          )}

          {r.sacrifice > 0 && (
            <p className="rounded-xl border border-border p-4 text-sm">
              Sacrificing {formatCurrency(r.sacrifice)} of the bonus costs you {formatCurrency(r.sacrificeCost)} of take-home pay: you would have kept {formatCurrency(r.netNoSacrifice)} of the full bonus as cash. Your employer may add the employer NI it saves.
            </p>
          )}

          <p className="text-xs text-muted-foreground">
            Income tax is the annual figure that cumulative PAYE reaches by 5 April (2026/27 bands), so the bonus payslip can differ and evens out in later pay.{' '}
            {director
              ? 'Directors pay NI on an annual earnings period, so NI on the bonus is worked out on the whole year. '
              : `NI is worked out on each ${periodLabel} on its own (8% between ${formatCurrency(ni.pt)} and ${formatCurrency(ni.uel)} a ${periodLabel}, 2% above), so it does not even out. `}
            {hasLoan && 'Student loan deductions also work on the pay period: 9% (6% for a Postgraduate Loan) of pay above the period threshold, pence dropped. '}
            Pension contributions taken from pay are not included unless you enter a bonus sacrifice.
          </p>
          <ShareRow params={{ salary, bonus, pension: sacrifice, freq: frequency, region, loan: plan, pg, director: dir, kids: String(kids) }} />
        </div>
      )}
    </div>
  )
}
