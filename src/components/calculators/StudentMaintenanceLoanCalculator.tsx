import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import { maintenanceLoan, type LivingSituation, type StudentStatus } from '@/data/maintenance-loan'

const selectClass = 'w-full min-w-0 rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'
const inputClass = 'w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring'

export default function StudentMaintenanceLoanCalculator() {
  const [income, setIncome] = useState('40000')
  const [living, setLiving] = useState<LivingSituation>('home_away')
  const [year, setYear] = useState('full')
  const [status, setStatus] = useState<StudentStatus>('standard')
  const [start, setStart] = useState('before')
  const [credits, setCredits] = useState('120')

  // £0 income means the full loan, so text that is not a number must not be read as zero
  const toNumber = (text: string) => { const c = text.replace(/[£,\s]/g, ''); return c === '' ? NaN : Number(c) }
  const parsed = toNumber(income)
  const incomeOk = Number.isFinite(parsed) && parsed >= 0
  const incomeCounts = status !== 'care' && status !== 'careBenefits'
  const lle = start === 'after'
  const cr = toNumber(credits)
  const creditsOk = !lle || (Number.isFinite(cr) && cr > 0 && cr <= 180)
  const valid = (incomeOk || !incomeCounts) && creditsOk
  // Under the Lifelong Learning Entitlement the final-year rates apply only to a final year of 110 credits or more
  const finalYear = year === 'final' && (!lle || cr >= 110)
  const result = useMemo(() => maintenanceLoan(incomeOk ? parsed : 0, living, status, finalYear), [parsed, incomeOk, living, status, finalYear])
  const share = lle ? (cr < 30 ? 0 : Math.min(cr, 120) / 120) : 1
  const loan = Math.round(result.loan * share)

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">For students who normally live in England, 2026/27.</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {incomeCounts && <div className="sm:col-span-2"><label htmlFor="ml-income" className="block text-sm font-medium mb-2">Household Income</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input id="ml-income" type="text" inputMode="numeric" value={income} onChange={(e) => setIncome(e.target.value)} className={inputClass} aria-describedby="ml-income-help" /></div><p id="ml-income-help" className="mt-1 text-xs text-muted-foreground">Your parents' income before tax in the 2024 to 2025 tax year, or your partner's if you count as independent. Take off their pension payments and £1,130 for each other child who depends on them. Do not count your own wages.</p></div>}
        <div><label htmlFor="ml-living" className="block text-sm font-medium mb-2">Living Situation</label><select id="ml-living" value={living} onChange={(e) => setLiving(e.target.value as LivingSituation)} className={selectClass}><option value="home_parents">Living with parents</option><option value="home_away">Away from home, outside London</option><option value="london">Away from home, in London</option><option value="abroad">Studying abroad on a UK course</option></select></div>
        <div><label htmlFor="ml-year" className="block text-sm font-medium mb-2">Year of course</label><select id="ml-year" value={year} onChange={(e) => setYear(e.target.value)} className={selectClass}><option value="full">Not my final year</option><option value="final">Final year</option></select><p className="mt-1 text-xs text-muted-foreground">For a one-year PGCE or an accelerated degree, choose "Not my final year". A placement year with less than 10 weeks of study usually has a lower loan, whatever the income: £3,281 away from home, £4,607 in London, £2,461 with parents.</p></div>
        <div><label htmlFor="ml-status" className="block text-sm font-medium mb-2">Do any of these apply?</label><select id="ml-status" value={status} onChange={(e) => setStatus(e.target.value as StudentStatus)} className={selectClass}><option value="standard">None of these</option><option value="benefits">I can get benefits as a student</option><option value="care">I am a care leaver</option><option value="careBenefits">Care leaver who can get benefits</option><option value="over60">I was 60 or over when I started</option></select></div>
        <div><label htmlFor="ml-start" className="block text-sm font-medium mb-2">Course start</label><select id="ml-start" value={start} onChange={(e) => setStart(e.target.value)} className={selectClass}><option value="before">Before 1 January 2027</option><option value="after">On or after 1 January 2027</option></select></div>
        {lle && <div><label htmlFor="ml-credits" className="block text-sm font-medium mb-2">Credits this course year</label><input id="ml-credits" type="text" inputMode="numeric" value={credits} onChange={(e) => setCredits(e.target.value)} className={selectClass} /><p className="mt-1 text-xs text-muted-foreground">A full-time year is usually 120.</p></div>}
      </div>

      {incomeCounts && !incomeOk && <p className="text-sm text-muted-foreground">Enter your household income as a number, for example 40000.</p>}
      {!creditsOk && <p className="text-sm text-muted-foreground">Enter the credits you will study in the year, up to 180.</p>}
      {valid && <div className="space-y-4 animate-fade-in-up">
        <div className="rounded-2xl bg-primary/10 p-6 text-center">
          <p className="text-sm text-muted-foreground">Estimated Maintenance Loan</p>
          <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(loan)}<wbr />/year</p>
          {loan > 0 && <p className="text-sm text-muted-foreground mt-1">{formatCurrency(loan / 3)}/term &middot; {formatCurrency(loan / 39)}/week</p>}
          {lle && cr < 30 && <p className="text-sm text-muted-foreground mt-1">There is no maintenance loan below 30 credits.</p>}
          {lle && cr >= 30 && cr < 120 && result.loan > 0 && <p className="text-sm text-muted-foreground mt-1">{cr} of 120 credits, so {cr}/120 of the full-time loan of {formatCurrency(result.loan)}</p>}
          {lle && year === 'final' && status !== 'over60' && cr >= 30 && cr < 110 && <p className="text-sm text-muted-foreground mt-1">The lower final-year rate starts at 110 credits, so the normal rate is used here.</p>}
        </div>
        {incomeCounts && share > 0 && <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Maximum Loan</p><p className="text-lg font-bold">{formatCurrency(Math.round(result.max * share))}</p><p className="text-xs text-muted-foreground">Income £25,000 or less</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Minimum Loan</p><p className="text-lg font-bold">{formatCurrency(Math.round(result.min * share))}</p><p className="text-xs text-muted-foreground">Income from {formatCurrency(result.minFrom)}</p></div>
        </div>}
        <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-2">
          {(status === 'benefits' || status === 'careBenefits') && <p>These rates are for students who can get means-tested benefits while they study, such as lone parents and some disabled students.</p>}
          {!incomeCounts && <p>Care leavers can take the maximum loan for where they live, and household income is not used. If you were 60 or over when you started, the maximum is £4,582.</p>}
          {status === 'over60' && <p>The loan for students who were 60 or over on the first day of the course is the same wherever you live.</p>}
          {incomeCounts && <p>If the income fell by 15% or more since 2024 to 2025, ask for a current year income assessment.{status !== 'over60' && ' If you give no income details, you get the minimum loan.'}</p>}
          <p>Rates for a full-time course.{status !== 'over60' && (lle ? ' A course year longer than 30 weeks can add to the loan for care leavers and for household incomes up to £45,000.' : ' A course year longer than 30 weeks and 3 days can add a Long Course Loan.')} Wales, Scotland and Northern Ireland have different amounts. Apply through Student Finance England.</p>
        </div>
      </div>}
    </div>
  )
}
