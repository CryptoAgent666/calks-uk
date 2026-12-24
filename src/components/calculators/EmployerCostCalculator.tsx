import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// Full cost of employing someone: the statutory on-costs (employer NI, pension, Apprenticeship
// Levy) and the running costs on top. Before December 2026 the running costs were a separate
// page, employee-cost-breakdown-calculator.

// Auto-enrolment qualifying earnings band 2026/27
const QE_LOWER = 6_240
const QE_UPPER = 50_270
// Auto-enrolment earnings trigger: below it the employer contributes only if the worker opts in
const AE_TRIGGER = 10_000

// Employment Allowance 2026/27, set against the whole business's employer NI bill
const EMPLOYMENT_ALLOWANCE = 10_500

// A 5-day week is paid 260 days a year; statutory holiday is at least 28 of them (5.6 weeks)
const PAID_DAYS = 260
const STATUTORY_HOLIDAY_DAYS = 28

// Apprenticeship Levy: 0.5% of the whole pay bill less a £15,000 allowance, so it is due only
// once the pay bill passes £3m. Past that point each extra salary adds 0.5% of itself.
const APPRENTICESHIP_LEVY_RATE = 0.005

type PensionBasis = 'qualifying' | 'whole'

function calculate(salary: number, pensionPct: number, trainingBudget: number, equipmentBudget: number, recruitmentCost: number, benefits = 0, claimAllowance = false, pensionBasis: PensionBasis = 'qualifying', payBillOver3m = false) {
  const employerNI = Math.max(0, (salary - 5_000) * 0.15)
  const employmentAllowance = claimAllowance ? Math.min(employerNI, EMPLOYMENT_ALLOWANCE) : 0
  const qualifyingEarnings = Math.max(0, Math.min(salary, QE_UPPER) - QE_LOWER)
  const pensionablePay = pensionBasis === 'qualifying' ? qualifyingEarnings : salary
  const pension = pensionablePay * (pensionPct / 100)
  const apprenticeshipLevy = payBillOver3m ? salary * APPRENTICESHIP_LEVY_RATE : 0
  const statutoryCost = salary + employerNI - employmentAllowance + pension + apprenticeshipLevy
  const totalCost = statutoryCost + benefits + trainingBudget + equipmentBudget + (recruitmentCost / 3) // amortise over 3 years
  const overhead = totalCost - salary
  const overheadPct = salary > 0 ? (overhead / salary) * 100 : 0
  const costPerHour = totalCost / (37.5 * 52)
  const costPerDay = totalCost / PAID_DAYS
  const costPerDayWorked = totalCost / (PAID_DAYS - STATUTORY_HOLIDAY_DAYS)

  return { salary, employerNI, employmentAllowance, qualifyingEarnings, pensionablePay, pension, apprenticeshipLevy, statutoryCost, benefits, trainingBudget, equipmentBudget, recruitmentAmortised: recruitmentCost / 3, totalCost, overhead, overheadPct, costPerHour, costPerDay, costPerDayWorked }
}

