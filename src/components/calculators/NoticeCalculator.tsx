import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// Statutory minimum notice (Employment Rights Act 1996 s.86). From the employer, s.86(1): none under
// 1 month's service, 1 week from 1 month to 2 years, then 1 week per complete year of service from
// 2 years, capped at 12 weeks. From the employee, s.86(2): at least 1 week once employed for a month,
// however long the service. Either way the longer of statutory and contractual notice applies.
const MAX_STATUTORY_WEEKS = 12

type Giver = 'employer' | 'employee'
type Unit = 'weeks' | 'months'

function calculate(yearsService: number, contractLength: number, unit: Unit, annualSalary: number, giver: Giver) {
  const statutory = giver === 'employee' ? 1 : yearsService < 2 ? 1 : Math.min(yearsService, MAX_STATUTORY_WEEKS)
  // Months are calendar months, never four weeks: one month (28 to 31 days) is always at least 4 weeks
  // and under 5, two are over 8 and under 9, three are over 12, so 30.42 days a month settles which is longer.
  const contractWeeks = unit === 'months' ? (contractLength * 30.42) / 7 : contractLength
  const contractGoverns = contractWeeks >= statutory
  const governingUnit: Unit = contractGoverns ? unit : 'weeks'
  const actual = contractGoverns ? contractLength : statutory
  // Notice pay (taxed as earnings, as is any payment in lieu): salary ÷ 52 a week, salary ÷ 12 a month
  const periodPay = annualSalary / (governingUnit === 'months' ? 12 : 52)
  const noticePay = periodPay * actual
  return { statutory, contractGoverns, governingUnit, actual, periodPay, noticePay }
}

const length = (n: number, unit: Unit) => `${n} ${n === 1 ? unit.slice(0, -1) : unit}`

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

