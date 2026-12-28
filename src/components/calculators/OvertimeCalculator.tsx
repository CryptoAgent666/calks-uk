import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import { incomeTax, employeeNI, loanDeduction, STUDENT_LOANS, POSTGRAD_LOAN, type TaxRegion } from '@/data/uk-paye'

const LOANS = { ...STUDENT_LOANS, postgrad: POSTGRAD_LOAN }
type LoanKey = keyof typeof LOANS

// Deductions on the overtime are the EXTRA tax and NI it causes, 2026/27: income tax worked on the
// year (salary plus a year of this overtime, against salary alone, rUK or Scottish bands, allowance
// taper included) and employee Class 1 NI worked on the week (£242 primary threshold, £967 upper
// earnings limit). So a part-timer below the allowance or the threshold pays less than 20% + 8%,
// and a higher-rate taxpayer pays more.
const NLW_21_PLUS = 12.71 // National Living Wage from 1 April 2026

function calculate(annualSalary: number, hoursPerWeek: number, overtimeHours: number, overtimeRate: number, region: TaxRegion, loan: LoanKey) {
  const hourlyRate = annualSalary / (hoursPerWeek * 52)
  const overtimeHourlyRate = hourlyRate * overtimeRate
  const weeklyOvertime = overtimeHours * overtimeHourlyRate
  const monthlyOvertime = weeklyOvertime * 52 / 12
  const annualOvertime = weeklyOvertime * 52
  const totalAnnual = annualSalary + annualOvertime

  const taxOnOvertime = (incomeTax(totalAnnual, region) - incomeTax(annualSalary, region)) / 52
  const weeklyBase = annualSalary / 52
  const niOnOvertime = employeeNI(weeklyBase + weeklyOvertime, 'weekly') - employeeNI(weeklyBase, 'weekly')
  const loanOnOvertime = loanDeduction(weeklyBase + weeklyOvertime, LOANS[loan], 'weekly') - loanDeduction(weeklyBase, LOANS[loan], 'weekly')
  const netWeeklyOvertime = weeklyOvertime - taxOnOvertime - niOnOvertime - loanOnOvertime

  return {
    hourlyRate, overtimeHourlyRate, weeklyOvertime, monthlyOvertime, annualOvertime, totalAnnual,
    taxOnOvertime, niOnOvertime, loanOnOvertime, netWeeklyOvertime,
    // Rounded first: 12.71 x 38 x 52 / (38 x 52) comes back a hair under 12.71
    belowNlw: hourlyRate > 0 && Math.round(hourlyRate * 1e6) / 1e6 < NLW_21_PLUS,
  }
}

function pct(part: number, whole: number) {
  return whole > 0 ? `${Math.round((part / whole) * 1000) / 10}%` : '0%'
}

const inputClass = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'