export default function EmployerCostCalculator() {
  const [salary, setSalary] = useState('35000')
  const [pension, setPension] = useState('3')
  const [training, setTraining] = useState('500')
  const [equipment, setEquipment] = useState('1000')
  const [recruitment, setRecruitment] = useState('3000')
  const [benefits, setBenefits] = useState('0')
  const [claimAllowance, setClaimAllowance] = useState(false)
  const [pensionBasis, setPensionBasis] = useState<PensionBasis>('qualifying')
  const [levy, setLevy] = useState(false)

  const s = parseFloat(salary.replace(/[£,\s]/g, '')) || 0
  const result = useMemo(() => calculate(s, Math.max(0, parseFloat(pension) || 0), parseFloat(training)||0, parseFloat(equipment)||0, parseFloat(recruitment)||0, parseFloat(benefits)||0, claimAllowance, pensionBasis, levy), [s, pension, training, equipment, recruitment, benefits, claimAllowance, pensionBasis, levy])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Annual Salary</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={salary} onChange={(e) => setSalary(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Annual Salary" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Employer Pension (%)</label><input type="number" min="0" max="20" step="0.5" value={pension} onChange={(e) => setPension(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Employer Pension (%)" /><p className="text-xs text-muted-foreground mt-1">Auto-enrolment minimum: 3% of qualifying earnings</p></div>
        <div><label className="block text-sm font-medium mb-2">Pension Paid On</label><select value={pensionBasis} onChange={(e) => setPensionBasis(e.target.value as PensionBasis)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Pension Paid On"><option value="qualifying">Qualifying earnings</option><option value="whole">Whole salary</option></select><p className="text-xs text-muted-foreground mt-1">Qualifying earnings: £6,240 to £50,270</p></div>
        <div><label className="block text-sm font-medium mb-2">Benefits (£/yr)</label><input type="number" min="0" value={benefits} onChange={(e) => setBenefits(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Benefits (£/yr)" /><p className="text-xs text-muted-foreground mt-1">Private medical, insurance and similar</p></div>
        <div><label className="block text-sm font-medium mb-2">Training (£/yr)</label><input type="number" min="0" value={training} onChange={(e) => setTraining(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Training (£/yr)" /></div>
        <div><label className="block text-sm font-medium mb-2">Equipment (£/yr)</label><input type="number" min="0" value={equipment} onChange={(e) => setEquipment(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Equipment (£/yr)" /><p className="text-xs text-muted-foreground mt-1">Yearly cost; spread a one-off laptop or phone over the years it lasts</p></div>
        <div><label className="block text-sm font-medium mb-2">Recruitment Cost</label><input type="number" min="0" value={recruitment} onChange={(e) => setRecruitment(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Recruitment Cost" /><p className="text-xs text-muted-foreground mt-1">Amortised over 3 years</p></div>
      </div>
      <div className="space-y-2">
        <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={claimAllowance} onChange={(e) => setClaimAllowance(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-input" /><span>Claim the Employment Allowance (up to £10,500 off employer NI)</span></label>
        <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={levy} onChange={(e) => setLevy(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-input" /><span>Pay bill over £3m (Apprenticeship Levy of 0.5% applies)</span></label>
      </div>

      {s > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">True Annual Cost of Employment</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.totalCost)}</p>
            <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.costPerDay)}/paid day &middot; {formatCurrency(result.costPerDayWorked)}/day worked &middot; {formatCurrency(result.costPerHour)}/paid hour &middot; {result.overheadPct.toFixed(0)}% overhead</p>
          </div>
          <table className="w-full text-sm">
            <tbody>
              <tr className="border-b border-border/50"><td className="py-2">Salary</td><td className="text-right tabular-nums">{formatCurrency(result.salary)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2">Employer NI (15%)</td><td className="text-right tabular-nums">{formatCurrency(result.employerNI)}</td></tr>
              {result.employmentAllowance > 0 && <tr className="border-b border-border/50"><td className="py-2">Employment Allowance</td><td className="text-right tabular-nums text-green-600">{formatCurrency(-result.employmentAllowance)}</td></tr>}
              <tr className="border-b border-border/50"><td className="py-2">Employer pension ({pension || 0}% of {pensionBasis === 'qualifying' ? `${formatCurrency(result.qualifyingEarnings)} qualifying earnings` : 'salary'})</td><td className="text-right tabular-nums">{formatCurrency(result.pension)}</td></tr>
              {result.apprenticeshipLevy > 0 && <tr className="border-b border-border/50"><td className="py-2">Apprenticeship Levy (0.5%)</td><td className="text-right tabular-nums">{formatCurrency(result.apprenticeshipLevy)}</td></tr>}
              <tr className="border-b border-border font-medium"><td className="py-2">Salary plus statutory costs</td><td className="text-right tabular-nums">{formatCurrency(result.statutoryCost)}</td></tr>
              {result.benefits > 0 && <tr className="border-b border-border/50"><td className="py-2">Benefits</td><td className="text-right tabular-nums">{formatCurrency(result.benefits)}</td></tr>}
              <tr className="border-b border-border/50"><td className="py-2">Training</td><td className="text-right tabular-nums">{formatCurrency(result.trainingBudget)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2">Equipment</td><td className="text-right tabular-nums">{formatCurrency(result.equipmentBudget)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2">Recruitment (amortised)</td><td className="text-right tabular-nums">{formatCurrency(result.recruitmentAmortised)}</td></tr>
              <tr className="font-semibold"><td className="py-2">Total</td><td className="text-right tabular-nums">{formatCurrency(result.totalCost)}</td></tr>
            </tbody>
          </table>
          <div className="rounded-xl border border-border p-4 text-xs text-muted-foreground space-y-1">
            <p>The Employment Allowance applies once to the whole business, so tick it only if your other staff have not used it up. You cannot claim if more than half your work is in the public sector (charities excepted), if your company&rsquo;s sole director is its only employee liable for employer NI, or for household staff other than care or support workers.</p>
            {s > QE_LOWER && s < AE_TRIGGER && (
              <p>Below the £10,000 auto-enrolment earnings trigger the worker is not enrolled automatically, so the employer pension is due only if they opt in. Without it the total is {formatCurrency(result.totalCost - result.pension)}.</p>
            )}
            <p>Employer NI is 0% on pay up to £50,270 for employees under 21 and apprentices under 25; this calculator does not apply that rate. A day worked assumes a 5-day week less 28 days of statutory holiday, and a paid hour a 37.5-hour week.</p>
          </div>
        </div>
      )}
    </div>
  )
}