// Adds whole weeks to a typed YYYY-MM-DD string using UTC arithmetic only, so the result does
// not depend on the server or browser time zone. Returns '' for an empty or malformed date.
function addWeeks(dateStr: string, weeks: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr)
  if (!m) return ''
  const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + Math.ceil(weeks * 7))
  if (Number.isNaN(ms)) return ''
  const d = new Date(ms)
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`
}

// Calendar months end on the same date of the later month, or on its last day if it has no such date.
function addMonths(dateStr: string, months: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr)
  if (!m) return ''
  const month = Number(m[2]) - 1 + months
  const lastDay = new Date(Date.UTC(Number(m[1]), month + 1, 0))
  if (Number.isNaN(lastDay.getTime())) return ''
  return `${Math.min(Number(m[3]), lastDay.getUTCDate())} ${MONTHS[lastDay.getUTCMonth()]} ${lastDay.getUTCFullYear()}`
}

const inputClass = 'w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring'

export default function NoticeCalculator() {
  const [giverRaw, setGiver] = useState('employer')
  const [years, setYears] = useState('5')
  const [contract, setContract] = useState('1')
  const [unitRaw, setUnit] = useState('months')
  const [salary, setSalary] = useState('35000')
  const [noticeDate, setNoticeDate] = useState('')

  const giver: Giver = giverRaw === 'employee' ? 'employee' : 'employer'
  const y = parseInt(years) || 0
  const unit: Unit = unitRaw === 'weeks' ? 'weeks' : 'months'
  const c = Math.max(0, (unit === 'months' ? parseInt(contract) : parseFloat(contract)) || 0)
  const s = parseFloat(salary.replace(/[£,\s]/g, '')) || 0
  const result = useMemo(() => calculate(y, c, unit, s, giver), [y, c, unit, s, giver])
  // Service sets the notice an employer must give; it makes no difference to someone resigning
  const noYears = giver === 'employer' && years.trim() === ''
  const notice = length(result.actual, result.governingUnit)
  const endDate = noticeDate ? (result.governingUnit === 'months' ? addMonths : addWeeks)(noticeDate, result.actual) : ''

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-4">
        <div className="col-span-2 sm:col-span-6">
          <label htmlFor="notice-giver" className="block text-sm font-medium mb-2">Who is giving notice?</label>
          <select id="notice-giver" value={giver} onChange={(e) => setGiver(e.target.value)} className={inputClass}>
            <option value="employer">My employer is dismissing me</option>
            <option value="employee">I am resigning</option>
          </select>
        </div>
        <div className="col-span-2">
          <label htmlFor="notice-years" className="block text-sm font-medium mb-2">Years of Service</label>
          <input id="notice-years" type="number" min="0" max="50" value={years} onChange={(e) => setYears(e.target.value)} className={inputClass} aria-label="Years of Service" />
        </div>
        <div className="col-span-2">
          <label htmlFor="notice-contract" className="block text-sm font-medium mb-2">Contract Notice</label>
          <input id="notice-contract" type="number" min="0" max="52" value={contract} onChange={(e) => setContract(e.target.value)} className={inputClass} />
          {unit === 'months' && contract.trim() !== '' && !Number.isInteger(Number(contract)) && (
            <p className="text-xs text-muted-foreground mt-1">Whole months only: the part after the decimal point is ignored.</p>
          )}
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="notice-unit" className="block text-sm font-medium mb-2">Weeks or Months</label>
          <select id="notice-unit" value={unit} onChange={(e) => setUnit(e.target.value)} className={inputClass}>
            <option value="weeks">Weeks</option>
            <option value="months">Months</option>
          </select>
        </div>
        <div className="col-span-2 sm:col-span-3">
          <label htmlFor="notice-salary" className="block text-sm font-medium mb-2">Annual Salary (£)</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input id="notice-salary" type="text" inputMode="numeric" value={salary} onChange={(e) => setSalary(e.target.value)} className={`${inputClass} px-8`} aria-label="Annual Salary" />
          </div>
        </div>
        <div className="col-span-2 sm:col-span-3">
          <label htmlFor="notice-date" className="block text-sm font-medium mb-2">Notice Given On (date)</label>
          <input id="notice-date" type="date" value={noticeDate} onChange={(e) => setNoticeDate(e.target.value)} className={inputClass} aria-label="Notice Given On" />
        </div>
      </div>

      {noYears ? <p className="text-sm text-muted-foreground" role="status">Enter your years of service to see the notice you are owed. Use 0 if it is under a year.</p> : <div className="space-y-4 animate-fade-in-up">
        <div className="rounded-2xl bg-primary/10 p-6 text-center">
          <p className="text-sm text-muted-foreground">{giver === 'employee' ? 'Notice you must give' : 'Notice your employer must give you'}</p>
          <p className="text-3xl font-bold text-primary mt-1">{notice}</p>
          <p className="text-sm text-muted-foreground mt-1">{result.contractGoverns ? 'Based on your contract' : 'Based on statutory minimum'}</p>
          {contract.trim() === '' && <p className="text-sm mt-1" role="status">This is only the legal minimum. Enter the notice in your contract, because a longer period there applies instead. Use 0 if it gives none.</p>}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-xl border border-border p-4 text-center">
            <p className="text-xs text-muted-foreground">Statutory Minimum</p>
            <p className="text-lg font-bold">{result.statutory} week{result.statutory !== 1 ? 's' : ''}</p>
            {giver === 'employee'
              ? <p className="text-xs text-muted-foreground mt-1">1 week from an employee once employed for a month, however long the service</p>
              : y === 0 && <p className="text-xs text-muted-foreground mt-1">from 1 month's service; no statutory notice under one month's service</p>}
          </div>
          <div className="rounded-xl border border-border p-4 text-center">
            <p className="text-xs text-muted-foreground">Contractual</p>
            {contract.trim() === '' ? <p className="text-sm text-muted-foreground">Not entered</p> : <p className="text-lg font-bold">{length(c, unit)}</p>}
          </div>
        </div>
        {(s > 0 || endDate) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {s > 0 && (
              <div className="rounded-xl bg-green-100 dark:bg-green-950 p-4 text-center">
                <p className="text-xs text-muted-foreground">Notice pay for {notice} (gross)</p>
                <p className="text-lg font-bold text-green-700 dark:text-green-400">{formatCurrency(result.noticePay)}</p>
                <p className="text-xs text-muted-foreground mt-1">{formatCurrency(s)} ÷ {result.governingUnit === 'months' ? '12' : '52'} = {formatCurrency(result.periodPay)} a {result.governingUnit.slice(0, -1)} × {result.actual}</p>
              </div>
            )}
            {endDate && (
              <div className="rounded-xl bg-muted/50 p-4 text-center">
                <p className="text-xs text-muted-foreground">Earliest end date</p>
                <p className="text-lg font-bold">{endDate}</p>
                <p className="text-xs text-muted-foreground mt-1">notice date + {notice}</p>
              </div>
            )}
          </div>
        )}
        <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
          <p>Statutory minimum from an employer: 1 week after 1 month's service (none before that); from 2 years, 1 week per complete year, up to 12 weeks. From an employee who resigns: 1 week once employed for a month, whatever the length of service. Either way the longer of statutory or contractual notice applies, so a contract that says one month binds you when you resign. If your employer pays in lieu of notice (PILON), which needs a contract term or your agreement, the notice pay figure is what you would receive instead of working the notice, taxed as earnings like normal pay.</p>
        </div>
      </div>}
    </div>
  )
}
