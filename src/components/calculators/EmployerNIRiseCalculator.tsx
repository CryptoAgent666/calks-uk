import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// Who can claim the Employment Allowance: gov.uk/claim-employment-allowance/eligibility and s.2 NICs Act 2014
const EMPLOYERS = {
  business: { name: 'Business or charity', canClaim: true, note: '' },
  household: { name: 'Household (nanny, cleaner)', canClaim: false, note: 'No Employment Allowance for household staff' },
  director: { name: 'Company with one director only', canClaim: false, note: 'No Employment Allowance when the only employee is the sole director' },
  public: { name: 'Mostly public sector work', canClaim: false, note: 'No Employment Allowance for mostly public sector work' },
  used: { name: 'Allowance already used', canClaim: false, note: 'Allowance used on another payroll or company in the group' },
} as const
type EmployerId = keyof typeof EMPLOYERS

// Employer NI rise April 2025: 13.8% → 15%, threshold £9,100 → £5,000
function calculate(employees: number, avgSalary: number, canClaimAllowance: boolean) {
  // Old rates (pre-April 2025)
  const oldThreshold = 9_100
  const oldRate = 0.138
  const oldNIPerEmp = avgSalary > oldThreshold ? (avgSalary - oldThreshold) * oldRate : 0
  const oldTotal = oldNIPerEmp * employees

  // New rates (April 2025)
  const newThreshold = 5_000
  const newRate = 0.15
  const newNIPerEmp = avgSalary > newThreshold ? (avgSalary - newThreshold) * newRate : 0
  const newTotal = newNIPerEmp * employees

  const increasePerEmp = newNIPerEmp - oldNIPerEmp
  const totalIncrease = newTotal - oldTotal

  // Employment Allowance: £5,000 before April 2025 (only if the previous year's employer NI
  // bill was under £100,000), £10,500 since, with the £100k cap removed. Only the difference
  // offsets the rise for a firm that already claimed; the allowance cannot exceed the bill.
  // Ineligible employers (sole-director companies, mostly public sector work) get neither.
  const oldEA = canClaimAllowance && oldTotal < 100_000 ? 5_000 : 0
  const newEA = canClaimAllowance ? 10_500 : 0
  const oldNet = Math.max(0, oldTotal - oldEA)
  const newNet = Math.max(0, newTotal - newEA)
  const netIncreaseAfterEA = newNet - oldNet

  return { oldNIPerEmp, newNIPerEmp, increasePerEmp, oldTotal, newTotal, totalIncrease, netIncreaseAfterEA, monthlyIncrease: totalIncrease / 12 }
}

export default function EmployerNIRiseCalculator() {
  const [employees, setEmployees] = useState('10')
  const [salary, setSalary] = useState('30000')
  const [employer, setEmployer] = useState<EmployerId>('business')
  const { canClaim, note } = EMPLOYERS[employer]

  const e = parseInt(employees) || 0
  const s = parseFloat(salary.replace(/[£,\s]/g, '')) || 0
  const result = useMemo(() => calculate(e, s, canClaim), [e, s, canClaim])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">Number of Employees</label><input type="number" min="1" max="1000" value={employees} onChange={(ev) => setEmployees(ev.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Number of Employees" /></div>
        <div><label className="block text-sm font-medium mb-2">Average Salary</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={salary} onChange={(ev) => setSalary(ev.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Average Salary" /></div></div>
      </div>

      <div>
        <label htmlFor="ni-employer" className="block text-sm font-medium mb-2">Type of Employer</label>
        <select id="ni-employer" value={employer} onChange={(ev) => setEmployer(ev.target.value as EmployerId)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring">{(Object.keys(EMPLOYERS) as EmployerId[]).map((id) => <option key={id} value={id}>{EMPLOYERS[id].name}</option>)}</select>
        <p className="text-xs text-muted-foreground mt-1">Decides whether the Employment Allowance applies. If you employ a care or support worker at home, you can claim it: choose Business or charity.</p>
      </div>

      {e > 0 && s > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-destructive/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Extra Employer NI Cost (April 2025)</p>
            <p className="text-3xl font-bold text-destructive mt-1">+{formatCurrency(result.totalIncrease)}/year</p>
            <p className="text-sm text-muted-foreground mt-1">+{formatCurrency(result.monthlyIncrease)}/month &middot; +{formatCurrency(result.increasePerEmp)}/employee</p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-xl border border-border p-4 text-center"><p className="text-sm font-medium">Before (13.8%, £9,100 threshold)</p><p className="text-xl font-bold mt-1">{formatCurrency(result.oldTotal)}/yr</p><p className="text-xs text-muted-foreground">{formatCurrency(result.oldNIPerEmp)}/employee</p></div>
            <div className="rounded-xl bg-destructive/10 p-4 text-center"><p className="text-sm font-medium">After (15%, £5,000 threshold)</p><p className="text-xl font-bold text-destructive mt-1">{formatCurrency(result.newTotal)}/yr</p><p className="text-xs text-muted-foreground">{formatCurrency(result.newNIPerEmp)}/employee</p></div>
          </div>
          <div className="rounded-xl bg-green-100 dark:bg-green-950 p-4 text-center">
            <p className="text-xs text-muted-foreground">{canClaim ? 'After Employment Allowance (£5,000 then, £10,500 now)' : note}</p>
            <p className="text-lg font-bold text-green-700 dark:text-green-400">Net increase: {formatCurrency(result.netIncreaseAfterEA)}/year</p>
          </div>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            <p>From April 2025: Employer NI rose from 13.8% to 15%. The threshold dropped from £9,100 to £5,000. Employment Allowance increased to £10,500 for most employers.</p>
            <p className="mt-2">This uses one average salary for everyone, so a payroll with staff near or below the threshold will differ. It also ignores the 0% rate on earnings up to £50,270 for under-21s, apprentices under 25 and veterans in their first year of civilian work.</p>
          </div>
        </div>
      )}
    </div>
  )
}