export default function OvertimeCalculator() {
  const [paidBy, setPaidBy] = useState<'salary' | 'hour'>('salary')
  const [salary, setSalary] = useState('30000')
  const [hourly, setHourly] = useState('16')
  const [hours, setHours] = useState('37.5')
  const [otHours, setOtHours] = useState('5')
  const [otRate, setOtRate] = useState('1.5')
  const [customRate, setCustomRate] = useState('1.5')
  const [regionRaw, setRegion] = useState('ruk')
  const [loanRaw, setLoan] = useState('none')

  const region: TaxRegion = regionRaw === 'scotland' ? 'scotland' : 'ruk'
  const h = Math.max(0, parseFloat(hours) || 0)
  const byHour = paidBy === 'hour'
  // An hourly wage becomes a year's basic pay on the same 52 weeks that calculate() divides by
  const s = byHour ? (parseFloat(hourly.replace(/[£,\s]/g, '')) || 0) * h * 52 : parseFloat(salary.replace(/[£,\s]/g, '')) || 0
  const loan: LoanKey = loanRaw in LOANS ? (loanRaw as LoanKey) : 'none'
  const oh = parseFloat(otHours) || 0
  const or_ = otRate === 'custom' ? (parseFloat(customRate) || 1) : (parseFloat(otRate) || 1)
  const result = useMemo(() => calculate(s, h, oh, or_, region, loan), [s, h, oh, or_, region, loan])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-2">
        {([['salary', 'Annual salary'], ['hour', 'Hourly rate']] as const).map(([k, label]) => (
          <button key={k} type="button" onClick={() => setPaidBy(k)} aria-pressed={paidBy === k} className={`px-3 py-3 rounded-xl text-sm font-medium border ${paidBy === k ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border'}`}>{label}</button>
        ))}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {byHour ? <div><label htmlFor="ot-hourly" className="block text-sm font-medium mb-2">Pay per Hour</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input id="ot-hourly" type="text" inputMode="decimal" value={hourly} onChange={(e) => setHourly(e.target.value)} className={`${inputClass} px-8`} aria-label="Pay per Hour" /></div></div> :
        <div><label htmlFor="ot-salary" className="block text-sm font-medium mb-2">Annual Salary</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input id="ot-salary" type="text" inputMode="numeric" value={salary} onChange={(e) => setSalary(e.target.value)} className={`${inputClass} px-8`} aria-label="Annual Salary" /></div></div>}
        <div><label htmlFor="ot-hours" className="block text-sm font-medium mb-2">Standard Hours/Week</label><input id="ot-hours" type="number" min="1" max="60" step="0.5" value={hours} onChange={(e) => setHours(e.target.value)} className={inputClass} aria-label="Standard Hours/Week" /></div>
        <div><label htmlFor="ot-othours" className="block text-sm font-medium mb-2">Overtime Hours/Week</label><input id="ot-othours" type="number" min="0" max="40" step="0.5" value={otHours} onChange={(e) => setOtHours(e.target.value)} className={inputClass} aria-label="Overtime Hours/Week" /></div>
        <div className="col-span-2"><label htmlFor="ot-rate" className="block text-sm font-medium mb-2">Overtime Rate</label><select id="ot-rate" value={otRate} onChange={(e) => setOtRate(e.target.value)} className={inputClass} aria-label="Overtime Rate"><option value="1">1x (standard)</option><option value="1.25">1.25x</option><option value="1.5">1.5x (time and a half)</option><option value="2">2x (double time)</option><option value="custom">Custom multiplier</option></select></div>
        {otRate === 'custom' && (
          <div><label htmlFor="ot-custom" className="block text-sm font-medium mb-2">Custom Multiplier (× hourly rate)</label><input id="ot-custom" type="number" min="1" max="5" step="0.05" value={customRate} onChange={(e) => setCustomRate(e.target.value)} className={inputClass} aria-label="Custom Multiplier" /></div>
        )}
        <div className="col-span-2"><label htmlFor="ot-region" className="block text-sm font-medium mb-2">Income tax rates</label><select id="ot-region" value={region} onChange={(e) => setRegion(e.target.value)} className={inputClass}><option value="ruk">England, Wales or Northern Ireland</option><option value="scotland">Scotland</option></select></div>
        <div className="col-span-2"><label htmlFor="ot-loan" className="block text-sm font-medium mb-2">Student loan</label><select id="ot-loan" value={loan} onChange={(e) => setLoan(e.target.value)} className={inputClass}>{(Object.keys(LOANS) as LoanKey[]).map((k) => <option key={k} value={k}>{LOANS[k].label}</option>)}</select></div>
      </div>

      {s > 0 && h > 0 && result.belowNlw && (
        <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-4 text-sm" role="status">
          <p className="font-medium">Your standard rate of {result.hourlyRate >= NLW_21_PLUS - 0.005 ? `just under £${NLW_21_PLUS}` : formatCurrency(result.hourlyRate)} an hour is below the £{NLW_21_PLUS} National Living Wage</p>
          <p className="mt-1 text-muted-foreground">£{NLW_21_PLUS} applies from age 21 (£10.85 at 18 to 20, £8.00 under 18 or for apprentices in their first year or under 19). The minimum wage check averages your pay over each pay reference period, and only the basic-rate part of overtime counts towards it, not the premium.</p>
        </div>
      )}

      {s > 0 && h > 0 && oh > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Standard Rate</p><p className="text-lg font-bold">{formatCurrency(result.hourlyRate)}/hr</p></div>
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Overtime Rate ({or_}x)</p><p className="text-lg font-bold text-primary">{formatCurrency(result.overtimeHourlyRate)}/hr</p></div>
            <div className="rounded-xl bg-green-100 dark:bg-green-950 p-4 text-center"><p className="text-xs text-muted-foreground">Weekly Overtime (gross)</p><p className="text-lg font-bold text-green-700 dark:text-green-400">{formatCurrency(result.weeklyOvertime)}</p></div>
            <div className="rounded-xl bg-green-100 dark:bg-green-950 p-4 text-center"><p className="text-xs text-muted-foreground">Annual Extra (gross)</p><p className="text-lg font-bold text-green-700 dark:text-green-400">{formatCurrency(result.annualOvertime)}</p></div>
          </div>
          <div className="rounded-xl bg-primary/10 p-4 text-center">
            <p className="text-sm text-muted-foreground">Total Annual Earnings ({byHour ? 'basic pay' : 'salary'} + overtime, gross)</p>
            <p className="text-2xl font-bold text-primary">{formatCurrency(result.totalAnnual)}</p>
          </div>
          <table className="w-full text-sm">
            <tbody>
              <tr className="border-b border-border/50"><td className="py-2">Weekly overtime (gross)</td><td className="text-right tabular-nums">{formatCurrency(result.weeklyOvertime)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2 text-destructive">Income tax ({pct(result.taxOnOvertime, result.weeklyOvertime)} of the overtime)</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.taxOnOvertime)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2 text-destructive">Employee NI ({pct(result.niOnOvertime, result.weeklyOvertime)} of the overtime)</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.niOnOvertime)}</td></tr>
              {loan !== 'none' && <tr className="border-b border-border/50"><td className="py-2 text-destructive">Student loan ({LOANS[loan].rate * 100}% above £{LOANS[loan].weekly.toFixed(2)} a week)</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.loanOnOvertime)}</td></tr>}
              <tr className="font-semibold"><td className="py-2 text-primary">Net overtime per week</td><td className="text-right tabular-nums text-primary">{formatCurrency(result.netWeeklyOvertime)}</td></tr>
            </tbody>
          </table>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            <p>Deductions are the extra tax and NI the overtime causes in 2026/27: income tax on the year at {region === 'scotland' ? 'Scottish' : 'England, Wales and Northern Ireland'} rates ({byHour ? 'a year of basic pay plus this overtime against basic pay alone' : 'salary plus a year of this overtime against salary alone'}, personal allowance taper included) and employee NI on the week (8% from £242 to £967, 2% above). No pension contribution is assumed: if yours is a share of all your pay, that share of the overtime goes into your pension too. Because PAYE is cumulative, a heavy month can be deducted at a higher rate on the payslip and settle back later in the tax year.</p>
          </div>
        </div>
      )}
    </div>
  )
}
